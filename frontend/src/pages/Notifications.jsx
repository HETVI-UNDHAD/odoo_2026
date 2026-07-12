import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Notifications() {
  const { employee } = useAuth();
  const role = employee?.role;
  const canSeeActivityLog = ['Admin', 'Asset Manager'].includes(role);

  const [tab, setTab] = useState('all');
  const [notifications, setNotifications] = useState([]);
  const [log, setLog] = useState([]);

  useEffect(() => {
    api.get('/notifications').then(d => setNotifications(d.notifications || [])).catch(() => {});
    if (canSeeActivityLog) {
      api.get('/notifications/activity-log').then(d => setLog(d.activity_log || [])).catch(() => {});
    }
  }, []);

  async function markRead(id) {
    await api.patch(`/notifications/${id}/read`);
    api.get('/notifications').then(d => setNotifications(d.notifications || []));
  }

  async function markAllRead() {
    await Promise.all(
      notifications.filter(n => !n.is_read).map(n => api.patch(`/notifications/${n.id}/read`))
    );
    api.get('/notifications').then(d => setNotifications(d.notifications || []));
  }

  const filtered = notifications.filter(n => {
    if (tab === 'all') return true;
    if (tab === 'alerts')    return n.type.toLowerCase().includes('overdue') || n.type.toLowerCase().includes('discrepancy');
    if (tab === 'approvals') return n.type.toLowerCase().includes('approv') || n.type.toLowerCase().includes('reject');
    if (tab === 'bookings')  return n.type.toLowerCase().includes('booking');
    return true;
  });

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="space-y-6 animate-fadeUp bg-white min-h-screen p-6 rounded-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Notifications</h1>
          <p className="text-sm text-textSecondary mt-0.5">Stay updated on asset activity and approvals</p>
        </div>
        {unreadCount > 0 && (
          <button className="btn btn-secondary" onClick={markAllRead}>
            Mark all read ({unreadCount})
          </button>
        )}
      </div>

      <div className="flex gap-2 flex-wrap">
        {['all', 'alerts', 'approvals', 'bookings'].map(t => (
          <button
            key={t}
            className={`btn ${tab === t ? 'btn-primary' : 'btn-secondary'} capitalize`}
            style={{ height: 36, fontSize: 13, padding: '0 16px' }}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="card bg-white">
        <h3 className="section-title mb-4">My Notifications</h3>
        <ul className="space-y-3 text-sm">
          {filtered.length === 0 && (
            <li className="text-textSecondary py-4 text-center">Nothing here.</li>
          )}
          {filtered.map(n => (
            <li key={n.id} className={`flex justify-between items-start border-b border-border pb-3 last:border-0 rounded-lg px-2 py-2 transition-colors ${
              !n.is_read ? 'bg-green-50' : 'bg-white'
            }`}>
              <div className="flex items-start gap-2">
                {!n.is_read && <span className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />}
                <div>
                  <span className={n.is_read ? 'text-textSecondary' : 'text-primary font-semibold'}>{n.message}</span>
                  <span className="text-xs text-textSecondary block mt-0.5">{n.type} · {new Date(n.created_at).toLocaleString()}</span>
                </div>
              </div>
              {!n.is_read && (
                <button className="text-xs text-primary font-semibold hover:underline shrink-0 ml-3" onClick={() => markRead(n.id)}>
                  Mark read
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {canSeeActivityLog && (
        <div className="card bg-white">
          <h3 className="section-title mb-4">Full Activity Log</h3>
          <ul className="space-y-2 text-sm">
            {log.length === 0 && <li className="text-textSecondary">No activity yet.</li>}
            {log.map(a => (
              <li key={a.id} className="flex justify-between items-center border-b border-border py-2.5 last:border-0 hover:bg-green-50 rounded-lg px-2 transition-colors">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                  <span className="text-textSecondary">
                    <span className="font-semibold text-primary">{a.actor?.name || 'System'}</span>
                    {' — '}{a.action}
                  </span>
                </div>
                <span className="text-textSecondary text-xs shrink-0 ml-3">{new Date(a.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
