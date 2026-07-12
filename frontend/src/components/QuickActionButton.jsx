import { useNavigate } from 'react-router-dom';

export default function QuickActionButton({ label, to, variant = 'secondary', icon, badge, onClick }) {
  const navigate = useNavigate();
  function handle() {
    if (onClick) { onClick(); return; }
    if (to && to !== '#') navigate(to);
  }
  return (
    <button className={`btn ${variant === 'primary' ? 'btn-primary' : 'btn-secondary'} relative`} onClick={handle}>
      {icon && <span className="shrink-0">{icon}</span>}
      {label}
      {badge > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 bg-[#EF4444] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </button>
  );
}
