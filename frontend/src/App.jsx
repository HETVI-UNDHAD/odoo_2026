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
  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading…</div>;
  if (!employee) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(employee.role)) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/"             element={<Protected><Dashboard /></Protected>} />
      <Route path="/organization" element={<Protected roles={['Admin']}><OrganizationSetup /></Protected>} />
      <Route path="/assets"       element={<Protected><Assets /></Protected>} />
      <Route path="/allocation"   element={<Protected roles={['Admin', 'Asset Manager', 'Department Head']}><Allocation /></Protected>} />
      <Route path="/booking"      element={<Protected><Booking /></Protected>} />
      <Route path="/maintenance"  element={<Protected><Maintenance /></Protected>} />
      <Route path="/audit"        element={<Protected roles={['Admin', 'Asset Manager']}><Audit /></Protected>} />
      <Route path="/reports"      element={<Protected roles={['Admin', 'Asset Manager']}><Reports /></Protected>} />
      <Route path="/notifications"element={<Protected><Notifications /></Protected>} />
      <Route path="*"             element={<Navigate to="/" replace />} />
    </Routes>
  );
}
