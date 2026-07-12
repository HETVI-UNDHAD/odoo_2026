import { useState } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts';

// ── Static sample data ────────────────────────────────────────────────────────
const ASSET_STATUS = [
  { name: 'Allocated',    value: 42, color: '#16a34a' },
  { name: 'Available',    value: 28, color: '#3b82f6' },
  { name: 'Maintenance',  value: 9,  color: '#f59e0b' },
  { name: 'Retired',      value: 5,  color: '#94a3b8' },
];

const MAINTENANCE_TREND = [
  { month: 'Feb', raised: 4,  resolved: 3  },
  { month: 'Mar', raised: 7,  resolved: 5  },
  { month: 'Apr', raised: 5,  resolved: 6  },
  { month: 'May', raised: 9,  resolved: 7  },
  { month: 'Jun', raised: 6,  resolved: 8  },
  { month: 'Jul', raised: 11, resolved: 9  },
];

const UPCOMING_RETURNS = [
  { date: 14, asset: 'AF-0031 — LG Monitor',       employee: 'Riya Sharma',    dept: 'Engineering' },
  { date: 15, asset: 'AF-0015 — HP LaserJet',       employee: 'Tom Nguyen',     dept: 'Operations'  },
  { date: 18, asset: 'AF-0042 — MacBook Pro 14"',   employee: 'Sara Ali',       dept: 'Design'      },
  { date: 21, asset: 'AF-0007 — Dell Latitude',     employee: 'James Okafor',   dept: 'Engineering' },
  { date: 23, asset: 'AF-0055 — Cisco IP Phone',    employee: 'Priya Mehta',    dept: 'HR'          },
];

const TIMELINE = [
  { id: 1, icon: '🟢', actor: 'Sarah Mitchell', action: 'allocated AF-0042 to Sara Ali',           time: '2 min ago',  color: 'bg-green-100 text-green-700'  },
  { id: 2, icon: '🔧', actor: 'Tom Nguyen',     action: 'raised maintenance request for AF-0023',  time: '18 min ago', color: 'bg-amber-100 text-amber-700'  },
  { id: 3, icon: '🔄', actor: 'James Okafor',   action: 'requested transfer of AF-0011',           time: '1 hr ago',   color: 'bg-blue-100 text-blue-700'    },
  { id: 4, icon: '✅', actor: 'Admin',           action: 'closed Q2 Audit — Engineering Dept',     time: '3 hr ago',   color: 'bg-purple-100 text-purple-700' },
  { id: 5, icon: '📦', actor: 'Riya Sharma',    action: 'returned AF-0019 — Logitech Headset',    time: '5 hr ago',   color: 'bg-green-50 text-green-700'   },
  { id: 6, icon: '➕', actor: 'Admin',           action: 'registered 3 new assets (AF-0058–060)',  time: 'Yesterday',  color: 'bg-green-100 text-green-700'  },
];

const OVERDUE = [
  { id: 1, tag: 'AF-0003', name: 'ThinkPad X1 Carbon',  employee: 'Ali Hassan',    dept: 'Finance',     due: 'Jul 1, 2025',  days: 13 },
  { id: 2, tag: 'AF-0017', name: 'Canon EOS R50',        employee: 'Meera Patel',   dept: 'Marketing',   due: 'Jul 5, 2025',  days: 9  },
  { id: 3, tag: 'AF-0029', name: 'iPad Pro 12.9"',       employee: 'Chris Yuen',    dept: 'Sales',       due: 'Jul 8, 2025',  days: 6  },
];

const KPI = [
  { label: 'Total Assets',      value: 84,  sub: '+3 this month',  icon: '📦', accent: '#16A34A', soft: '#F0FDF4', border: '#BBF7D0' },
  { label: 'Active Allocations',value: 42,  sub: '50% utilisation', icon: '🔗', accent: '#2563EB', soft: '#EFF6FF', border: '#BFDBFE' },
  { label: 'Open Maintenance',  value: 9,   sub: '2 critical',      icon: '🔧', accent: '#D97706', soft: '#FFFBEB', border: '#FDE68A' },
  { label: 'Pending Requests',  value: 7,   sub: 'Awaiting review', icon: '📋', accent: '#7C3AED', soft: '#FAF5FF', border: '#DDD6FE' },
  { label: 'Upcoming Returns',  value: 5,   sub: 'Next 10 days',    icon: '📅', accent: '#0891B2', soft: '#ECFEFF', border: '#A5F3FC' },
  { label: 'Overdue Returns',   value: 3,   sub: 'Action needed',   icon: '⚠️', accent: '#DC2626', soft: '#FEF2F2', border: '#FECACA' },
];

