import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth } from '../src/authMiddleware.js';

const router = Router();

// GET /api/dashboard/summary - Screen 2 KPI cards
router.get('/summary', requireAuth, async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  const [
    available, allocated,
    maintenanceToday,
    activeBookings,
    pendingTransfers,
    upcomingReturns,
    overdueReturns
  ] = await Promise.all([
    supabase.from('assets').select('id', { count: 'exact', head: true }).eq('status', 'Available'),
    supabase.from('assets').select('id', { count: 'exact', head: true }).eq('status', 'Allocated'),
    supabase.from('maintenance_requests').select('id', { count: 'exact', head: true }).in('status', ['Approved', 'Technician Assigned', 'In Progress']),
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'Upcoming').lte('start_time', nowIso).gte('end_time', nowIso),
    supabase.from('allocations').select('id', { count: 'exact', head: true }).eq('status', 'Transfer Requested'),
    supabase.from('allocations').select('id', { count: 'exact', head: true }).eq('status', 'Active').gte('expected_return_date', today),
    supabase.from('allocations').select('id', { count: 'exact', head: true }).eq('status', 'Active').lt('expected_return_date', today)
  ]);

  res.json({
    assets_available: available.count || 0,
    assets_allocated: allocated.count || 0,
    maintenance_today: maintenanceToday.count || 0,
    active_bookings: activeBookings.count || 0,
    pending_transfers: pendingTransfers.count || 0,
    upcoming_returns: upcomingReturns.count || 0,
    overdue_returns: overdueReturns.count || 0
  });
});

// GET /api/dashboard/recent-activity
router.get('/recent-activity', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*, actor:actor_employee_id(id,name)')
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ recent_activity: data });
});

/* ---------------- Reports & Analytics (Screen 9) ---------------- */

// GET /api/dashboard/reports/department-allocation-summary
router.get('/reports/department-allocation-summary', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('allocations')
    .select('department:department_id(id,name), asset_id')
    .eq('status', 'Active');
  if (error) return res.status(400).json({ error: error.message });

  const summary = {};
  for (const row of data) {
    const deptName = row.department?.name || 'Unassigned';
    summary[deptName] = (summary[deptName] || 0) + 1;
  }
  res.json({ department_allocation_summary: summary });
});

// GET /api/dashboard/reports/maintenance-frequency
router.get('/reports/maintenance-frequency', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('maintenance_requests')
    .select('asset:asset_id(id,asset_tag,name,category_id)');
  if (error) return res.status(400).json({ error: error.message });

  const byAsset = {};
  for (const row of data) {
    const tag = row.asset?.asset_tag || 'Unknown';
    byAsset[tag] = (byAsset[tag] || 0) + 1;
  }
  res.json({ maintenance_frequency_by_asset: byAsset });
});

// GET /api/dashboard/reports/idle-vs-most-used
router.get('/reports/idle-vs-most-used', requireAuth, async (req, res) => {
  const { data: bookingCounts, error } = await supabase
    .from('bookings')
    .select('asset:asset_id(id,asset_tag,name)');
  if (error) return res.status(400).json({ error: error.message });

  const counts = {};
  for (const row of bookingCounts) {
    const tag = row.asset?.asset_tag || 'Unknown';
    counts[tag] = (counts[tag] || 0) + 1;
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  res.json({
    most_used: sorted.slice(0, 5),
    idle_candidates_note: 'Cross-reference assets.is_bookable=true with zero rows in bookings table for a true idle list'
  });
});

// GET /api/dashboard/reports/due-for-maintenance-or-retirement
router.get('/reports/due-for-maintenance-or-retirement', requireAuth, async (req, res) => {
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 5);
  const { data, error } = await supabase
    .from('assets')
    .select('id, asset_tag, name, acquisition_date, status')
    .lt('acquisition_date', oneYearAgo.toISOString().slice(0, 10))
    .not('status', 'in', '(Retired,Disposed)');
  if (error) return res.status(400).json({ error: error.message });
  res.json({ nearing_retirement: data });
});

// GET /api/dashboard/reports/booking-heatmap
router.get('/reports/booking-heatmap', requireAuth, async (req, res) => {
  const { data, error } = await supabase.from('bookings').select('start_time').eq('status', 'Completed');
  if (error) return res.status(400).json({ error: error.message });

  const byHour = Array(24).fill(0);
  for (const row of data) {
    const hour = new Date(row.start_time).getHours();
    byHour[hour]++;
  }
  res.json({ booking_heatmap_by_hour: byHour });
});

export default router;
