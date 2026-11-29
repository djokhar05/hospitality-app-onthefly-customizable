import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { LoadingProvider, useLoading } from './lib/loading';
import { setLoadingApi, setOnExpiredSession } from './lib/api';
import LoadingOverlay from './components/LoadingOverlay';
import AlertModal from './components/AlertModal';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Flats from './pages/Flats';
import FlatForm from './pages/FlatForm';
import Bookings from './pages/Bookings';
import BookingDetail from './pages/BookingDetail';
import Inquiries from './pages/Inquiries';
import Testimonials from './pages/Testimonials';
import Gallery from './pages/Gallery';
import Finance from './pages/Finance';
import Content from './pages/Content';
import SettingsPage from './pages/Settings';
import PromoCodes from './pages/PromoCodes';
import Admins from './pages/Admins';
import Housekeeping from './pages/Housekeeping';
import DashboardLogs from './pages/Logs';
import api from './lib/api';
import { applyAdminTheme } from './lib/theme';
import './App.css';

function ThemeBridge() {
  useEffect(() => {
    api.get('/branding')
      .then(({ data }) => {
        applyAdminTheme(data?.data?.branding || {});
      })
      .catch(() => {});
  }, []);
  return null;
}

function LoadingBridge() {
  const { startLoading, stopLoading } = useLoading();
  const { logout } = useAuth();
  useEffect(() => {
    setLoadingApi({ startLoading, stopLoading });
    setOnExpiredSession(logout);
  }, [startLoading, stopLoading, logout]);
  return <LoadingOverlay />;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { admin, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading...</div>;
  if (!admin) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function App() {
  return (
    <AuthProvider>
      <LoadingProvider>
        <ThemeBridge />
        <LoadingBridge />
        <AlertModal />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }>
              <Route index element={<Dashboard />} />
              <Route path="flats" element={<Flats />} />
              <Route path="flats/new" element={<FlatForm />} />
              <Route path="flats/:id" element={<FlatForm />} />
              <Route path="bookings" element={<Bookings />} />
              <Route path="bookings/:id" element={<BookingDetail />} />
              <Route path="inquiries" element={<Inquiries />} />
              <Route path="testimonials" element={<Testimonials />} />
              <Route path="gallery" element={<Gallery />} />
              <Route path="content" element={<Content />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="finance" element={<Finance />} />
              <Route path="promo-codes" element={<PromoCodes />} />
              <Route path="admins" element={<Admins />} />
              <Route path="housekeeping" element={<Housekeeping />} />
              <Route path="logs" element={<DashboardLogs />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </LoadingProvider>
    </AuthProvider>
  );
}

export default App;