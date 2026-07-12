import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';
import { logActivity, notify } from '../src/activity.js';

const router = Router();

// GET /api/maintenance?status=&asset_id= - powers the kanban board
// Scoped by role: Employee sees only their own; Dept Head sees their dept; AM/Admin sees all
router.get('/', requireAuth, async (req, res) => {
  const { role, id: userId, department_id } = req.user;
  const { status, asset_id } = req.query;

  let query = supabase
    .from('maintenance_requests')
    .select('*, asset:asset_id(id,asset_tag,name), raised_by_employee:raised_by(id,name)')
    .order('raised_at', { ascending: false });

  if (role === 'Employee') {
    query = query.eq('raised_by', userId);
  } else if (role === 'Department Head' && department_id) {
    // scope to assets in their department via a join
    const { data: deptAssets } = await supabase
      .from('assets').select('id').eq('department_id', department_id);
    const ids = (deptAssets || []).map((a) => a.id);
    if (ids.length === 0) return res.json({ requests: [] });
    query = query.in('asset_id', ids);
  }

  if (status) query = query.eq('status', status);
  if (asset_id) query = query.eq('asset_id', asset_id);

  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json({ requests: data });
});

// POST /api/maintenance - raise a request (any employee holding/using the asset)
router.post('/', requireAuth, async (req, res) => {
  const { asset_id, issue_description, priority, photo_url } = req.body;
  if (!asset_id || !issue_description) return res.status(400).json({ error: 'asset_id and issue_description are required' });

  const { data, error } = await supabase
    .from('maintenance_requests')
    .insert({
      asset_id,
      raised_by: req.user.id,
      issue_description,
      priority: priority || 'Medium',
      photo_url,
      status: 'Pending'
    })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });

  await logActivity({ actorId: req.user.id, action: 'Raised maintenance request', entityType: 'maintenance_request', entityId: data.id });
  res.status(201).json({ request: data });
});

// PATCH /api/maintenance/:id/approve  (Asset Manager only)
// Asset status auto-updates to Under Maintenance on approval, per spec.
router.patch('/:id/approve', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data: reqRow, error } = await supabase
    .from('maintenance_requests')
    .update({ status: 'Approved', approved_by: req.user.id, approved_at: new Date().toISOString() })
    .eq('id', req.params.id)
    .eq('status', 'Pending')
    .select()
    .single();
  if (error || !reqRow) return res.status(400).json({ error: error?.message || 'Request not in Pending state' });

  await supabase.from('assets').update({ status: 'Under Maintenance' }).eq('id', reqRow.asset_id);
  await logActivity({ actorId: req.user.id, action: 'Approved maintenance request', entityType: 'maintenance_request', entityId: reqRow.id });
  await notify({ employeeId: reqRow.raised_by, type: 'Maintenance Approved', message: 'Your maintenance request was approved', relatedEntityType: 'maintenance_request', relatedEntityId: reqRow.id });

  res.json({ request: reqRow });
});

router.patch('/:id/reject', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { reason } = req.body;
  const { data: reqRow, error } = await supabase
    .from('maintenance_requests')
    .update({ status: 'Rejected', approved_by: req.user.id, resolution_notes: reason })
    .eq('id', req.params.id)
    .eq('status', 'Pending')
    .select()
    .single();
  if (error || !reqRow) return res.status(400).json({ error: error?.message || 'Request not in Pending state' });

  await logActivity({ actorId: req.user.id, action: 'Rejected maintenance request', entityType: 'maintenance_request', entityId: reqRow.id });
  await notify({ employeeId: reqRow.raised_by, type: 'Maintenance Rejected', message: reason || 'Your maintenance request was rejected', relatedEntityType: 'maintenance_request', relatedEntityId: reqRow.id });

  res.json({ request: reqRow });
});

router.patch('/:id/assign-technician', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { technician_name } = req.body;
  const { data, error } = await supabase
    .from('maintenance_requests')
    .update({ status: 'Technician Assigned', technician_name })
    .eq('id', req.params.id)
    .eq('status', 'Approved')
    .select()
    .single();
  if (error || !data) return res.status(400).json({ error: error?.message || 'Request must be Approved first' });
  res.json({ request: data });
});

router.patch('/:id/start-progress', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data, error } = await supabase
    .from('maintenance_requests')
    .update({ status: 'In Progress' })
    .eq('id', req.params.id)
    .eq('status', 'Technician Assigned')
    .select()
    .single();
  if (error || !data) return res.status(400).json({ error: error?.message || 'Request must have a technician assigned first' });
  res.json({ request: data });
});

// PATCH /api/maintenance/:id/resolve
// Smart revert: if asset had an active allocation before maintenance, restore to Allocated.
// Otherwise restore to Available.
router.patch('/:id/resolve', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { resolution_notes } = req.body;
  const { data: reqRow, error } = await supabase
    .from('maintenance_requests')
    .update({ status: 'Resolved', resolution_notes, resolved_at: new Date().toISOString() })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });

  // Check if asset was allocated to someone before maintenance started
  const { data: priorAlloc } = await supabase
    .from('allocations')
    .select('id, employee_id')
    .eq('asset_id', reqRow.asset_id)
    .eq('status', 'Active')
    .maybeSingle();

  const revertStatus = priorAlloc ? 'Allocated' : 'Available';
  await supabase.from('assets').update({ status: revertStatus }).eq('id', reqRow.asset_id);
  await logActivity({ actorId: req.user.id, action: `Resolved maintenance — asset returned to ${revertStatus}`, entityType: 'maintenance_request', entityId: reqRow.id });
  await notify({ employeeId: reqRow.raised_by, type: 'Maintenance Resolved', message: 'Your reported asset issue was resolved', relatedEntityType: 'maintenance_request', relatedEntityId: reqRow.id });

  res.json({ request: reqRow });
});

export default router;
