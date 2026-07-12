import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';
import { logActivity, notify } from '../src/activity.js';

const router = Router();

// GET /api/allocations?asset_id=&employee_id=&status=
// Employees can only see their own; Dept Heads scoped to their department.
router.get('/', requireAuth, async (req, res) => {
  const { role, id: userId, department_id } = req.user;
  const { asset_id, employee_id, status } = req.query;

  let query = supabase
    .from('allocations')
    .select('*, asset:asset_id(id,asset_tag,name), employee:employee_id(id,name), department:department_id(id,name)')
    .order('created_at', { ascending: false });

  // Enforce data scope server-side
  if (role === 'Employee') {
    query = query.eq('employee_id', userId);
  } else if (role === 'Department Head') {
    query = query.eq('department_id', department_id);
  }

  if (asset_id) query = query.eq('asset_id', asset_id);
  // Employees cannot override their own scope by passing a different employee_id
  if (employee_id && role !== 'Employee') query = query.eq('employee_id', employee_id);
  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json({ allocations: data });
});

// GET /api/allocations/overdue - past Expected Return Date and still Active
router.get('/overdue', requireAuth, async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('allocations')
    .select('*, asset:asset_id(id,asset_tag,name), employee:employee_id(id,name)')
    .eq('status', 'Active')
    .lt('expected_return_date', today);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ overdue: data });
});

// POST /api/allocations - allocate an asset to an employee/department.
// Implements the "double-allocation" conflict rule from Screen 5:
// if the asset already has an Active allocation, block with 409 and
// tell the caller who currently holds it + offer transfer instead.
router.post('/', requireAuth, requireRole('Admin', 'Asset Manager', 'Department Head'), async (req, res) => {
  const { asset_id, employee_id, department_id, expected_return_date } = req.body;
  if (!asset_id || (!employee_id && !department_id)) {
    return res.status(400).json({ error: 'asset_id and (employee_id or department_id) are required' });
  }

  const { data: existing } = await supabase
    .from('allocations')
    .select('*, employee:employee_id(id,name)')
    .eq('asset_id', asset_id)
    .eq('status', 'Active')
    .maybeSingle();

  if (existing) {
    return res.status(409).json({
      error: 'ASSET_ALREADY_ALLOCATED',
      message: `Currently held by ${existing.employee?.name || 'another department'}`,
      current_allocation: existing,
      suggestion: 'Use POST /api/allocations/:id/transfer-request to request a transfer instead'
    });
  }

  const { data: allocation, error } = await supabase
    .from('allocations')
    .insert({
      asset_id,
      employee_id: employee_id || null,
      department_id: department_id || null,
      expected_return_date: expected_return_date || null,
      status: 'Active'
    })
    .select()
    .single();

  // Race-condition backstop: the DB partial unique index will reject a
  // concurrent double-insert even if the check above raced.
  if (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'ASSET_ALREADY_ALLOCATED', message: 'Asset was just allocated by someone else' });
    }
    return res.status(400).json({ error: error.message });
  }

  await supabase.from('assets').update({ status: 'Allocated' }).eq('id', asset_id);
  await logActivity({ actorId: req.user.id, action: `Allocated asset to ${employee_id ? 'employee' : 'department'}`, entityType: 'allocation', entityId: allocation.id });
  if (employee_id) {
    await notify({ employeeId: employee_id, type: 'Asset Assigned', message: 'An asset has been allocated to you', relatedEntityType: 'allocation', relatedEntityId: allocation.id });
  }

  res.status(201).json({ allocation });
});

// POST /api/allocations/:id/transfer-request
router.post('/:id/transfer-request', requireAuth, async (req, res) => {
  const { to_employee_id, reason } = req.body;
  const { data, error } = await supabase
    .from('allocations')
    .update({
      status: 'Transfer Requested',
      transfer_requested_to: to_employee_id,
      transfer_reason: reason,
      transfer_requested_at: new Date().toISOString()
    })
    .eq('id', req.params.id)
    .eq('status', 'Active')
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: 'Requested asset transfer', entityType: 'allocation', entityId: data.id });
  res.json({ allocation: data });
});

