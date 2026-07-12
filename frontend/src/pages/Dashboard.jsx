import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import KpiCard from '../components/KpiCard';
import QuickActionButton from '../components/QuickActionButton';

// ── Shared header ─────────────────────────────────────────────────────────────
function DashboardHeader({ name, role }) {
  const BADGE = {
    Admin:           'bg-purple-100 text-purple-700',
    'Asset Manager': 'bg-blue-100 text-blue-700',
    'Department Head':'bg-teal-100 text-teal-700',
    Employee:        'bg-slate-100 text-slate-600',
  };
  return (
    <div className="flex items-center gap-3">
      <h1 className="text-xl font-semibold">Welcome, {name}</h1>
      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${BADGE[role] || BADGE.Employee}`}>{role}</span>
    </div>
  );
}

// ── KPI grid ──────────────────────────────────────────────────────────────────
function KpiGrid({ kpis }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {kpis.map((k) => <KpiCard key={k.key} {...k} />)}
    </div>
  );
}

// ── Quick actions row ─────────────────────────────────────────────────────────
function QuickActions({ actions }) {
  return (
    <div className="flex gap-3 flex-wrap">
      {actions.map((a) => <QuickActionButton key={a.label} {...a} />)}
    </div>
  );
}

// ── Simple table widget ───────────────────────────────────────────────────────
function SimpleTable({ title, rows, columns }) {
  return (
    <div className="card">
      <h2 className="font-medium mb-3">{title}</h2>
      {rows.length === 0
        ? <p className="text-sm text-slate-400">Nothing to show.</p>
        : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-border">
                  {columns.map((c) => <th key={c.key} className="pb-2 pr-4 font-medium">{c.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className="border-b border-border/50 last:border-0">
                    {columns.map((c) => (
                      <td key={c.key} className="py-2 pr-4 text-slate-700">
                        {c.render ? c.render(row) : row[c.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
    </div>
  );
}

// ── Role dashboards ───────────────────────────────────────────────────────────

function AdminDashboard({ data, navigate }) {
  const deptChart = Object.entries(data.departmentAllocationSummary || {});
  const maxVal = Math.max(...deptChart.map(([, v]) => v), 1);

  return (
    <>
      <KpiGrid kpis={data.kpis} />
      <QuickActions actions={[
        { label: '+ Add Department',    to: '/organization', variant: 'primary' },
        { label: '+ Add Asset Category',to: '/organization' },
        { label: 'Promote Employee',    to: '/organization' },
        { label: 'View Reports',        to: '/reports' },
      ]} />

      {deptChart.length > 0 && (
        <div className="card">
          <h2 className="font-medium mb-4">Department Allocation Summary</h2>
          <div className="space-y-2">
            {deptChart.map(([dept, val]) => (
              <div key={dept} className="flex items-center gap-3 text-sm">
                <span className="w-36 truncate text-slate-600">{dept}</span>
                <div className="flex-1 bg-slate-100 rounded-full h-2">
                  <div className="bg-accent h-2 rounded-full" style={{ width: `${(val / maxVal) * 100}%` }} />
                </div>
                <span className="w-6 text-right text-slate-500">{val}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="font-medium mb-3">Org-wide Activity</h2>
        <ul className="space-y-2 text-sm text-slate-600">
          {(data.recentActivity || []).length === 0 && <li className="text-slate-400">No recent activity.</li>}
          {(data.recentActivity || []).map((a) => (
            <li key={a.id} className="flex justify-between border-b border-border/60 pb-1">
              <span>{a.action}{a.actor ? ` — ${a.actor.name}` : ''}</span>
              <span className="text-slate-400 text-xs">{new Date(a.created_at).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function AssetManagerDashboard({ data, navigate, reload }) {
  const [acting, setActing] = useState(null);

  async function approveMaintenance(id) {
    setActing(id);
    try { await api.patch(`/maintenance/${id}/approve`); reload(); }
    catch (e) { alert(e.message); }
    finally { setActing(null); }
  }

  async function rejectMaintenance(id) {
    const reason = prompt('Rejection reason:');
    if (reason === null) return;
    setActing(id);
    try { await api.patch(`/maintenance/${id}/reject`, { reason }); reload(); }
    catch (e) { alert(e.message); }
    finally { setActing(null); }
  }

  return (
    <>
      <KpiGrid kpis={data.kpis} />
      <QuickActions actions={[
        { label: '+ Register Asset',          to: '/assets', variant: 'primary' },
        { label: 'Allocate Asset',            to: '/allocation' },
        { label: 'Review Maintenance',        to: '/maintenance' },
      ]} />

      <SimpleTable
        title="Overdue Returns"
        rows={data.needsAttention || []}
        columns={[
          { key: 'asset',    label: 'Asset',    render: (r) => r.asset?.name ?? '—' },
          { key: 'employee', label: 'Held By',  render: (r) => r.employee?.name ?? '—' },
          { key: 'expected_return_date', label: 'Due Date' },
        ]}
      />

      <div className="card">
        <h2 className="font-medium mb-3">Pending Maintenance Approvals</h2>
        {(data.pendingMaintenanceList || []).length === 0
          ? <p className="text-sm text-slate-400">No pending requests.</p>
          : (
            <ul className="space-y-3">
              {data.pendingMaintenanceList.map((r) => (
                <li key={r.id} className="flex items-center justify-between border-b border-border/50 pb-2 text-sm">
                  <div>
                    <span className="font-medium">{r.asset?.name ?? '—'}</span>
                    <span className="text-slate-500 ml-2">— {r.issue_description}</span>
                    <span className="text-slate-400 ml-2 text-xs">by {r.raised_by_employee?.name}</span>
                  </div>
                  <div className="flex gap-2">
                    <button className="btn-primary text-xs py-1 px-2" disabled={acting === r.id} onClick={() => approveMaintenance(r.id)}>Approve</button>
                    <button className="btn-outline text-xs py-1 px-2" disabled={acting === r.id} onClick={() => rejectMaintenance(r.id)}>Reject</button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </div>
    </>
  );
}

function DeptHeadDashboard({ data, navigate, reload }) {
  const [acting, setActing] = useState(null);

  async function approveTransfer(id) {
    setActing(id);
    try { await api.patch(`/allocations/${id}/transfer-approve`); reload(); }
    catch (e) { alert(e.message); }
    finally { setActing(null); }
  }

  const pendingCount = (data.pendingApprovals || []).length;

  return (
    <>
      <KpiGrid kpis={data.kpis} />
      <QuickActions actions={[
        { label: 'Approve Pending Requests', to: '#', badge: pendingCount, variant: 'primary',
          onClick: () => document.getElementById('dept-approvals')?.scrollIntoView({ behavior: 'smooth' }) },
        { label: 'Book a Resource',          to: '/booking' },
        { label: "My Department's Assets",   to: '/assets' },
      ]} />

      <SimpleTable
        title="Assets Held by Department"
        rows={data.deptAssets || []}
        columns={[
          { key: 'employee',              label: 'Held By',  render: (r) => r.employee?.name ?? '—' },
          { key: 'asset',                 label: 'Asset',    render: (r) => r.asset?.name ?? '—' },
          { key: 'asset_tag',             label: 'Tag',      render: (r) => r.asset?.asset_tag ?? '—' },
          { key: 'created_at',            label: 'Since',    render: (r) => r.created_at?.slice(0, 10) },
          { key: 'expected_return_date',  label: 'Expected Return' },
        ]}
      />

      <div id="dept-approvals" className="card">
        <h2 className="font-medium mb-3">Pending Approvals</h2>
        {(data.pendingApprovals || []).length === 0
          ? <p className="text-sm text-slate-400">No pending approvals.</p>
          : (
            <ul className="space-y-3">
              {data.pendingApprovals.map((r) => (
                <li key={r.id} className="flex items-center justify-between border-b border-border/50 pb-2 text-sm">
                  <div>
                    <span className="font-medium">{r.asset?.name ?? '—'}</span>
                    <span className="text-slate-500 ml-2">→ {r.employee?.name ?? '—'}</span>
                    {r.transfer_reason && <span className="text-slate-400 ml-2 text-xs">"{r.transfer_reason}"</span>}
                  </div>
                  <button className="btn-primary text-xs py-1 px-2" disabled={acting === r.id} onClick={() => approveTransfer(r.id)}>
                    Approve Transfer
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </div>
    </>
  );
}

function EmployeeDashboard({ data, navigate, reload }) {
  const [returning, setReturning] = useState(null);

  async function requestReturn(id) {
    setReturning(id);
    try { await api.patch(`/allocations/${id}/return-request`); reload(); }
    catch (e) { alert(e.message); }
    finally { setReturning(null); }
  }

  return (
    <>
      <KpiGrid kpis={data.kpis} />
      <QuickActions actions={[
        { label: 'Book a Resource',              to: '/booking', variant: 'primary' },
        { label: 'Raise Maintenance Request',    to: '/maintenance' },
        { label: 'Request Transfer / Return',    to: '/allocation' },
      ]} />

      <div className="card">
        <h2 className="font-medium mb-3">My Assets</h2>
        {(data.myAssets || []).length === 0
          ? <p className="text-sm text-slate-400">No assets currently allocated to you.</p>
          : (
            <ul className="space-y-3">
              {data.myAssets.map((a) => (
                <li key={a.id} className="flex items-center justify-between border-b border-border/50 pb-2 text-sm">
                  <div>
                    <span className="font-medium">{a.asset?.name ?? '—'}</span>
                    <span className="text-slate-400 ml-2 text-xs">{a.asset?.asset_tag}</span>
                    {a.asset?.condition && <span className="ml-2 text-xs text-slate-500">· {a.asset.condition}</span>}
                    {a.expected_return_date && <span className="ml-2 text-xs text-slate-400">Due {a.expected_return_date}</span>}
                  </div>
                  <button
                    className="btn-outline text-xs py-1 px-2"
                    disabled={returning === a.id}
                    onClick={() => requestReturn(a.id)}
                  >
                    Return
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </div>

      <div className="card">
        <h2 className="font-medium mb-3">My Notifications</h2>
        {(data.myNotifications || []).length === 0
          ? <p className="text-sm text-slate-400">No notifications.</p>
          : (
            <ul className="space-y-2 text-sm">
              {data.myNotifications.map((n) => (
                <li key={n.id} className={`border-b border-border/50 pb-1 ${!n.is_read ? 'font-medium text-slate-800' : 'text-slate-500'}`}>
                  {n.message}
                  <span className="ml-2 text-xs text-slate-400">{new Date(n.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )
        }
      </div>
    </>
  );
}

// ── Main shell ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { employee } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setError(null);
    api.get('/dashboard/summary').then(setData).catch((e) => setError(e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!data && !error) return <div className="text-slate-400 text-sm">Loading dashboard…</div>;
  if (error) return <div className="card border-red-200 bg-red-50 text-red-600 text-sm">{error}</div>;

  const role = employee?.role;
  const props = { data, navigate, reload: load };

  return (
    <div className="space-y-6">
      <DashboardHeader name={employee?.name} role={role} />

      {role === 'Admin'           && <AdminDashboard        {...props} />}
      {role === 'Asset Manager'   && <AssetManagerDashboard {...props} />}
      {role === 'Department Head' && <DeptHeadDashboard     {...props} />}
      {role === 'Employee'        && <EmployeeDashboard     {...props} />}
    </div>
  );
}
