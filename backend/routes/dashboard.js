import { Router } from 'express';
import { supabase } from '../src/supabaseClient.js';
import { requireAuth, requireRole } from '../src/authMiddleware.js';

const router = Router();

// ── helpers ──────────────────────────────────────────────────────────────────
const count = (q) => q.select('id', { count: 'exact', head: true }).then((r) => r.count || 0);
const today = () => new Date().toISOString().slice(0, 10);

// ── GET /api/dashboard/summary ────────────────────────────────────────────────
router.get('/summary', requireAuth, async (req, res) => {
  const { role, id: userId, department_id } = req.user;

  try {
    if (role === 'Admin') {
      const nowIso = new Date().toISOString();
      const [
        departments, activeEmployees,
        available, allocated, underMaintenance, activeBookings, openAudits,
        overdueReturns, pendingTransfers, auditDiscrepancies
      ] = await Promise.all([
        count(supabase.from('departments').eq('status', 'Active')),
        count(supabase.from('employees').eq('status', 'Active')),
        count(supabase.from('assets').eq('status', 'Available')),
        count(supabase.from('assets').eq('status', 'Allocated')),
        count(supabase.from('assets').eq('status', 'Under Maintenance')),
        count(supabase.from('bookings').eq('status', 'Ongoing')),
        count(supabase.from('audit_cycles').eq('status', 'Open')),
        count(supabase.from('allocations').eq('status', 'Active').lt('expected_return_date', today())),
        count(supabase.from('allocations').eq('status', 'Transfer Requested')),
        count(supabase.from('audit_items').in('verification_status', ['Missing', 'Damaged'])),
      ]);

      const { data: activity } = await supabase
        .from('activity_logs')
        .select('*, actor:actor_employee_id(id,name)')
        .order('created_at', { ascending: false })
        .limit(10);

      const { data: deptSummaryRaw } = await supabase
        .from('allocations')
        .select('department:department_id(id,name)')
        .eq('status', 'Active');

      const deptSummary = {};
      for (const r of deptSummaryRaw || []) {
        const name = r.department?.name || 'Unassigned';
        deptSummary[name] = (deptSummary[name] || 0) + 1;
      }

      return res.json({
        kpis: [
          { key: 'departments',      label: 'Departments',        value: departments,      tone: 'accent',   link: '/organization' },
          { key: 'employees',        label: 'Active Employees',   value: activeEmployees,  tone: 'default',  link: '/organization' },
          { key: 'available',        label: 'Assets Available',   value: available,        tone: 'accent' },
          { key: 'allocated',        label: 'Assets Allocated',   value: allocated },
          { key: 'maintenance',      label: 'Under Maintenance',  value: underMaintenance, tone: underMaintenance > 0 ? 'warning' : 'default' },
          { key: 'active_bookings',  label: 'Active Bookings',    value: activeBookings },
          { key: 'open_audits',      label: 'Open Audit Cycles',  value: openAudits,       tone: openAudits > 0 ? 'warning' : 'default', link: '/audit' },
        ],
        attention: [
          { key: 'overdue_returns',      label: 'Overdue Returns',            value: overdueReturns,      tone: overdueReturns > 0 ? 'danger' : 'default' },
          { key: 'pending_transfers',    label: 'Pending Transfer Requests',  value: pendingTransfers,    tone: pendingTransfers > 0 ? 'warning' : 'default', link: '/allocation' },
          { key: 'audit_discrepancies',  label: 'Audit Discrepancies Flagged',value: auditDiscrepancies,  tone: auditDiscrepancies > 0 ? 'danger' : 'default', link: '/audit' },
        ],
        recentActivity: activity || [],
        departmentAllocationSummary: deptSummary,
      });
    }

    if (role === 'Asset Manager') {
      const [available, allocated, maintenance, pendingMaintenance, pendingTransfers, overdueReturns, activeAudits] =
        await Promise.all([
          count(supabase.from('assets').eq('status', 'Available')),
          count(supabase.from('assets').eq('status', 'Allocated')),
          count(supabase.from('assets').eq('status', 'Under Maintenance')),
          count(supabase.from('maintenance_requests').eq('status', 'Pending')),
          count(supabase.from('allocations').eq('status', 'Transfer Requested')),
          count(supabase.from('allocations').eq('status', 'Active').lt('expected_return_date', today())),
          count(supabase.from('audits').eq('status', 'Active')),
        ]);

      const { data: needsAttention } = await supabase
        .from('allocations')
        .select('*, asset:asset_id(id,asset_tag,name), employee:employee_id(id,name)')
        .eq('status', 'Active')
        .lt('expected_return_date', today())
        .limit(10);

      const { data: pendingMaintenanceList } = await supabase
        .from('maintenance_requests')
        .select('*, asset:asset_id(id,asset_tag,name), raised_by_employee:raised_by(id,name)')
        .eq('status', 'Pending')
        .order('raised_at', { ascending: false })
        .limit(10);

      return res.json({
        kpis: [
          { key: 'available', label: 'Available', value: available, tone: 'accent' },
          { key: 'allocated', label: 'Allocated', value: allocated },
          { key: 'maintenance', label: 'Under Maintenance', value: maintenance, tone: 'warning' },
          { key: 'pending_maintenance', label: 'Pending Maintenance Approvals', value: pendingMaintenance, tone: pendingMaintenance > 0 ? 'warning' : 'default', link: '/maintenance' },
          { key: 'pending_transfers', label: 'Pending Transfer Requests', value: pendingTransfers, tone: pendingTransfers > 0 ? 'warning' : 'default', link: '/allocation' },
          { key: 'overdue_returns', label: 'Overdue Returns', value: overdueReturns, tone: overdueReturns > 0 ? 'danger' : 'default' },
          { key: 'active_audits', label: 'Active Audit Cycles', value: activeAudits },
        ],
        needsAttention: needsAttention || [],
        pendingMaintenanceList: pendingMaintenanceList || [],
      });
    }

    if (role === 'Department Head') {
      if (!department_id) return res.status(400).json({ error: 'No department assigned to this account' });

      const [deptAllocations, activeBookings, pendingTransfers, overdueReturns] = await Promise.all([
        count(supabase.from('allocations').eq('status', 'Active').eq('department_id', department_id)),
        count(supabase.from('bookings').eq('status', 'Upcoming').eq('department_id', department_id)),
        count(supabase.from('allocations').eq('status', 'Transfer Requested').eq('department_id', department_id)),
        count(supabase.from('allocations').eq('status', 'Active').eq('department_id', department_id).lt('expected_return_date', today())),
      ]);

      const { data: deptAssets } = await supabase
        .from('allocations')
        .select('*, asset:asset_id(id,asset_tag,name,condition), employee:employee_id(id,name)')
        .eq('status', 'Active')
        .eq('department_id', department_id)
        .order('created_at', { ascending: false });

      const { data: pendingApprovals } = await supabase
        .from('allocations')
        .select('*, asset:asset_id(id,asset_tag,name), employee:employee_id(id,name)')
        .eq('status', 'Transfer Requested')
        .eq('department_id', department_id)
        .order('transfer_requested_at', { ascending: false });

      return res.json({
        kpis: [
          { key: 'dept_allocations', label: 'Assets in My Department', value: deptAllocations, tone: 'accent' },
          { key: 'active_bookings', label: 'Active Bookings', value: activeBookings },
          { key: 'pending_transfers', label: 'Pending Approvals', value: pendingTransfers, tone: pendingTransfers > 0 ? 'warning' : 'default' },
          { key: 'overdue_returns', label: 'Overdue Returns', value: overdueReturns, tone: overdueReturns > 0 ? 'danger' : 'default' },
        ],
        deptAssets: deptAssets || [],
        pendingApprovals: pendingApprovals || [],
      });
    }

    // Employee
    const [myAllocations, myBookings, myMaintenance, myTransfers] = await Promise.all([
      count(supabase.from('allocations').eq('status', 'Active').eq('employee_id', userId)),
      count(supabase.from('bookings').eq('status', 'Upcoming').eq('booked_by', userId)),
      count(supabase.from('maintenance_requests').eq('raised_by', userId).in('status', ['Pending', 'Approved', 'In Progress'])),
      count(supabase.from('allocations').eq('employee_id', userId).in('status', ['Transfer Requested', 'Return Requested'])),
    ]);

    const { data: myAssets } = await supabase
      .from('allocations')
      .select('*, asset:asset_id(id,asset_tag,name,condition)')
      .eq('status', 'Active')
      .eq('employee_id', userId)
      .order('created_at', { ascending: false });

    const { data: myNotifications } = await supabase
      .from('notifications')
      .select('*')
      .eq('employee_id', userId)
      .order('created_at', { ascending: false })
      .limit(5);

    return res.json({
      kpis: [
        { key: 'my_allocations', label: 'Assets Allocated to Me', value: myAllocations, tone: 'accent' },
        { key: 'my_bookings', label: 'My Active Bookings', value: myBookings },
        { key: 'my_maintenance', label: 'Open Maintenance Requests', value: myMaintenance, tone: myMaintenance > 0 ? 'warning' : 'default' },
        { key: 'my_transfers', label: 'Pending Transfer/Return', value: myTransfers },
      ],
      myAssets: myAssets || [],
      myNotifications: myNotifications || [],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load dashboard summary' });
  }
});

// ── GET /api/dashboard/recent-activity  (Admin / Asset Manager only) ─────────
router.get('/recent-activity', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*, actor:actor_employee_id(id,name)')
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ recent_activity: data });
});

