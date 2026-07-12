import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Notifications() {
  const [tab, setTab] = useState('all');
  const [notifications, setNotifications] = useState([]);
  const [log, setLog] = useState([]);

  useEffect(() => {
    api.get('/notifications').then((d) => setNotifications(d.notifications));
    api.get('/notifications/activity-log').then((d) => setLog(d.activity_log));
  }, []);

  async function markRead(id) {
    await api.patch(`/notifications/${id}/read`);
    api.get('/notifications').then((d) => setNotifications(d.notifications));
  }

  const filtered = notifications.filter((n) => {
    if (tab === 'all') return true;
    if (tab === 'alerts') return n.type.toLowerCase().includes('overdue') || n.type.toLowerCase().includes('discrepancy');
    if (tab === 'approvals') return n.type.toLowerCase().includes('approv') || n.type.toLowerCase().includes('reject');
    if (tab === 'bookings') return n.type.toLowerCase().includes('booking');
    return true;
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Activity Logs &amp; Notifications</h1>

      <div className="flex gap-2">
        {['all', 'alerts', 'approvals', 'bookings'].map((t) => (
          <button key={t} className={`btn-outline capitalize ${tab === t ? 'border-accent text-accent' : ''}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      <div className="card">
        <h3 className="font-medium mb-2">Notifications</h3>
        <ul className="space-y-2 text-sm">
          {filtered.map((n) => (
            <li key={n.id} className="flex justify-between items-center border-b border-border/60 pb-1">
              <div>
                <span className={n.is_read ? 'text-slate-500' : 'text-slate-800 font-medium'}>{n.message}</span>
                <span className="text-xs text-slate-400 block">{n.type} · {new Date(n.created_at).toLocaleString()}</span>
              </div>
              {!n.is_read && <button className="text-xs text-accent" onClick={() => markRead(n.id)}>Mark read</button>}
            </li>
          ))}
          {filtered.length === 0 && <li className="text-slate-500">Nothing here.</li>}
        </ul>
      </div>

      <div className="card">
        <h3 className="font-medium mb-2">Full Activity Log</h3>
        <ul className="space-y-1 text-sm text-slate-600">
          {log.map((a) => (
            <li key={a.id} className="flex justify-between border-b border-border/60 py-1">
              <span>{a.actor?.name || 'System'} — {a.action}</span>
              <span>{new Date(a.created_at).toLocaleString()}</span>
            </li>
          ))}
          {log.length === 0 && <li className="text-slate-500">No activity yet.</li>}
        </ul>
      </div>
    </div>
  );
}
