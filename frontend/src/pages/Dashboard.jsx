import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import KpiCard from '../components/KpiCard';
import QuickActionButton from '../components/QuickActionButton';
import AdminDashboard from './AdminDashboard';

function DashboardHeader({ name, role }) {
  const BADGE = {
    Admin:            'bg-purple-100 text-purple-700',
    'Asset Manager':  'bg-blue-100 text-blue-700',
    'Department Head':'bg-teal-100 text-teal-700',
    Employee:         'bg-gray-100 text-gray-600',
  };
  return (
    <div className="flex items-center gap-3">
      <h1 className="text-2xl font-bold text-textPrimary">Welcome, {name}</h1>
      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${BADGE[role] || BADGE.Employee}`}>{role}</span>
    </div>
  );
}

function KpiGrid({ kpis }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 stagger">
      {kpis.map(k => <KpiCard key={k.key} {...k} />)}
    </div>
  );
}

function QuickActions({ actions }) {
  return (
    <div className="flex gap-3 flex-wrap">
      {actions.map(a => <QuickActionButton key={a.label} {...a} />)}
    </div>
  );
}

function SimpleTable({ title, rows, columns, emptyText = 'Nothing to show.' }) {
  return (
    <div className="card p-0 overflow-hidden">
      <div className="px-6 py-4 border-b border-border">
        <h2 className="section-title">{title}</h2>
      </div>
      {rows.length === 0
        ? <p className="text-sm text-textSecondary px-6 py-5">{emptyText}</p>
        : (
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
        )
      }
    </div>
  );
}

function AssetManagerDashboard({ data, reload }) {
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
      <KpiGrid kpis={data.kpis || []} />
      <QuickActions actions={[
        { label: '+ Register Asset',   to: '/assets',     variant: 'primary' },
        { label: 'Allocate Asset',     to: '/allocation' },
        { label: 'Review Maintenance', to: '/maintenance' },
      ]} />
      <SimpleTable
        title="Overdue Returns"
        rows={data.needsAttention || []}
        emptyText="No overdue returns."
        columns={[
          { key: 'asset',    label: 'Asset',    render: r => `${r.asset?.asset_tag} — ${r.asset?.name}` },
          { key: 'employee', label: 'Held By',  render: r => r.employee?.name ?? '—' },
          { key: 'expected_return_date', label: 'Due Date' },
        ]}
      />
      <div className="card">
        <h2 className="section-title mb-4">Pending Maintenance Approvals</h2>
        {(data.pendingMaintenanceList || []).length === 0
          ? <p className="text-sm text-textSecondary">No pending requests.</p>
          : (
            <ul className="space-y-3">
              {data.pendingMaintenanceList.map(r => (
                <li key={r.id} className="flex items-center justify-between border-b border-border pb-3 last:border-0 text-sm">
                  <div>
                    <span className="font-semibold text-textPrimary">{r.asset?.asset_tag} — {r.asset?.name ?? '—'}</span>
                    <span className="text-textSecondary ml-2">· {r.issue_description}</span>
                    <span className="text-textSecondary ml-2 text-xs">by {r.raised_by_employee?.name}</span>
                    <span className={`ml-2 text-xs font-semibold ${
                      r.priority === 'Critical' ? 'text-danger' :
                      r.priority === 'High' ? 'text-warning' : 'text-textSecondary'
                    }`}>{r.priority}</span>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button className="btn btn-primary" style={{ height: 32, fontSize: 12, padding: '0 12px' }}
                      disabled={acting === r.id} onClick={() => approveMaintenance(r.id)}>Approve</button>
                    <button className="btn btn-danger" style={{ height: 32, fontSize: 12, padding: '0 12px' }}
                      disabled={acting === r.id} onClick={() => rejectMaintenance(r.id)}>Reject</button>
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

function DeptHeadDashboard({ data, reload }) {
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
      <KpiGrid kpis={data.kpis || []} />
      <QuickActions actions={[
        { label: 'Approve Pending Requests', badge: pendingCount, variant: 'primary',
          onClick: () => document.getElementById('dept-approvals')?.scrollIntoView({ behavior: 'smooth' }) },
        { label: 'Book a Resource',          to: '/booking' },
        { label: "My Department's Assets",   to: '/assets' },
      ]} />
      <SimpleTable
        title="Assets Held by Department"
        rows={data.deptAssets || []}
        emptyText="No assets currently allocated to your department."
        columns={[
          { key: 'employee',             label: 'Held By',        render: r => r.employee?.name ?? '—' },
          { key: 'asset',                label: 'Asset',          render: r => `${r.asset?.asset_tag} — ${r.asset?.name}` },
          { key: 'asset_condition',      label: 'Condition',      render: r => r.asset?.condition ?? '—' },
          { key: 'created_at',           label: 'Since',          render: r => r.created_at?.slice(0, 10) },
          { key: 'expected_return_date', label: 'Expected Return' },
        ]}
      />
      <div id="dept-approvals" className="card">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="section-title">Pending Transfer Approvals</h2>
          {pendingCount > 0 && (
            <span className="badge badge-yellow">{pendingCount}</span>
          )}
        </div>
        {pendingCount === 0
          ? <p className="text-sm text-textSecondary">No pending approvals.</p>
          : (
            <ul className="space-y-3">
              {data.pendingApprovals.map(r => (
                <li key={r.id} className="flex items-center justify-between border-b border-border pb-3 last:border-0 text-sm">
                  <div>
                    <span className="font-semibold text-textPrimary">{r.asset?.asset_tag} — {r.asset?.name ?? '—'}</span>
                    <span className="text-textSecondary ml-2">→ {r.employee?.name ?? '—'}</span>
                    {r.transfer_reason && (
                      <span className="text-textSecondary ml-2 text-xs">"{r.transfer_reason}"</span>
                    )}
                  </div>
                  <button className="btn btn-primary shrink-0" style={{ height: 32, fontSize: 12, padding: '0 12px' }}
                    disabled={acting === r.id} onClick={() => approveTransfer(r.id)}>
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

function EmployeeDashboard({ data, reload }) {
  const [returning, setReturning] = useState(null);

  async function requestReturn(id) {
    setReturning(id);
    try { await api.patch(`/allocations/${id}/return-request`); reload(); }
    catch (e) { alert(e.message); }
    finally { setReturning(null); }
  }

  return (
    <>
      <KpiGrid kpis={data.kpis || []} />
      <QuickActions actions={[
        { label: 'Book a Resource',           to: '/booking',    variant: 'primary' },
        { label: 'Raise Maintenance Request', to: '/maintenance' },
        { label: 'Request Transfer / Return', to: '/allocation' },
      ]} />
      <div className="card">
        <h2 className="section-title mb-4">My Assets</h2>
        {(data.myAssets || []).length === 0
          ? <p className="text-sm text-textSecondary">No assets currently allocated to you.</p>
          : (
            <ul className="space-y-3">
              {data.myAssets.map(a => (
                <li key={a.id} className="flex items-center justify-between border-b border-border pb-3 last:border-0 text-sm">
                  <div>
                    <span className="font-semibold text-textPrimary">{a.asset?.asset_tag} — {a.asset?.name ?? '—'}</span>
                    {a.asset?.condition && <span className="text-textSecondary ml-2 text-xs">· {a.asset.condition}</span>}
                    {a.expected_return_date && <span className="text-textSecondary ml-2 text-xs">Due {a.expected_return_date}</span>}
                  </div>
                  <button className="btn btn-outline shrink-0" style={{ height: 32, fontSize: 12, padding: '0 12px' }}
                    disabled={returning === a.id} onClick={() => requestReturn(a.id)}>
                    {returning === a.id ? 'Requesting…' : 'Return'}
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </div>
      <div className="card">
        <h2 className="section-title mb-4">My Notifications</h2>
        {(data.myNotifications || []).length === 0
          ? <p className="text-sm text-textSecondary">No notifications.</p>
          : (
            <ul className="space-y-2 text-sm">
              {data.myNotifications.map(n => (
                <li key={n.id}
                  className={`border-b border-border pb-2 last:border-0 flex items-start gap-2 ${!n.is_read ? 'font-semibold text-textPrimary' : 'text-textSecondary'}`}>
                  {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />}
                  <span className="flex-1">{n.message}</span>
                  <span className="text-xs text-textSecondary font-normal shrink-0">
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </div>
    </>
  );
}

export default function Dashboard() {
  const { employee } = useAuth();
  const navigate = useNavigate();
  const role = employee?.role;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    if (role === 'Admin') return;
    setError(null);
    api.get('/dashboard/summary').then(setData).catch(e => setError(e.message));
  }, [role]);

  useEffect(() => { load(); }, [load]);

  if (role === 'Admin') return <AdminDashboard employee={employee} />;
  if (!data && !error) return (
    <div className="space-y-6 animate-fadeUp">
      <div className="skeleton h-8 w-48 rounded-xl" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1,2,3,4].map(i => <div key={i} className="skeleton h-28 rounded-[18px]" />)}
      </div>
    </div>
  );
  if (error) return (
    <div className="card border-red-200 bg-red-50 text-danger text-sm">{error}</div>
  );

  const props = { data, navigate, reload: load };

  return (
    <div className="space-y-6 animate-fadeUp">
      <DashboardHeader name={employee?.name} role={role} />
      {role === 'Asset Manager'   && <AssetManagerDashboard {...props} />}
      {role === 'Department Head' && <DeptHeadDashboard     {...props} />}
      {role === 'Employee'        && <EmployeeDashboard     {...props} />}
    </div>
  );
}
