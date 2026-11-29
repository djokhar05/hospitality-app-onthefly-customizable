import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

interface Stats {
  totalBookings: number;
  activeBookings: number;
  todayCheckins: number;
  todayCheckouts: number;
  pendingInquiries: number;
  pendingTestimonials: number;
  totalRevenue: number;
  occupancyRate: number;
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentBookings, setRecentBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/bookings', { params: { limit: 5 } })
      .then((bookingsRes) => {
        setRecentBookings(bookingsRes.data.data.bookings || []);
        // Build stats from bookings
        const all: any[] = bookingsRes.data.data.bookings || [];
        setStats({
          totalBookings: bookingsRes.data.data.pagination?.total || all.length,
          activeBookings: all.filter((b) => ['pending', 'confirmed'].includes(b.bookingStatus)).length,
          todayCheckins: 0,
          todayCheckouts: 0,
          pendingInquiries: 0,
          pendingTestimonials: 0,
          totalRevenue: all.reduce((sum, b) => sum + (b.totalPrice || 0), 0),
          occupancyRate: 0,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-screen">Loading dashboard...</div>;

  return (
    <div className="dashboard">
      <h1>Dashboard</h1>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-icon">📅</span>
          <span className="stat-value">{stats?.totalBookings || 0}</span>
          <span className="stat-label">Total Bookings</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon">✅</span>
          <span className="stat-value">{stats?.activeBookings || 0}</span>
          <span className="stat-label">Active Bookings</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon">💰</span>
          <span className="stat-value">₦{(stats?.totalRevenue || 0).toLocaleString()}</span>
          <span className="stat-label">Revenue (sample)</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon">✉️</span>
          <span className="stat-value">0</span>
          <span className="stat-label">Pending Inquiries</span>
        </div>
      </div>

      <div className="dashboard-section">
        <div className="section-header">
          <h2>Recent Bookings</h2>
          <Link to="/bookings" className="btn btn-small">View All</Link>
        </div>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Guest</th>
                <th>Flat</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Status</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {recentBookings.length === 0 && (
                <tr><td colSpan={7} className="empty-row">No bookings yet</td></tr>
              )}
              {recentBookings.map((b) => (
                <tr key={b._id}>
                  <td><Link to={`/bookings/${b._id}`}>{b.bookingRef || b._id.slice(-6)}</Link></td>
                  <td>{b.guest?.name || b.guest?.email || '—'}</td>
                  <td>{b.flatName || '—'}</td>
                  <td>{b.checkIn ? new Date(b.checkIn).toLocaleDateString() : '—'}</td>
                  <td>{b.checkOut ? new Date(b.checkOut).toLocaleDateString() : '—'}</td>
                  <td><span className={`status-badge ${b.bookingStatus}`}>{b.bookingStatus}</span></td>
                  <td>₦{(b.totalPrice || 0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}