import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';

const router = Router();

const today = () => new Date().toISOString().slice(0, 10);

// Fixed count helper — builds and executes the query correctly
async function count(table, filters = {}) {
  let q = supabase.from(table).select('*', { count: 'exact', head: true });
  for (const [key, val] of Object.entries(filters)) {
    if (key === '_lt') {
      for (const [col, v] of Object.entries(val)) q = q.lt(col, v);
    } else if (key === '_in') {
      for (const [col, v] of Object.entries(val)) q = q.in(col, v);
    } else if (key === '_not_in') {
      for (const [col, v] of Object.entries(val)) q = q.not(col, 'in', `(${v.join(',')})`);
    } else {
      q = q.eq(key, val);
    }
  }
  const { count: c, error } = await q;
  if (error) { console.error('count error', table, filters, error.message); return 0; }
  return c || 0;
}

// ── GET /api/dashboard/summary ────────────────────────────────────────────────
router.get('/summary', requireAuth, async (req, res) => {
  const { role, id: userId, department_id } = req.user;

  try {
    if (role === 'Admin' || role === 'Asset Manager') {
      const [
        assets_available,
        assets_allocated,
        maintenance_today,
        active_bookings,
        pending_transfers,
        upcoming_returns,
        overdue_returns,
      ] = await Promise.all([
        count('assets',      { status: 'Available' }),
        count('assets',      { status: 'Allocated' }),
        count('assets',      { status: 'Under Maintenance' }),
        count('bookings',    { status: 'Upcoming' }),
        count('allocations', { status: 'Transfer Requested' }),
        count('allocations', { status: 'Active' }),
        count('allocations', { status: 'Active', _lt: { expected_return_date: today() } }),
      ]);

      return res.json({
        assets_available,
        assets_allocated,
        maintenance_today,
        active_bookings,
        pending_transfers,
        upcoming_returns,
        overdue_returns,
      });
    }

    if (role === 'Department Head') {
      const deptId = department_id;
      if (!deptId) return res.status(400).json({ error: 'No department assigned' });

      const [
        assets_available,
        assets_allocated,
        active_bookings,
        pending_transfers,
        upcoming_returns,
        overdue_returns,
      ] = await Promise.all([
        count('assets',      { status: 'Available', department_id: deptId }),
        count('allocations', { status: 'Active',    department_id: deptId }),
        count('bookings',    { status: 'Upcoming',  department_id: deptId }),
        count('allocations', { status: 'Transfer Requested', department_id: deptId }),
        count('allocations', { status: 'Active',    department_id: deptId }),
        count('allocations', { status: 'Active',    department_id: deptId, _lt: { expected_return_date: today() } }),
      ]);

      return res.json({
        assets_available,
        assets_allocated,
        maintenance_today: 0,
        active_bookings,
        pending_transfers,
        upcoming_returns,
        overdue_returns,
      });
    }

    // Employee
    const [
      assets_available,
      assets_allocated,
      active_bookings,
      pending_transfers,
      upcoming_returns,
    ] = await Promise.all([
      count('allocations', { status: 'Active', employee_id: userId }),
      count('allocations', { status: 'Active', employee_id: userId }),
      count('bookings',    { status: 'Upcoming', booked_by: userId }),
      count('allocations', { employee_id: userId, _in: { status: ['Transfer Requested','Return Requested'] } }),
      count('allocations', { status: 'Active', employee_id: userId }),
    ]);

    return res.json({
      assets_available,
      assets_allocated,
      maintenance_today: 0,
      active_bookings,
      pending_transfers,
      upcoming_returns,
      overdue_returns: 0,
    });

  } catch (err) {
    console.error('[dashboard/summary]', err);
    res.status(500).json({ error: 'Failed to load dashboard summary', detail: err.message });
  }
});

// ── GET /api/dashboard/recent-activity ───────────────────────────────────────
router.get('/recent-activity', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, actor:actor_employee_id(id,name)')
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) return res.status(400).json({ error: error.message });
    res.json({ recent_activity: data || [] });
  } catch (err) {
    console.error('[dashboard/recent-activity]', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Reports ───────────────────────────────────────────────────────────────────
router.get('/reports/department-allocation-summary', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('allocations')
      .select('department:department_id(id,name)')
      .eq('status', 'Active');
    if (error) return res.status(400).json({ error: error.message });
    const summary = {};
    for (const row of data || []) {
      const name = row.department?.name || 'Unassigned';
      summary[name] = (summary[name] || 0) + 1;
    }
    res.json({ department_allocation_summary: summary });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/reports/maintenance-frequency', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('maintenance_requests')
      .select('asset:asset_id(id,asset_tag)');
    if (error) return res.status(400).json({ error: error.message });
    const byAsset = {};
    for (const row of data || []) {
      const tag = row.asset?.asset_tag || 'Unknown';
      byAsset[tag] = (byAsset[tag] || 0) + 1;
    }
    res.json({ maintenance_frequency_by_asset: byAsset });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/reports/idle-vs-most-used', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('bookings')
      .select('asset:asset_id(id,asset_tag)');
    if (error) return res.status(400).json({ error: error.message });
    const counts = {};
    for (const row of data || []) {
      const tag = row.asset?.asset_tag || 'Unknown';
      counts[tag] = (counts[tag] || 0) + 1;
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    res.json({ most_used: sorted.slice(0, 5) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/reports/due-for-maintenance-or-retirement', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  try {
    const cutoff = new Date();
    cutoff.setFullYear(cutoff.getFullYear() - 5);
    const { data, error } = await supabase
      .from('assets')
      .select('id, asset_tag, name, acquisition_date, status')
      .lt('acquisition_date', cutoff.toISOString().slice(0, 10))
      .not('status', 'in', '(Retired,Disposed)');
    if (error) return res.status(400).json({ error: error.message });
    res.json({ nearing_retirement: data || [] });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
