import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useState } from 'react';

const navItems = [
  { path: '/', label: 'Dashboard', icon: '📊' },
  { path: '/flats', label: 'Flats', icon: '🏠' },
  { path: '/bookings', label: 'Bookings', icon: '📅' },
  { path: '/inquiries', label: 'Inquiries', icon: '✉️' },
  { path: '/testimonials', label: 'Testimonials', icon: '⭐' },
  { path: '/gallery', label: 'Gallery', icon: '🖼️' },
  { path: '/content', label: 'Content', icon: '📝' },
  { path: '/settings', label: 'Settings', icon: '⚙️' },
  { path: '/promo-codes', label: 'Promo Codes', icon: '🏷️' },
  { path: '/admins', label: 'Admins', icon: '👤' },
  { path: '/housekeeping', label: 'Housekeeping', icon: '🧹' },
  { path: '/finance', label: 'Finance', icon: '💰' },
  { path: '/logs', label: 'Logs', icon: '📋' },
];

export default function Layout() {
  const { admin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    // Remount the current page — re-runs its data fetching
    setRefreshKey((k) => k + 1);
    setTimeout(() => setRefreshing(false), 700);
  };

  return (
    <div className="admin-layout">
      <div className={`sidebar-overlay ${sidebarOpen ? 'visible' : ''}`} onClick={() => setSidebarOpen(false)} />
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h2>Hospitality Admin</h2>
          <button className="close-sidebar" onClick={() => setSidebarOpen(false)}>×</button>
        </div>
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>
      <main className="main-content">
        <header className="topbar">
          <button className="menu-toggle" onClick={() => setSidebarOpen(true)}>☰</button>
          <div className="topbar-right">
            <button
              className={`icon-btn refresh-btn ${refreshing ? 'spinning' : ''}`}
              onClick={handleRefresh}
              title="Refresh this page"
            >
              ⟳
            </button>
            <span className="admin-name">{admin?.name}</span>
            <button className="logout-btn" onClick={handleLogout}>Logout</button>
          </div>
        </header>
        <div className="content-area">
          <Outlet key={refreshKey} />
        </div>
      </main>
    </div>
  );
}