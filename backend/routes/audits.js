import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';
import { logActivity, notify } from '../src/activity.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('audit_cycles')
    .select('*, auditors:audit_cycle_auditors(employee:employee_id(id,name)), scope_department:scope_department_id(id,name)')
    .order('created_at', { ascending: false });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ audit_cycles: data });
});

// POST /api/audits - create cycle, assign auditors, auto-populate items
// from assets matching the scope (department and/or location).
router.post('/', requireAuth, requireRole('Admin'), async (req, res) => {
  const { scope_department_id, scope_location, start_date, end_date, auditor_ids = [] } = req.body;
  if (!start_date || !end_date) return res.status(400).json({ error: 'start_date and end_date are required' });

  const { data: cycle, error } = await supabase
    .from('audit_cycles')
    .insert({ scope_department_id, scope_location, start_date, end_date, created_by: req.user.id, status: 'Open' })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });

  if (auditor_ids.length > 0) {
    await supabase.from('audit_cycle_auditors').insert(auditor_ids.map((employee_id) => ({ audit_cycle_id: cycle.id, employee_id })));
    for (const aid of auditor_ids) {
      await notify({ employeeId: aid, type: 'Audit Assigned', message: 'You have been assigned as an auditor', relatedEntityType: 'audit_cycle', relatedEntityId: cycle.id });
    }
  }

  let assetQuery = supabase.from('assets').select('id, location').not('status', 'in', '(Retired,Disposed)');
  if (scope_department_id) assetQuery = assetQuery.eq('department_id', scope_department_id);
  if (scope_location) assetQuery = assetQuery.ilike('location', `%${scope_location}%`);
  const { data: scopedAssets } = await assetQuery;

  if (scopedAssets && scopedAssets.length > 0) {
    await supabase.from('audit_items').insert(
      scopedAssets.map((a) => ({ audit_cycle_id: cycle.id, asset_id: a.id, expected_location: a.location, verification_status: 'Pending' }))
    );
  }

  await logActivity({ actorId: req.user.id, action: 'Created audit cycle', entityType: 'audit_cycle', entityId: cycle.id });
  res.status(201).json({ audit_cycle: cycle, items_created: scopedAssets?.length || 0 });
});

// GET /api/audits/:id/auditors - returns list of employee ids assigned to this cycle
router.get('/:id/auditors', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('audit_cycle_auditors')
    .select('employee_id')
    .eq('audit_cycle_id', req.params.id);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ auditor_ids: data.map((r) => r.employee_id) });
});

router.get('/:id/items', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('audit_items')
    .select('*, asset:asset_id(id,asset_tag,name,location)')
    .eq('audit_cycle_id', req.params.id);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ items: data });
});

// PATCH /api/audits/items/:itemId - auditor marks Verified / Missing / Damaged
router.patch('/items/:itemId', requireAuth, async (req, res) => {
  const { verification_status, notes } = req.body;
  const allowed = ['Verified', 'Missing', 'Damaged'];
  if (!allowed.includes(verification_status)) return res.status(400).json({ error: 'Invalid status' });

  const { data, error } = await supabase
    .from('audit_items')
    .update({ verification_status, notes, verified_by: req.user.id, verified_at: new Date().toISOString() })
    .eq('id', req.params.itemId)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ item: data });
});

// GET /api/audits/:id/discrepancy-report - auto-generated from flagged items
router.get('/:id/discrepancy-report', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('audit_items')
    .select('*, asset:asset_id(id,asset_tag,name,location)')
    .eq('audit_cycle_id', req.params.id)
    .in('verification_status', ['Missing', 'Damaged']);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ discrepancies: data });
});

// PATCH /api/audits/:id/close - locks cycle, flips Missing assets to Lost
router.patch('/:id/close', requireAuth, requireRole('Admin'), async (req, res) => {
  const { data: cycle, error: cycleErr } = await supabase
    .from('audit_cycles')
    .update({ status: 'Closed', closed_at: new Date().toISOString() })
    .eq('id', req.params.id)
    .select()
    .single();
  if (cycleErr) return res.status(400).json({ error: cycleErr.message });

  const { data: missingItems } = await supabase
    .from('audit_items')
    .select('asset_id')
    .eq('audit_cycle_id', cycle.id)
    .eq('verification_status', 'Missing');

  if (missingItems && missingItems.length > 0) {
    await supabase.from('assets').update({ status: 'Lost' }).in('id', missingItems.map((i) => i.asset_id));
  }

  await logActivity({ actorId: req.user.id, action: 'Closed audit cycle', entityType: 'audit_cycle', entityId: cycle.id });
  res.json({ audit_cycle: cycle, assets_marked_lost: missingItems?.length || 0 });
});

export default router;
