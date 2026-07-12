import { useEffect, useState } from 'react';
import { api } from '../api/client';

const TABS = ['all', 'alerts', 'approvals', 'bookings'];

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function Notifications() {
  const [tab,           setTab]           = useState('all');
  const [notifications, setNotifications] = useState([]);
  const [log,           setLog]           = useState([]);

  useEffect(() => {
    api.get('/notifications').then(d => setNotifications(d.notifications || []));
    api.get('/notifications/activity-log').then(d => setLog(d.activity_log || []));
  }, []);

  async function markRead(id) {
    await api.patch(`/notifications/${id}/read`);
    api.get('/notifications').then(d => setNotifications(d.notifications || []));
  }

  const filtered = notifications.filter(n => {
    if (tab === 'all')       return true;
    if (tab === 'alerts')    return n.type.toLowerCase().includes('overdue') || n.type.toLowerCase().includes('discrepancy');
    if (tab === 'approvals') return n.type.toLowerCase().includes('approv') || n.type.toLowerCase().includes('reject');
    if (tab === 'bookings')  return n.type.toLowerCase().includes('booking');
    return true;
  });

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="space-y-6 animate-fadeUp">
      <div>
        <h1 className="text-2xl font-bold text-textPrimary">Notifications</h1>
        <p className="text-sm text-textSecondary mt-0.5">
          Activity logs and system notifications
          {unreadCount > 0 && <span className="ml-2 badge-red">{unreadCount} unread</span>}
        </p>
      </div>

      {/* Tab pills */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`btn capitalize ${tab === t
              ? 'bg-primary text-white'
              : 'bg-white border border-border text-textSecondary hover:bg-gray-50'}`}
            style={{ height: 36, fontSize: 13 }}>
            {t}
          </button>
        ))}
      </div>

      {/* Notifications */}
      <div className="card">
        <h3 className="section-title mb-4">Notifications</h3>
        <ul className="space-y-1">
          {filtered.length === 0 && (
            <li className="text-sm text-textSecondary text-center py-8">Nothing here.</li>
          )}
          {filtered.map(n => (
            <li key={n.id}
              className={`flex justify-between items-start py-3 border-b border-border last:border-0 ${!n.is_read ? 'bg-green-50/40 -mx-6 px-6 rounded-none' : ''}`}>
              <div className="flex items-start gap-3">
                <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${n.is_read ? 'bg-gray-300' : 'bg-primary'}`} />
                <div>
                  <p className={`text-sm ${n.is_read ? 'text-textSecondary' : 'text-textPrimary font-medium'}`}>
                    {n.message}
                  </p>
                  <p className="text-xs text-textSecondary mt-0.5">{n.type} · {timeAgo(n.created_at)}</p>
                </div>
              </div>
              {!n.is_read && (
                <button className="text-xs text-primary font-semibold hover:underline shrink-0 ml-4"
                  onClick={() => markRead(n.id)}>
                  Mark read
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Activity log */}
      <div className="card">
        <h3 className="section-title mb-4">Full Activity Log</h3>
        <ul className="space-y-1">
          {log.length === 0 && <li className="text-sm text-textSecondary text-center py-8">No activity yet.</li>}
          {log.map(a => (
            <li key={a.id} className="flex justify-between items-center py-2.5 border-b border-border last:border-0">
              <span className="text-sm text-textPrimary">
                <span className="font-medium">{a.actor?.name || 'System'}</span>
                <span className="text-textSecondary"> — {a.action}</span>
              </span>
              <span className="text-xs text-textSecondary whitespace-nowrap ml-4">{timeAgo(a.created_at)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
