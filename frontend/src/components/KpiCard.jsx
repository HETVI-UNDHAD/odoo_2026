import { useNavigate } from 'react-router-dom';

const TONE = {
  default: { num: '#111827', icon: '#6B7280', bg: '#F9FAFB' },
  accent:  { num: '#16A34A', icon: '#16A34A', bg: '#F0FDF4' },
  warning: { num: '#B45309', icon: '#F59E0B', bg: '#FFFBEB' },
  danger:  { num: '#DC2626', icon: '#EF4444', bg: '#FEF2F2' },
  blue:    { num: '#1D4ED8', icon: '#3B82F6', bg: '#EFF6FF' },
  purple:  { num: '#7C3AED', icon: '#8B5CF6', bg: '#FAF5FF' },
};

export default function KpiCard({ label, value, subtext, tone = 'default', icon, link }) {
  const navigate = useNavigate();
  const t = TONE[tone] || TONE.default;

  return (
    <div
      className={`kpi-card p-5 ${link ? 'cursor-pointer' : ''}`}
      onClick={link ? () => navigate(link) : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-textSecondary uppercase tracking-wider mb-2">{label}</p>
          <p className="text-3xl font-bold tracking-tight" style={{ color: t.num }}>{value ?? '—'}</p>
          {subtext && (
            <p className="text-xs text-textSecondary mt-1.5 font-medium">{subtext}</p>
          )}
        </div>
        {icon && (
          <div className="w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 text-xl"
            style={{ background: t.bg, color: t.icon }}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
