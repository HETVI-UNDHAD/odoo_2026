import { useNavigate } from 'react-router-dom';

export default function QuickActionButton({ label, to, onClick, badge, variant = 'outline' }) {
  const navigate = useNavigate();
  const cls = variant === 'primary' ? 'btn-primary' : 'btn-outline';
  return (
    <button
      className={`${cls} relative`}
      onClick={onClick ?? (() => navigate(to))}
    >
      {label}
      {badge > 0 && (
        <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </button>
  );
}
