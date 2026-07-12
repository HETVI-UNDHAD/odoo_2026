import { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/* ── Icons ─────────────────────────────────────────── */
const IC = {
  dashboard: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>,
  org:       <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,
  assets:    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>,
  alloc:     <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>,
  booking:   <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  maint:     <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>,
  audit:     <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>,
  reports:   <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>,
  notif:     <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>,
  logout:    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  sun:       <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>,
  moon:      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>,
  search:    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6"/><path d="M21 21l-4.35-4.35"/></svg>,
  menu:      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="18" y2="18"/></svg>,
  chevron:   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>,
  settings:  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>,
};

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/',             label: 'Dashboard',    icon: IC.dashboard, end: true },
    ],
  },
  {
    label: 'Management',
    items: [
      { to: '/organization', label: 'Organization',  icon: IC.org,      allowedRoles: ['Admin'] },
      { to: '/assets',       label: 'Assets',        icon: IC.assets },
      { to: '/allocation',   label: 'Allocation',    icon: IC.alloc,    allowedRoles: ['Admin','Asset Manager','Department Head'] },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/booking',      label: 'Bookings',      icon: IC.booking },
      { to: '/maintenance',  label: 'Maintenance',   icon: IC.maint },
      { to: '/audit',        label: 'Audit',         icon: IC.audit,    allowedRoles: ['Admin','Asset Manager'] },
    ],
  },
  {
    label: 'Insights',
    items: [
      { to: '/reports',      label: 'Reports',       icon: IC.reports,  allowedRoles: ['Admin','Asset Manager'] },
      { to: '/notifications',label: 'Notifications', icon: IC.notif },
    ],
  },
];

const ROLE_PILL = {
  Admin:            'bg-purple-100 text-purple-700',
  'Asset Manager':  'bg-blue-100   text-blue-700',
  'Department Head':'bg-teal-100   text-teal-700',
  Employee:         'bg-gray-100   text-gray-600',
};

const ROLE_DOT = {
  Admin:            'bg-purple-500',
  'Asset Manager':  'bg-blue-500',
  'Department Head':'bg-teal-500',
  Employee:         'bg-gray-400',
};

function initials(name = '') {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || 'U';
}