// PATCH /api/allocations/:id/transfer-approve (Asset Manager / Department Head)
// Approves -> closes old allocation, opens a new Active one, updates history.
router.patch('/:id/transfer-approve', requireAuth, requireRole('Admin', 'Asset Manager', 'Department Head'), async (req, res) => {
  const { data: oldAlloc, error: findErr } = await supabase
    .from('allocations')
    .select('*')
    .eq('id', req.params.id)
    .eq('status', 'Transfer Requested')
    .single();
  if (findErr || !oldAlloc) return res.status(404).json({ error: 'No pending transfer request found' });

  const { error: closeErr } = await supabase
    .from('allocations')
    .update({ status: 'Returned', actual_return_date: new Date().toISOString(), transfer_approved_at: new Date().toISOString() })
    .eq('id', oldAlloc.id);
  if (closeErr) return res.status(400).json({ error: closeErr.message });

  const { data: newAlloc, error: newErr } = await supabase
    .from('allocations')
    .insert({
      asset_id: oldAlloc.asset_id,
      employee_id: oldAlloc.transfer_requested_to,
      status: 'Active'
    })
    .select()
    .single();
  if (newErr) return res.status(400).json({ error: newErr.message });

  await logActivity({ actorId: req.user.id, action: 'Approved asset transfer', entityType: 'allocation', entityId: newAlloc.id });
  await notify({ employeeId: oldAlloc.transfer_requested_to, type: 'Transfer Approved', message: 'An asset transfer to you has been approved', relatedEntityType: 'allocation', relatedEntityId: newAlloc.id });

  res.json({ closed_allocation: oldAlloc, new_allocation: newAlloc });
});

// PATCH /api/allocations/:id/return-request - Employee initiates a return request
// Sets status to 'Return Requested'; Asset Manager approves via the existing /return endpoint.
router.patch('/:id/return-request', requireAuth, async (req, res) => {
  const { notes } = req.body;
  // Verify the requester is the current holder
  const { data: alloc, error: findErr } = await supabase
    .from('allocations')
    .select('*, employee:employee_id(id,name,auth_user_id)')
    .eq('id', req.params.id)
    .eq('status', 'Active')
    .single();
  if (findErr || !alloc) return res.status(404).json({ error: 'Active allocation not found' });
  if (alloc.employee?.auth_user_id !== req.user.auth_user_id) {
    return res.status(403).json({ error: 'You can only request return of assets allocated to you' });
  }

  const { data, error } = await supabase
    .from('allocations')
    .update({ status: 'Return Requested', return_condition_notes: notes || null })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: 'Requested asset return', entityType: 'allocation', entityId: data.id });
  res.json({ allocation: data });
});

// PATCH /api/allocations/:id/transfer-reject (Asset Manager / Department Head)
// Rejects transfer — asset stays with current holder, status reverts to Active.
router.patch('/:id/transfer-reject', requireAuth, requireRole('Admin', 'Asset Manager', 'Department Head'), async (req, res) => {
  const { reason } = req.body;
  const { data, error } = await supabase
    .from('allocations')
    .update({
      status: 'Active',
      transfer_requested_to: null,
      transfer_reason: null,
      transfer_requested_at: null
    })
    .eq('id', req.params.id)
    .eq('status', 'Transfer Requested')
    .select()
    .single();
  if (error || !data) return res.status(404).json({ error: 'No pending transfer request found' });
  await logActivity({ actorId: req.user.id, action: `Rejected transfer request${reason ? ': ' + reason : ''}`, entityType: 'allocation', entityId: data.id });
  res.json({ allocation: data });
});

// PATCH /api/allocations/:id/return - mark returned, capture condition + condition_grade
router.patch('/:id/return', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { condition_notes, condition_grade } = req.body;
  const { data: alloc, error } = await supabase
    .from('allocations')
    .update({
      status: 'Returned',
      actual_return_date: new Date().toISOString(),
      return_condition_notes: condition_notes || null
    })
    .eq('id', req.params.id)
    .in('status', ['Active', 'Return Requested'])
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });

  // Update asset condition if a grade was provided on check-in
  const assetUpdate = { status: 'Available' };
  if (condition_grade) assetUpdate.condition = condition_grade;
  await supabase.from('assets').update(assetUpdate).eq('id', alloc.asset_id);
  await logActivity({
    actorId: req.user.id,
    action: `Marked asset returned${condition_grade ? ' — condition: ' + condition_grade : ''}`,
    entityType: 'allocation',
    entityId: alloc.id
  });

  res.json({ allocation: alloc });
});

export default router;
