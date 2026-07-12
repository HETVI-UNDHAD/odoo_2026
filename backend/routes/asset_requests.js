import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';
import { logActivity, notify } from '../src/activity.js';

const router = Router();

// GET /api/asset-requests
// Employee/Dept Head: own requests. Asset Manager/Admin: all pending.
router.get('/', requireAuth, async (req, res) => {
  const { role, id: userId, department_id } = req.user;

  let query = supabase
    .from('asset_requests')
    .select(`
      *,
      requested_by_employee:requested_by(id,name),
      asset:asset_id(id,asset_tag,name),
      category:asset_category_id(id,name),
      department:department_id(id,name)
    `)
    .order('created_at', { ascending: false });

  if (role === 'Employee' || role === 'Department Head') {
    if (role === 'Department Head' && department_id) {
      query = query.or(`requested_by.eq.${userId},department_id.eq.${department_id}`);
    } else {
      query = query.eq('requested_by', userId);
    }
  }
  // Admin / Asset Manager see all

  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json({ requests: data });
});

// POST /api/asset-requests — Employee or Dept Head submits a resource request
router.post('/', requireAuth, async (req, res) => {
  const { asset_id, asset_category_id, reason } = req.body;
  if (!reason) return res.status(400).json({ error: 'reason is required' });
  if (!asset_id && !asset_category_id) {
    return res.status(400).json({ error: 'Provide asset_id or asset_category_id' });
  }

  const { data, error } = await supabase
    .from('asset_requests')
    .insert({
      requested_by: req.user.id,
      department_id: req.user.department_id || null,
      asset_id: asset_id || null,
      asset_category_id: asset_category_id || null,
      reason,
      status: 'Pending'
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: 'Submitted asset request', entityType: 'asset_request', entityId: data.id });
  res.status(201).json({ request: data });
});

// PATCH /api/asset-requests/:id/approve — Asset Manager allocates the asset
router.patch('/:id/approve', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { expected_return_date, review_notes } = req.body;

  const { data: reqRow, error: findErr } = await supabase
    .from('asset_requests')
    .select('*')
    .eq('id', req.params.id)
    .eq('status', 'Pending')
    .single();
  if (findErr || !reqRow) return res.status(404).json({ error: 'Pending request not found' });
  if (!reqRow.asset_id) return res.status(400).json({ error: 'No specific asset on this request — assign an asset_id first' });

  // Check for existing active allocation
  const { data: existing } = await supabase
    .from('allocations')
    .select('id')
    .eq('asset_id', reqRow.asset_id)
    .eq('status', 'Active')
    .maybeSingle();
  if (existing) return res.status(409).json({ error: 'Asset is already allocated to someone else' });

  // Create allocation
  const { data: allocation, error: allocErr } = await supabase
    .from('allocations')
    .insert({
      asset_id: reqRow.asset_id,
      employee_id: reqRow.requested_by,
      department_id: reqRow.department_id || null,
      expected_return_date: expected_return_date || null,
      status: 'Active'
    })
    .select()
    .single();
  if (allocErr) return res.status(400).json({ error: allocErr.message });

  await supabase.from('assets').update({ status: 'Allocated' }).eq('id', reqRow.asset_id);

  // Mark request approved
  await supabase
    .from('asset_requests')
    .update({
      status: 'Approved',
      reviewed_by: req.user.id,
      review_notes: review_notes || null,
      allocation_id: allocation.id,
      reviewed_at: new Date().toISOString()
    })
    .eq('id', reqRow.id);

  await logActivity({ actorId: req.user.id, action: 'Approved asset request and allocated asset', entityType: 'asset_request', entityId: reqRow.id });
  await notify({ employeeId: reqRow.requested_by, type: 'Asset Request Approved', message: 'Your asset request was approved and the asset has been allocated to you', relatedEntityType: 'asset_request', relatedEntityId: reqRow.id });

  res.json({ allocation });
});

// PATCH /api/asset-requests/:id/reject — Asset Manager rejects
router.patch('/:id/reject', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { review_notes } = req.body;

  const { data, error } = await supabase
    .from('asset_requests')
    .update({
      status: 'Rejected',
      reviewed_by: req.user.id,
      review_notes: review_notes || null,
      reviewed_at: new Date().toISOString()
    })
    .eq('id', req.params.id)
    .eq('status', 'Pending')
    .select()
    .single();
  if (error || !data) return res.status(404).json({ error: 'Pending request not found' });

  await logActivity({ actorId: req.user.id, action: 'Rejected asset request', entityType: 'asset_request', entityId: data.id });
  await notify({ employeeId: data.requested_by, type: 'Asset Request Rejected', message: review_notes || 'Your asset request was rejected', relatedEntityType: 'asset_request', relatedEntityId: data.id });

  res.json({ request: data });
});

export default router;
