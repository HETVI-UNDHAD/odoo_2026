import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import OrganizationSetup from './pages/OrganizationSetup';
import Assets from './pages/Assets';
import Allocation from './pages/Allocation';
import Booking from './pages/Booking';
import Maintenance from './pages/Maintenance';
import Audit from './pages/Audit';
import Reports from './pages/Reports';
import Notifications from './pages/Notifications';

function Protected({ children, roles }) {
  const { employee, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-[14px] bg-gradient-to-br from-[#16A34A] to-[#15803D] flex items-center justify-center shadow-lg">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
          </svg>
        </div>
        <div className="text-sm text-[#6B7280] font-medium animate-pulse2">Loading AssetFlow…</div>
      </div>
    </div>
  );
  if (!employee) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(employee.role)) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login"         element={<Login />} />
      <Route path="/"              element={<Protected><Dashboard /></Protected>} />
      <Route path="/organization"  element={<Protected roles={['Admin']}><OrganizationSetup /></Protected>} />
      <Route path="/assets"        element={<Protected><Assets /></Protected>} />
      <Route path="/allocation"    element={<Protected roles={['Admin','Asset Manager','Department Head']}><Allocation /></Protected>} />
      <Route path="/booking"       element={<Protected><Booking /></Protected>} />
      <Route path="/maintenance"   element={<Protected><Maintenance /></Protected>} />
      <Route path="/audit"         element={<Protected roles={['Admin','Asset Manager']}><Audit /></Protected>} />
      <Route path="/reports"       element={<Protected roles={['Admin','Asset Manager']}><Reports /></Protected>} />
      <Route path="/notifications" element={<Protected><Notifications /></Protected>} />
      <Route path="*"              element={<Navigate to="/" replace />} />
    </Routes>
  );
}
