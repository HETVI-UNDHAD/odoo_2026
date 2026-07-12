import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';
import { logActivity, notify } from '../src/activity.js';

const router = Router();

/* ---------------- Departments (Screen 3, Tab A) ---------------- */

router.get('/departments', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('departments')
    .select('*, head:head_employee_id(id,name,email), parent:parent_department_id(id,name)')
    .order('name');
  if (error) return res.status(400).json({ error: error.message });
  res.json({ departments: data });
});

router.post('/departments', requireAuth, requireRole('Admin'), async (req, res) => {
  const { name, head_employee_id, parent_department_id, status } = req.body;
  const { data, error } = await supabase
    .from('departments')
    .insert({ name, head_employee_id, parent_department_id, status: status || 'Active' })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: `Created department "${name}"`, entityType: 'department', entityId: data.id });
  res.status(201).json({ department: data });
});

router.put('/departments/:id', requireAuth, requireRole('Admin'), async (req, res) => {
  const { name, head_employee_id, parent_department_id, status } = req.body;
  const { data, error } = await supabase
    .from('departments')
    .update({ name, head_employee_id, parent_department_id, status })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: `Updated department "${data.name}"`, entityType: 'department', entityId: data.id });
  res.json({ department: data });
});

router.patch('/departments/:id/deactivate', requireAuth, requireRole('Admin'), async (req, res) => {
  const { data, error } = await supabase
    .from('departments')
    .update({ status: 'Inactive' })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: `Deactivated department "${data.name}"`, entityType: 'department', entityId: data.id });
  res.json({ department: data });
});

/* ---------------- Asset Categories (Screen 3, Tab B) ---------------- */

router.get('/categories', requireAuth, async (req, res) => {
  const { data, error } = await supabase.from('asset_categories').select('*').order('name');
  if (error) return res.status(400).json({ error: error.message });
  res.json({ categories: data });
});

router.post('/categories', requireAuth, requireRole('Admin'), async (req, res) => {
  const { name, extra_fields } = req.body;
  const { data, error } = await supabase
    .from('asset_categories')
    .insert({ name, extra_fields: extra_fields || {} })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: `Created category "${name}"`, entityType: 'asset_category', entityId: data.id });
  res.status(201).json({ category: data });
});

router.put('/categories/:id', requireAuth, requireRole('Admin'), async (req, res) => {
  const { name, extra_fields } = req.body;
  const { data, error } = await supabase
    .from('asset_categories')
    .update({ name, extra_fields })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ category: data });
});

/* ---------------- Employee Directory (Screen 3, Tab C) ---------------- */

router.get('/employees', requireAuth, async (req, res) => {
  const { department_id, role, status } = req.query;
  let query = supabase.from('employees').select('*, department:department_id(id,name)').order('name');
  if (department_id) query = query.eq('department_id', department_id);
  if (role) query = query.eq('role', role);
  if (status) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json({ employees: data });
});

router.put('/employees/:id', requireAuth, requireRole('Admin'), async (req, res) => {
  const { name, department_id, status } = req.body;
  const { data, error } = await supabase
    .from('employees')
    .update({ name, department_id, status })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ employee: data });
});

// The ONLY endpoint in the app that changes a role. Admin-only, and it
// simply promotes an existing employee row rather than letting anyone
// self-assign at signup.
router.patch('/employees/:id/role', requireAuth, requireRole('Admin'), async (req, res) => {
  const { role } = req.body;
  const allowed = ['Employee', 'Department Head', 'Asset Manager', 'Admin'];
  if (!allowed.includes(role)) return res.status(400).json({ error: 'Invalid role' });

  const { data, error } = await supabase
    .from('employees')
    .update({ role })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });

  await logActivity({
    actorId: req.user.id,
    action: `Promoted ${data.name} to ${role}`,
    entityType: 'employee',
    entityId: data.id
  });
  await notify({
    employeeId: data.id,
    type: 'Role Updated',
    message: `You have been promoted to ${role}`,
    relatedEntityType: 'employee',
    relatedEntityId: data.id
  });

  res.json({ employee: data });
});

export default router;