// ── Calendar widget ───────────────────────────────────────────────────────────
function CalendarWidget() {
  const today = 14; // static "today"
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const returnDates = new Set(UPCOMING_RETURNS.map((r) => r.date));
  const [hovered, setHovered] = useState(null);

  return (
    <div className="space-y-3">
      <div className="text-xs font-semibold text-textSecondary uppercase tracking-widest">July 2025</div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-textSecondary font-medium">
        {['S','M','T','W','T','F','S'].map((d, i) => <div key={i}>{d}</div>)}
      </div>
      {/* offset: July 1 = Tuesday = index 2 */}
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {[0,1].map((i) => <div key={`e${i}`} />)}
        {days.map((d) => {
          const isToday   = d === today;
          const isReturn  = returnDates.has(d);
          const ret       = UPCOMING_RETURNS.find((r) => r.date === d);
          return (
            <div
              key={d}
              className="relative"
              onMouseEnter={() => isReturn && setHovered(d)}
              onMouseLeave={() => setHovered(null)}
            >
              <div className={`
                w-7 h-7 mx-auto flex items-center justify-center rounded-full text-xs font-medium cursor-default transition-all
                ${isToday  ? 'bg-accent text-white shadow-md'                          : ''}
                ${isReturn && !isToday ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300' : ''}
                ${!isToday && !isReturn ? 'text-textPrimary hover:bg-green-50'           : ''}
              `}>
                {d}
              </div>
              {isReturn && hovered === d && ret && (
                <div className="absolute z-20 bottom-8 left-1/2 -translate-x-1/2 w-44 bg-white border border-border text-textPrimary text-xs rounded-lg p-2 shadow-xl pointer-events-none">
                  <div className="font-semibold">{ret.asset}</div>
                  <div className="text-textSecondary">{ret.employee} · {ret.dept}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3 text-xs text-textSecondary pt-1">
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-accent inline-block" /> Today</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-blue-100 ring-1 ring-blue-300 inline-block" /> Return due</span>
      </div>
    </div>
  );
}

// ── Donut chart ───────────────────────────────────────────────────────────────
function DonutChart() {
  const total = ASSET_STATUS.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full" style={{ height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={ASSET_STATUS}
              cx="50%" cy="50%"
              innerRadius={58} outerRadius={82}
              paddingAngle={3}
              dataKey="value"
            >
              {ASSET_STATUS.map((entry) => (
                <Cell key={entry.name} fill={entry.color} stroke="none" />
              ))}
            </Pie>
            <Tooltip
              formatter={(v, n) => [`${v} assets`, n]}
              contentStyle={{ borderRadius: 8, border: '1px solid #E5E7EB', background: '#fff', boxShadow: '0 4px 12px rgba(22,163,74,0.08)', fontSize: 12 }}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* centre label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold text-textPrimary">{total}</span>
          <span className="text-xs text-textSecondary">Total</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 w-full mt-2">
        {ASSET_STATUS.map((s) => (
          <div key={s.name} className="flex items-center gap-2 text-xs text-textSecondary">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
            <span>{s.name}</span>
            <span className="ml-auto font-semibold text-textPrimary">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Line chart ────────────────────────────────────────────────────────────────
function MaintenanceLineChart() {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={MAINTENANCE_TREND} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={{ borderRadius: 8, border: '1px solid #E5E7EB', background: '#fff', boxShadow: '0 4px 12px rgba(22,163,74,0.08)', fontSize: 12 }}
        />
        <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
        <Line type="monotone" dataKey="raised"   stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4, fill: '#f59e0b' }}   name="Raised"   />
        <Line type="monotone" dataKey="resolved" stroke="#16a34a" strokeWidth={2.5} dot={{ r: 4, fill: '#16a34a' }}   name="Resolved" />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AdminDashboard({ employee }) {
  const now = new Date();
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6">

      {/* ── Top greeting bar ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">{greeting}, {employee?.name} 👋</h1>
          <p className="text-sm text-textSecondary mt-0.5">Here's what's happening across AssetFlow today.</p>
        </div>
        <div className="text-right hidden md:block">
          <div className="text-sm font-semibold text-textPrimary">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <div className="text-xs text-textSecondary mt-0.5">Admin Dashboard</div>
        </div>
      </div>

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {KPI.map((k) => (
          <div key={k.label} className="rounded-xl p-4 bg-white shadow-sm border" style={{ borderColor: k.border }}>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base mb-2" style={{ background: k.soft }}>{k.icon}</div>
            <div className="text-2xl font-bold leading-none" style={{ color: k.accent }}>{k.value}</div>
            <div className="text-xs font-semibold mt-1 text-textPrimary">{k.label}</div>
            <div className="text-xs text-textSecondary mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* ── Overdue notification cards ── */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-sm font-semibold text-red-600">⚠ Overdue Returns</span>
          <span className="text-xs bg-red-100 text-red-600 font-medium px-2 py-0.5 rounded-full border border-red-200">{OVERDUE.length} items</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {OVERDUE.map((o) => (
            <div key={o.id} className="bg-white border border-red-200 rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-semibold text-textPrimary">{o.tag}</div>
                  <div className="text-xs text-textSecondary">{o.name}</div>
                </div>
                <span className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                  {o.days}d overdue
                </span>
              </div>
              <div className="text-xs text-textSecondary">
                <span className="font-medium text-textPrimary">{o.employee}</span> · {o.dept}
              </div>
              <div className="text-xs text-textSecondary">Due {o.due}</div>
              <div className="w-full bg-red-100 rounded-full h-1">
                <div className="bg-red-500 h-1 rounded-full" style={{ width: `${Math.min((o.days / 14) * 100, 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Charts row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-border rounded-xl p-5 shadow-sm">
          <div className="text-sm font-semibold text-textPrimary mb-4">Asset Status Distribution</div>
          <DonutChart />
        </div>
        <div className="bg-white border border-border rounded-xl p-5 shadow-sm">
          <div className="text-sm font-semibold text-textPrimary mb-4">Maintenance Trends — Last 6 Months</div>
          <MaintenanceLineChart />
        </div>
      </div>

      {/* ── Timeline + Calendar row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Activity timeline */}
        <div className="lg:col-span-2 bg-white border border-border rounded-xl p-5 shadow-sm">
          <div className="text-sm font-semibold text-textPrimary mb-4">Recent Activity</div>
          <ol className="relative border-l-2 border-border space-y-5 ml-2">
            {TIMELINE.map((t) => (
              <li key={t.id} className="ml-5">
                <span className={`absolute -left-3.5 flex items-center justify-center w-7 h-7 rounded-full text-sm ${t.color}`}>
                  {t.icon}
                </span>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-textSecondary">
                    <span className="font-semibold text-textPrimary">{t.actor}</span>
                    {' '}{t.action}
                  </p>
                  <span className="text-xs text-textSecondary shrink-0 mt-0.5">{t.time}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Calendar */}
        <div className="bg-white border border-border rounded-xl p-5 shadow-sm">
          <div className="text-sm font-semibold text-textPrimary mb-4">Upcoming Returns</div>
          <CalendarWidget />
          <div className="mt-4 space-y-2">
            {UPCOMING_RETURNS.slice(0, 3).map((r) => (
              <div key={r.date} className="flex items-center gap-2 text-xs">
                <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0">
                  {r.date}
                </span>
                <div className="min-w-0">
                  <div className="font-medium text-textPrimary truncate">{r.asset}</div>
                  <div className="text-textSecondary">{r.employee}</div>
                </div>
              </div>
            ))}
            {UPCOMING_RETURNS.length > 3 && (
              <div className="text-xs text-accent font-medium pt-1">+{UPCOMING_RETURNS.length - 3} more this month</div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
