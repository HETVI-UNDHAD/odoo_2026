import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import KpiCard from '../components/KpiCard';

/* ── helpers ──────────────────────────────────────── */
function timeAgo(d) {
  const m = Math.floor((Date.now() - new Date(d)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function initials(name = '') {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';
}

const ACTION_COLOR = [
  'bg-[#F0FDF4] text-[#16A34A]',
  'bg-[#EFF6FF] text-[#2563EB]',
  'bg-[#FAF5FF] text-[#7C3AED]',
  'bg-[#FFF7ED] text-[#EA580C]',
  'bg-[#F0FDFA] text-[#0D9488]',
];

/* ── KPI grid ─────────────────────────────────────── */
function KpiGrid({ kpis }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 stagger">
      {kpis.map(k => <KpiCard key={k.key} kpiKey={k.key} label={k.label} value={k.value} color={k.color} />)}
    </div>
  );
}

/* ── Quick actions ────────────────────────────────── */
function QuickActions({ actions }) {
  const navigate = useNavigate();
  const ICONS = {
    register: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>,
    book:     <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
    maint:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>,
    reports:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>,
    alloc:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>,
  };
  const iconFor = (label) => {
    const l = label.toLowerCase();
    if (l.includes('register') || l.includes('asset')) return ICONS.register;
    if (l.includes('book')) return ICONS.book;
    if (l.includes('maint')) return ICONS.maint;
    if (l.includes('report')) return ICONS.reports;
    return ICONS.alloc;
  };
  return (
    <div className="flex gap-3 flex-wrap">
      {actions.map((a, i) => (
        <button
          key={a.label}
          className={`btn relative ${i === 0 ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => {
            if (a.onClick) { a.onClick(); return; }
            if (a.to && a.to !== '#') navigate(a.to);
          }}
        >
          {iconFor(a.label)}
          {a.label}
          {a.badge > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 bg-[#EF4444] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {a.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ── Activity timeline ────────────────────────────── */
function ActivityTimeline({ items }) {
  if (!items?.length) return (
    <div className="flex flex-col items-center justify-center py-12 text-[#9CA3AF]">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="mb-3 opacity-40"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <p className="text-sm">No recent activity</p>
    </div>
  );
  return (
    <div className="space-y-0">
      {items.slice(0, 8).map((a, i) => {
        const colorCls = ACTION_COLOR[i % ACTION_COLOR.length];
        return (
          <div key={a.id} className="flex gap-3 py-3 border-b border-[#F3F4F6] last:border-0">
            {/* connector */}
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full ${colorCls} flex items-center justify-center text-xs font-bold shrink-0`}>
                {initials(a.actor?.name || 'SY')}
              </div>
              {i < Math.min(items.length, 8) - 1 && <div className="w-px flex-1 bg-[#E5E7EB] mt-1" />}
            </div>
            <div className="flex-1 min-w-0 pt-1">
              <p className="text-sm text-[#111827] dark:text-[#E2E8F0] leading-snug">
                <span className="font-semibold">{a.actor?.name || 'System'}</span>
                <span className="text-[#6B7280]"> — {a.action}</span>
              </p>
              <p className="text-xs text-[#9CA3AF] mt-0.5">{timeAgo(a.created_at)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ── Dept bar chart ───────────────────────────────── */
function DeptBars({ data }) {
  const entries = Object.entries(data || {});
  if (!entries.length) return <p className="text-sm text-[#9CA3AF] py-4">No allocation data yet.</p>;
  const max = Math.max(...entries.map(([, v]) => v), 1);
  return (
    <div className="space-y-3">
      {entries.map(([dept, val]) => (
        <div key={dept}>
          <div className="flex justify-between text-sm mb-1.5">
            <span className="text-[#374151] dark:text-[#E2E8F0] font-medium truncate max-w-[60%]">{dept}</span>
            <span className="font-bold text-[#16A34A]">{val}</span>
          </div>
          <div className="h-2 bg-[#F3F4F6] dark:bg-[#334155] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#16A34A] to-[#22C55E] rounded-full transition-all duration-700"
              style={{ width: `${(val / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Simple table ─────────────────────────────────── */
function SimpleTable({ title, rows, columns }) {
  if (!rows.length) return (
    <div className="text-center py-8">
      <p className="text-sm text-[#9CA3AF]">No items to show.</p>
    </div>
  );
  return (
    <div className="overflow-x-auto">
      <table>
        <thead>
          <tr>{columns.map(c => <th key={c.key}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {columns.map(c => (
                <td key={c.key}>{c.render ? c.render(row) : row[c.key] ?? '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── Pending list ─────────────────────────────────── */
function PendingList({ items, onAction, actionLabel, acting }) {
  if (!items.length) return <p className="text-sm text-[#9CA3AF] py-4">No pending items.</p>;
  return (
    <ul className="space-y-3">
      {items.map(r => (
        <li key={r.id} className="flex items-center justify-between py-2.5 border-b border-[#F3F4F6] last:border-0 gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#111827] dark:text-[#E2E8F0] truncate">
              {r.asset?.name ?? r.asset?.asset_tag ?? '—'}
            </p>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {r.issue_description || r.transfer_reason || (r.employee?.name ? `→ ${r.employee.name}` : '')}
              {r.raised_by_employee?.name && ` · by ${r.raised_by_employee.name}`}
            </p>
          </div>
          <button
            className="btn btn-primary shrink-0"
            style={{ height: 34, fontSize: 12, padding: '0 14px' }}
            disabled={acting === r.id}
            onClick={() => onAction(r.id)}
          >
            {actionLabel}
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ── Loading skeleton ─────────────────────────────── */
function DashSkeleton() {
  return (
    <div className="space-y-6 animate-pulse2">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[...Array(6)].map((_, i) => <div key={i} className="skeleton h-28 rounded-[18px]" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="skeleton h-64 rounded-[18px] lg:col-span-2" />
        <div className="skeleton h-64 rounded-[18px]" />
      </div>
    </div>
  );
}

/* ── Role dashboards ──────────────────────────────── */
function AdminDashboard({ data, navigate, reload }) {
  return (
    <div className="space-y-6">
      <KpiGrid kpis={data.kpis} />

      <QuickActions actions={[
        { label: 'Register Asset',    to: '/assets',       variant: 'primary' },
        { label: 'Book Resource',     to: '/booking' },
        { label: 'Maintenance',       to: '/maintenance' },
        { label: 'View Reports',      to: '/reports' },
        { label: 'Organization',      to: '/organization' },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Activity */}
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h3 className="section-title">Recent Activity</h3>
            <button className="text-xs text-[#16A34A] font-semibold hover:underline" onClick={() => navigate('/notifications')}>
              View all →
            </button>
          </div>
          <ActivityTimeline items={data.recentActivity} />
        </div>

        {/* Dept summary */}
        <div className="card">
          <h3 className="section-title mb-5">Department Allocations</h3>
          <DeptBars data={data.departmentAllocationSummary} />
        </div>
      </div>
    </div>
  );
}

function AssetManagerDashboard({ data, reload }) {
  const [acting, setActing] = useState(null);

  async function approve(id) {
    setActing(id);
    try { await api.patch(`/maintenance/${id}/approve`); reload(); }
    catch (e) { alert(e.message); }
    finally { setActing(null); }
  }

  return (
    <div className="space-y-6">
      <KpiGrid kpis={data.kpis} />
      <QuickActions actions={[
        { label: 'Register Asset',   to: '/assets',      variant: 'primary' },
        { label: 'Allocate Asset',   to: '/allocation' },
        { label: 'Maintenance',      to: '/maintenance' },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="section-title mb-4">Overdue Returns</h3>
          <SimpleTable
            rows={data.needsAttention || []}
            columns={[
              { key: 'asset',    label: 'Asset',   render: r => r.asset?.name ?? '—' },
              { key: 'employee', label: 'Held By', render: r => r.employee?.name ?? '—' },
              { key: 'expected_return_date', label: 'Due Date' },
            ]}
          />
        </div>
        <div className="card">
          <h3 className="section-title mb-4">Pending Maintenance Approvals</h3>
          <PendingList
            items={data.pendingMaintenanceList || []}
            onAction={approve}
            actionLabel="Approve"
            acting={acting}
          />
        </div>
      </div>
    </div>
  );
}

function DeptHeadDashboard({ data, reload }) {
  const [acting, setActing] = useState(null);

  async function approve(id) {
    setActing(id);
    try { await api.patch(`/allocations/${id}/transfer-approve`); reload(); }
    catch (e) { alert(e.message); }
    finally { setActing(null); }
  }

  return (
    <div className="space-y-6">
      <KpiGrid kpis={data.kpis} />
      <QuickActions actions={[
        { label: 'Approve Requests', to: '#', badge: (data.pendingApprovals||[]).length, variant: 'primary',
          onClick: () => document.getElementById('dept-approvals')?.scrollIntoView({ behavior: 'smooth' }) },
        { label: 'Book Resource',    to: '/booking' },
        { label: "Department Assets",to: '/assets' },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="section-title mb-4">Assets Held by Department</h3>
          <SimpleTable
            rows={data.deptAssets || []}
            columns={[
              { key: 'employee', label: 'Held By',  render: r => r.employee?.name ?? '—' },
              { key: 'asset',    label: 'Asset',    render: r => r.asset?.name ?? '—' },
              { key: 'created_at', label: 'Since',  render: r => r.created_at?.slice(0,10) },
            ]}
          />
        </div>
        <div id="dept-approvals" className="card">
          <h3 className="section-title mb-4">Pending Approvals</h3>
          <PendingList
            items={data.pendingApprovals || []}
            onAction={approve}
            actionLabel="Approve"
            acting={acting}
          />
        </div>
      </div>
    </div>
  );
}

function EmployeeDashboard({ data, reload }) {
  const [returning, setReturning] = useState(null);

  async function requestReturn(id) {
    setReturning(id);
    try { await api.patch(`/allocations/${id}/return-request`); reload(); }
    catch (e) { alert(e.message); }
    finally { setReturning(null); }
  }

  return (
    <div className="space-y-6">
      <KpiGrid kpis={data.kpis} />
      <QuickActions actions={[
        { label: 'Book Resource',          to: '/booking',     variant: 'primary' },
        { label: 'Raise Maintenance',      to: '/maintenance' },
        { label: 'Transfer / Return',      to: '/allocation' },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="section-title mb-4">My Assets</h3>
          {!(data.myAssets?.length) ? (
            <p className="text-sm text-[#9CA3AF] py-4">No assets currently allocated to you.</p>
          ) : (
            <ul className="space-y-3">
              {data.myAssets.map(a => (
                <li key={a.id} className="flex items-center justify-between py-2.5 border-b border-[#F3F4F6] last:border-0">
                  <div>
                    <p className="text-sm font-semibold text-[#111827] dark:text-[#E2E8F0]">{a.asset?.name ?? '—'}</p>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {a.asset?.asset_tag}
                      {a.expected_return_date && ` · Due ${a.expected_return_date}`}
                    </p>
                  </div>
                  <button
                    className="btn btn-outline shrink-0"
                    style={{ height: 34, fontSize: 12, padding: '0 14px' }}
                    disabled={returning === a.id}
                    onClick={() => requestReturn(a.id)}
                  >
                    Return
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <h3 className="section-title mb-4">My Notifications</h3>
          {!(data.myNotifications?.length) ? (
            <p className="text-sm text-[#9CA3AF] py-4">No notifications.</p>
          ) : (
            <ul className="space-y-2">
              {data.myNotifications.slice(0, 6).map(n => (
                <li key={n.id} className={`flex justify-between items-start py-2.5 border-b border-[#F3F4F6] last:border-0 gap-3`}>
                  <div className="flex items-start gap-2.5">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.is_read ? 'bg-[#D1D5DB]' : 'bg-[#16A34A]'}`} />
                    <p className={`text-sm leading-snug ${n.is_read ? 'text-[#6B7280]' : 'text-[#111827] dark:text-[#E2E8F0] font-medium'}`}>
                      {n.message}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#9CA3AF] shrink-0">{timeAgo(n.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Main ─────────────────────────────────────────── */
export default function Dashboard() {
  const { employee } = useAuth();
  const navigate = useNavigate();
  const [data,  setData]  = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const kpiDefs = [
        { key: 'assets_available',  label: 'Available',         color: 'green'  },
        { key: 'assets_allocated',  label: 'Allocated',         color: 'blue'   },
        { key: 'maintenance_today', label: 'Maintenance',       color: 'yellow' },
        { key: 'active_bookings',   label: 'Bookings',          color: 'purple' },
        { key: 'pending_transfers', label: 'Transfers',         color: 'orange' },
        { key: 'upcoming_returns',  label: 'Upcoming Returns',  color: 'teal'   },
        { key: 'overdue_returns',   label: 'Overdue Returns',   color: 'red'    },
      ];
      const role = employee?.role;
      const isAdminOrMgr = role === 'Admin' || role === 'Asset Manager';

      const [raw, actRes, deptRes] = await Promise.all([
        api.get('/dashboard/summary'),
        isAdminOrMgr ? api.get('/dashboard/recent-activity') : Promise.resolve(null),
        isAdminOrMgr ? api.get('/dashboard/reports/department-allocation-summary') : Promise.resolve(null),
      ]);

      const kpis = kpiDefs
        .filter(({ key }) => raw[key] !== undefined)
        .map(({ key, label, color }) => ({ key, label, value: raw[key], color }));

      setData({
        ...raw,
        kpis,
        recentActivity: actRes?.recent_activity ?? [],
        departmentAllocationSummary: deptRes?.department_allocation_summary ?? {},
      });
    } catch (e) { setError(e.message); }
  }, [employee?.role]);

  useEffect(() => { load(); }, [load]);

  if (!data && !error) return <DashSkeleton />;
  if (error) return (
    <div className="card border-red-200 bg-red-50 text-red-600 text-sm flex items-center gap-3">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      {error}
    </div>
  );

  const role  = employee?.role;
  const props = { data, navigate, reload: load };

  return (
    <div className="animate-fadeUp">
      {role === 'Admin'           && <AdminDashboard        {...props} />}
      {role === 'Asset Manager'   && <AssetManagerDashboard {...props} />}
      {role === 'Department Head' && <DeptHeadDashboard     {...props} />}
      {role === 'Employee'        && <EmployeeDashboard     {...props} />}
    </div>
  );
}
