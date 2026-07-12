export default function KpiCard({ label, value, tone = 'default' }) {
  const toneClass = {
    default: 'text-slate-800',
    danger: 'text-red-500',
    accent: 'text-accent'
  }[tone];

  return (
    <div className="card">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-semibold mt-1 ${toneClass}`}>{value}</div>
    </div>
  );
}
