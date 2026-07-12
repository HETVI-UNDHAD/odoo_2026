import { useNavigate } from 'react-router-dom';

const TONE = {
  default: 'text-slate-800',
  accent:  'text-accent',
  warning: 'text-amber-500',
  danger:  'text-red-500',
};

export default function KpiCard({ label, value, subtext, tone = 'default', icon, link }) {
  const navigate = useNavigate();
  return (
    <div
      className={`card flex flex-col gap-1 ${link ? 'cursor-pointer hover:shadow-md transition-shadow' : ''}`}
      onClick={link ? () => navigate(link) : undefined}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500">{label}</span>
        {icon && <span className="text-lg">{icon}</span>}
      </div>
      <div className={`text-2xl font-semibold ${TONE[tone] || TONE.default}`}>{value ?? '—'}</div>
      {subtext && <div className="text-xs text-slate-400">{subtext}</div>}
    </div>
  );
}
