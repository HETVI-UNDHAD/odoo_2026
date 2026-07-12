import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';
import { logActivity } from '../src/activity.js';

const router = Router();

// GET /api/assets/bookable — public bookable resources list, all authenticated roles
// Employees need this to book shared resources without accessing the full asset list
router.get('/bookable', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('assets')
    .select('id, asset_tag, name, location, department:department_id(id,name)')
    .eq('is_bookable', true)
    .eq('status', 'Available')
    .order('name');
  if (error) return res.status(400).json({ error: error.message });
  res.json({ assets: data });
});

// GET /api/assets?search=&category_id=&status=&department_id=&location=
// Scope: Admin/Asset Manager = all assets; Dept Head = their dept only; Employee = their allocations only (use /allocations instead)
router.get('/', requireAuth, async (req, res) => {
  const { role, department_id: userDeptId } = req.user;
  const { search, category_id, status, department_id, location } = req.query;

  // Employees should use /allocations — block direct asset browsing
  if (role === 'Employee') {
    return res.status(403).json({ error: 'Employees cannot browse the full asset list' });
  }

  let query = supabase
    .from('assets')
    .select('*, category:category_id(id,name), department:department_id(id,name)')
    .order('created_at', { ascending: false });

  // Department Head: always scope to their department, ignore any dept param from client
  if (role === 'Department Head') {
    if (!userDeptId) return res.status(400).json({ error: 'No department assigned to your account' });
    query = query.eq('department_id', userDeptId);
  } else {
    // Admin / Asset Manager: allow optional dept filter from query param
    if (department_id) query = query.eq('department_id', department_id);
  }

  if (category_id) query = query.eq('category_id', category_id);
  if (status) query = query.eq('status', status);
  if (location) query = query.ilike('location', `%${location}%`);
  if (search) {
    query = query.or(
      `asset_tag.ilike.%${search}%,serial_number.ilike.%${search}%,name.ilike.%${search}%`
    );
  }

  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json({ assets: data });
});

// GET /api/assets/:id  (with allocation + maintenance history)
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const [{ data: asset, error: assetErr }, { data: allocations }, { data: maintenance }] = await Promise.all([
    supabase.from('assets').select('*, category:category_id(id,name), department:department_id(id,name)').eq('id', id).single(),
    supabase.from('allocations').select('*, employee:employee_id(id,name), department:department_id(id,name)').eq('asset_id', id).order('created_at', { ascending: false }),
    supabase.from('maintenance_requests').select('*, raised_by_employee:raised_by(id,name)').eq('asset_id', id).order('raised_at', { ascending: false })
  ]);
  if (assetErr) return res.status(404).json({ error: 'Asset not found' });
  res.json({ asset, allocation_history: allocations, maintenance_history: maintenance });
});

// POST /api/assets  (Asset Manager / Admin only)
router.post('/', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const {
    name, category_id, serial_number, acquisition_date, acquisition_cost,
    condition, location, is_bookable, department_id, photo_url, documents
  } = req.body;

  if (!name) return res.status(400).json({ error: 'name is required' });

  const { data: tagData, error: tagErr } = await supabase.rpc('next_asset_tag');
  if (tagErr) return res.status(400).json({ error: tagErr.message });

  const { data, error } = await supabase
    .from('assets')
    .insert({
      asset_tag: tagData,
      name,
      category_id: category_id || null,
      serial_number,
      acquisition_date,
      acquisition_cost,
      condition: condition || 'Good',
      location,
      is_bookable: !!is_bookable,
      department_id: department_id || null,
      photo_url,
      documents: documents || [],
      status: 'Available'
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: `Registered asset ${data.asset_tag} (${data.name})`, entityType: 'asset', entityId: data.id });
  res.status(201).json({ asset: data });
});

router.put('/:id', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const fields = (({ name, category_id, serial_number, acquisition_date, acquisition_cost, condition, location, is_bookable, department_id, photo_url, documents }) =>
    ({ name, category_id, serial_number, acquisition_date, acquisition_cost, condition, location, is_bookable, department_id, photo_url, documents }))(req.body);

  const { data, error } = await supabase.from('assets').update(fields).eq('id', req.params.id).select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ asset: data });
});

// Manually move an asset between lifecycle states not covered by the
// allocation/maintenance/audit workflows (e.g. Retired, Disposed).
router.patch('/:id/status', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { status } = req.body;
  const allowed = ['Available', 'Allocated', 'Reserved', 'Under Maintenance', 'Lost', 'Retired', 'Disposed'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const { data, error } = await supabase.from('assets').update({ status }).eq('id', req.params.id).select().single();
  if (error) return res.status(400).json({ error: error.message });
  await logActivity({ actorId: req.user.id, action: `Set ${data.asset_tag} status to ${status}`, entityType: 'asset', entityId: data.id });
  res.json({ asset: data });
});

export default router;
