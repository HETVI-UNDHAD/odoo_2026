import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import KpiCard from '../components/KpiCard';

export default function Dashboard() {
  const { employee } = useAuth();
  const [summary, setSummary] = useState(null);
  const [activity, setActivity] = useState([]);
  const navigate = useNavigate();

  const canRegister = ['Admin', 'Asset Manager'].includes(employee?.role);
  const isEmployee = employee?.role === 'Employee';

  useEffect(() => {
    api.get('/dashboard/summary').then(setSummary).catch(() => {});
    api.get('/dashboard/recent-activity').then((d) => setActivity(d.recent_activity || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Dashboard</h1>

      {summary?.overdue_returns > 0 && (
        <div className="card border-red-200 bg-red-50 text-red-600 text-sm">
          {summary.overdue_returns} asset(s) overdue for return — flagged for follow-up
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard label="Assets Available" value={summary?.assets_available ?? '—'} tone="accent" />
        <KpiCard label="Assets Allocated" value={summary?.assets_allocated ?? '—'} />
        <KpiCard label="Maintenance Today" value={summary?.maintenance_today ?? '—'} />
        <KpiCard label="Active Bookings" value={summary?.active_bookings ?? '—'} />
        <KpiCard label="Pending Transfers" value={summary?.pending_transfers ?? '—'} />
        <KpiCard label="Upcoming Returns" value={summary?.upcoming_returns ?? '—'} />
      </div>

      <div className="flex gap-3 flex-wrap">
        {canRegister && (
          <button className="btn-primary" onClick={() => navigate('/assets')}>+ Register Asset</button>
        )}
        {isEmployee && (
          <button className="btn-outline" onClick={() => navigate('/assets')}>My Assets</button>
        )}
        <button className="btn-outline" onClick={() => navigate('/booking')}>Book Resource</button>
        <button className="btn-outline" onClick={() => navigate('/maintenance')}>Raise Maintenance Request</button>
      </div>

      <div className="card">
        <h2 className="font-medium mb-3">Recent Activity</h2>
        <ul className="space-y-2 text-sm text-slate-600">
          {activity.length === 0 && <li className="text-slate-500">No recent activity yet.</li>}
          {activity.map((a) => (
            <li key={a.id} className="flex justify-between border-b border-border/60 pb-1">
              <span>{a.action}{a.actor ? ` — ${a.actor.name}` : ''}</span>
              <span className="text-slate-400">{new Date(a.created_at).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
