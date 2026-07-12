import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV = [
  { to: '/', label: 'Dashboard' },
  { to: '/organization', label: 'Organization Setup', roles: ['Admin'] },
  { to: '/assets', label: 'Assets' },
  { to: '/allocation', label: 'Allocation & Transfer' },
  { to: '/booking', label: 'Resource Booking' },
  { to: '/maintenance', label: 'Maintenance' },
  { to: '/audit', label: 'Audit', roles: ['Admin', 'Asset Manager', 'Department Head'] },
  { to: '/reports', label: 'Reports', roles: ['Admin', 'Asset Manager'] },
  { to: '/notifications', label: 'Notifications' }
];

export default function Layout({ children }) {
  const { employee, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex">
      <aside className="w-60 shrink-0 border-r border-border bg-panel flex flex-col">
        <div className="px-4 py-4 font-semibold text-lg tracking-tight text-accent">AssetFlow</div>
        <nav className="flex-1 px-2 space-y-1">
          {NAV.filter((n) => !n.roles || n.roles.includes(employee?.role)).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-lg text-sm ${isActive ? 'bg-accentSoft text-accent font-medium' : 'text-slate-600 hover:bg-slate-100'}`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-border">
          <div className="text-sm text-slate-800 font-medium">{employee?.name}</div>
          <div className="text-xs text-slate-500">{employee?.role}</div>
          <button
            className="btn-outline mt-2 w-full"
            onClick={async () => { await logout(); navigate('/login'); }}
          >
            Log out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-6 overflow-y-auto">{children}</main>
    </div>
  );
}
