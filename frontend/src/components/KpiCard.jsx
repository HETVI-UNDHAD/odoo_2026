import { useNavigate } from 'react-router-dom';

const ICON_MAP = {
  assets_available: {
    bg: 'bg-emerald-50', color: 'text-emerald-600', ring: 'ring-emerald-200',
    accent: '#16A34A', label2: 'Ready to allocate',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>,
  },
  assets_allocated: {
    bg: 'bg-blue-50', color: 'text-blue-600', ring: 'ring-blue-200',
    accent: '#2563EB', label2: 'Currently in use',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>,
  },
  maintenance_today: {
    bg: 'bg-amber-50', color: 'text-amber-600', ring: 'ring-amber-200',
    accent: '#D97706', label2: 'Needs attention',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>,
  },
  active_bookings: {
    bg: 'bg-violet-50', color: 'text-violet-600', ring: 'ring-violet-200',
    accent: '#7C3AED', label2: 'Active reservations',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  },
  pending_transfers: {
    bg: 'bg-orange-50', color: 'text-orange-600', ring: 'ring-orange-200',
    accent: '#EA580C', label2: 'Awaiting approval',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>,
  },
  upcoming_returns: {
    bg: 'bg-teal-50', color: 'text-teal-600', ring: 'ring-teal-200',
    accent: '#0D9488', label2: 'Due this week',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  },
  overdue_returns: {
    bg: 'bg-red-50', color: 'text-red-600', ring: 'ring-red-200',
    accent: '#EF4444', label2: 'Overdue now',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  },
};

const COLOR_FALLBACK = {
  green:  { bg:'bg-emerald-50', color:'text-emerald-600', ring:'ring-emerald-200', accent:'#16A34A', label2:'—' },
  blue:   { bg:'bg-blue-50',    color:'text-blue-600',    ring:'ring-blue-200',    accent:'#2563EB', label2:'—' },
  yellow: { bg:'bg-amber-50',   color:'text-amber-600',   ring:'ring-amber-200',   accent:'#D97706', label2:'—' },
  purple: { bg:'bg-violet-50',  color:'text-violet-600',  ring:'ring-violet-200',  accent:'#7C3AED', label2:'—' },
  orange: { bg:'bg-orange-50',  color:'text-orange-600',  ring:'ring-orange-200',  accent:'#EA580C', label2:'—' },
  teal:   { bg:'bg-teal-50',    color:'text-teal-600',    ring:'ring-teal-200',    accent:'#0D9488', label2:'—' },
  red:    { bg:'bg-red-50',     color:'text-red-600',     ring:'ring-red-200',     accent:'#EF4444', label2:'—' },
};

export default function KpiCard({ label, value, color = 'green', link, kpiKey }) {
  const navigate = useNavigate();
  const cfg = ICON_MAP[kpiKey] || COLOR_FALLBACK[color] || COLOR_FALLBACK.green;

  return (
    <div
      className={`kpi-card group ${link ? 'cursor-pointer' : ''}`}
      onClick={link ? () => navigate(link) : undefined}
      role={link ? 'button' : undefined}
      tabIndex={link ? 0 : undefined}
    >
      {/* Top accent bar */}
      <div className="kpi-accent-bar" style={{ background: cfg.accent }} />

      <div className="p-5 pt-6">
        {/* Icon + badge row */}
        <div className="flex items-start justify-between mb-4">
          <div className={`w-11 h-11 rounded-[12px] ${cfg.bg} ring-1 ${cfg.ring} flex items-center justify-center ${cfg.color} shrink-0 group-hover:scale-110 transition-transform duration-200`}>
            {cfg.svg}
          </div>
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${cfg.bg} ${cfg.color} ring-1 ${cfg.ring} uppercase tracking-wide`}>
            Live
          </span>
        </div>

        {/* Value */}
        <div className="text-[36px] font-extrabold text-[#111827] leading-none mb-1 tracking-tight">
          {value ?? '—'}
        </div>

        {/* Label */}
        <div className="text-[13px] font-semibold text-[#374151] mb-0.5">{label}</div>

        {/* Sub-label */}
        <div className="text-[11px] text-[#9CA3AF]">{cfg.label2}</div>

        {/* Mini progress bar */}
        <div className="mt-4 h-1 bg-[#F3F4F6] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-1000"
            style={{ width: `${Math.min((value || 0) * 8, 100)}%`, background: cfg.accent }}
          />
        </div>
      </div>
    </div>
  );
}