/* ── Reports (unchanged) ──────────────────────────────────────────────────── */

router.get('/reports/department-allocation-summary', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data, error } = await supabase.from('allocations').select('department:department_id(id,name), asset_id').eq('status', 'Active');
  if (error) return res.status(400).json({ error: error.message });
  const summary = {};
  for (const row of data) {
    const name = row.department?.name || 'Unassigned';
    summary[name] = (summary[name] || 0) + 1;
  }
  res.json({ department_allocation_summary: summary });
});

router.get('/reports/maintenance-frequency', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data, error } = await supabase.from('maintenance_requests').select('asset:asset_id(id,asset_tag,name,category_id)');
  if (error) return res.status(400).json({ error: error.message });
  const byAsset = {};
  for (const row of data) {
    const tag = row.asset?.asset_tag || 'Unknown';
    byAsset[tag] = (byAsset[tag] || 0) + 1;
  }
  res.json({ maintenance_frequency_by_asset: byAsset });
});

router.get('/reports/idle-vs-most-used', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data, error } = await supabase.from('bookings').select('asset:asset_id(id,asset_tag,name)');
  if (error) return res.status(400).json({ error: error.message });
  const counts = {};
  for (const row of data) {
    const tag = row.asset?.asset_tag || 'Unknown';
    counts[tag] = (counts[tag] || 0) + 1;
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  res.json({ most_used: sorted.slice(0, 5) });
});

router.get('/reports/due-for-maintenance-or-retirement', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 5);
  const { data, error } = await supabase
    .from('assets')
    .select('id, asset_tag, name, acquisition_date, status')
    .lt('acquisition_date', cutoff.toISOString().slice(0, 10))
    .not('status', 'in', '(Retired,Disposed)');
  if (error) return res.status(400).json({ error: error.message });
  res.json({ nearing_retirement: data });
});

router.get('/reports/booking-heatmap', requireAuth, requireRole('Admin', 'Asset Manager'), async (req, res) => {
  const { data, error } = await supabase.from('bookings').select('start_time').eq('status', 'Completed');
  if (error) return res.status(400).json({ error: error.message });
  const byHour = Array(24).fill(0);
  for (const row of data) byHour[new Date(row.start_time).getHours()]++;
  res.json({ booking_heatmap_by_hour: byHour });
});

export default router;