export default function Layout({ children }) {
  const { employee, logout } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const role      = employee?.role;

  const [open,   setOpen]   = useState(true);
  const [dark,   setDark]   = useState(() => localStorage.getItem('theme') === 'dark');
  const [search, setSearch] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  const allItems  = NAV_GROUPS.flatMap(g => g.items);
  const pageLabel = allItems.find(n => n.end ? location.pathname === n.to : location.pathname.startsWith(n.to))?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0F172A]">

      {/* ── Sidebar ─────────────────────────────────── */}
      <aside className={`
        ${open ? 'w-[270px]' : 'w-[72px]'}
        shrink-0 fixed top-0 left-0 h-full z-30
        bg-white dark:bg-[#1E293B]
        border-r border-[#E5E7EB] dark:border-[#334155]
        flex flex-col
        transition-all duration-300 ease-in-out
        shadow-[1px_0_20px_rgba(0,0,0,0.04)]
      `}>

        {/* Logo */}
        <div className="flex items-center gap-3 px-4 h-[68px] border-b border-[#E5E7EB] dark:border-[#334155] shrink-0">
          <div className="w-9 h-9 rounded-[10px] bg-gradient-to-br from-[#16A34A] to-[#15803D] flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(22,163,74,0.35)]">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
            </svg>
          </div>
          {open && (
            <div className="animate-fadeIn overflow-hidden flex-1 min-w-0">
              <div className="font-extrabold text-[15px] text-[#111827] dark:text-white leading-tight tracking-tight">AssetFlow</div>
              <div className="text-[10px] text-[#9CA3AF] font-semibold tracking-widest uppercase">Enterprise ERP</div>
            </div>
          )}
          <button
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F3F4F6] dark:hover:bg-[#334155] transition-all shrink-0"
            onClick={() => setOpen(o => !o)}
            aria-label="Toggle sidebar"
          >
            {IC.menu}
          </button>
        </div>

        {/* Nav groups */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-5">
          {NAV_GROUPS.map(group => {
            const visible = group.items.filter(n => !n.allowedRoles || n.allowedRoles.includes(role));
            if (!visible.length) return null;
            return (
              <div key={group.label}>
                {open && (
                  <p className="px-3 mb-1.5 text-[10px] font-bold text-[#C4C9D4] uppercase tracking-widest">
                    {group.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {visible.map(n => (
                    <NavLink
                      key={n.to}
                      to={n.to}
                      end={n.end}
                      title={!open ? n.label : undefined}
                      className={({ isActive }) =>
                        `nav-item ${isActive ? 'nav-item-active' : ''} ${!open ? 'justify-center px-0' : ''}`
                      }
                    >
                      <span className="shrink-0">{n.icon}</span>
                      {open && <span className="animate-fadeIn flex-1">{n.label}</span>}
                      {open && (
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[#C4C9D4]">
                          {IC.chevron}
                        </span>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer — user card */}
        <div className="p-3 border-t border-[#E5E7EB] dark:border-[#334155] shrink-0">
          {open ? (
            <div className="flex items-center gap-3 px-2 py-2.5 rounded-[12px] bg-[#F9FAFB] dark:bg-[#334155] border border-[#E5E7EB] dark:border-[#475569]">
              {/* Avatar */}
              <div className="relative shrink-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#16A34A] to-[#15803D] flex items-center justify-center text-white text-xs font-bold shadow-sm">
                  {initials(employee?.name)}
                </div>
                <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${ROLE_DOT[role] || 'bg-gray-400'}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-semibold text-[#111827] dark:text-white truncate leading-tight">{employee?.name}</div>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${ROLE_PILL[role] || ROLE_PILL.Employee}`}>{role}</span>
              </div>
              <button
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-900/20 transition-all shrink-0"
                onClick={async () => { await logout(); navigate('/login'); }}
                title="Logout"
              >
                {IC.logout}
              </button>
            </div>
          ) : (
            <button
              className="w-full flex justify-center p-2 rounded-[10px] text-[#9CA3AF] hover:text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
              onClick={async () => { await logout(); navigate('/login'); }}
              title="Logout"
            >
              {IC.logout}
            </button>
          )}
        </div>
      </aside>

      {/* ── Main area ───────────────────────────────── */}
      <div className={`flex-1 flex flex-col min-h-screen transition-all duration-300 ${open ? 'ml-[270px]' : 'ml-[72px]'}`}>

        {/* ── Header ──────────────────────────────────── */}
        <header className="sticky top-0 z-20 h-[68px] flex items-center gap-4 px-6 bg-white dark:bg-[#1E293B] border-b border-[#E5E7EB] dark:border-[#334155] shadow-[0_1px_0_#E5E7EB,0_4px_16px_rgba(0,0,0,0.04)]">

          {/* Left — breadcrumb + title */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF] font-medium mb-0.5">
              <span>AssetFlow</span>
              <span>/</span>
              <span className="text-[#16A34A] font-semibold">{pageLabel}</span>
            </div>
            <div className="text-[18px] font-extrabold text-[#111827] dark:text-white leading-tight tracking-tight">{pageLabel}</div>
          </div>

          {/* Search */}
          <div className="relative hidden md:flex items-center">
            <span className="absolute left-3 text-[#9CA3AF] pointer-events-none">{IC.search}</span>
            <input
              className="input pl-9 h-[38px] w-56 text-sm rounded-[10px] bg-[#F9FAFB] border-[#E5E7EB] focus:bg-white"
              placeholder="Search anything…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {/* Dark mode toggle */}
          <button
            className="btn-icon"
            onClick={() => setDark(d => !d)}
            aria-label="Toggle dark mode"
            title={dark ? 'Light mode' : 'Dark mode'}
          >
            {dark ? IC.sun : IC.moon}
          </button>

          {/* Notification bell */}
          <button
            className="btn-icon relative"
            onClick={() => navigate('/notifications')}
            aria-label="Notifications"
          >
            {IC.notif}
            <span className="absolute top-[9px] right-[9px] w-2 h-2 bg-[#EF4444] rounded-full border-2 border-white dark:border-[#1E293B] animate-pulse" />
          </button>

          {/* Divider + user */}
          <div className="flex items-center gap-3 pl-3 border-l border-[#E5E7EB] dark:border-[#334155]">
            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#16A34A] to-[#15803D] flex items-center justify-center text-white text-xs font-bold shadow-sm cursor-pointer hover:shadow-md transition-shadow">
                {initials(employee?.name)}
              </div>
              <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${ROLE_DOT[role] || 'bg-gray-400'}`} />
            </div>
            <div className="hidden lg:block">
              <div className="text-[13px] font-semibold text-[#111827] dark:text-white leading-tight">{employee?.name}</div>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${ROLE_PILL[role] || ROLE_PILL.Employee}`}>{role}</span>
            </div>
          </div>
        </header>

        {/* ── Page content ────────────────────────────── */}
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
