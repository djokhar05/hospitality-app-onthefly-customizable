import { useState, useEffect } from 'react';
import api from '../lib/api';

interface FinanceStats {
  summary: {
    totalRevenue: number;
    confirmedRevenue: number;
    pendingPayments: number;
    totalDiscounts: number;
    totalBookings: number;
    avgBookingValue: number;
  };
  periodBreakdown: {
    today: { revenue: number; bookings: number };
    thisWeek: { revenue: number; bookings: number };
    thisMonth: { revenue: number; bookings: number };
  };
  paymentDistribution: Array<{ status: string; total: number; count: number }>;
  topFlats: Array<{ name: string; revenue: number; bookings: number }>;
  monthlyTrend: Array<{ year: number; month: number; label: string; revenue: number; confirmed: number; bookings: number }>;
}

const PAYMENT_LABELS: Record<string, string> = {
  pending: 'Pending',
  paid: 'Paid (Guest)',
  confirmed: 'Confirmed',
  refunded: 'Refunded',
};

const PAYMENT_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  paid: '#3b82f6',
  confirmed: '#22c55e',
  refunded: '#ef4444',
};

export default function Finance() {
  const [stats, setStats] = useState<FinanceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/finance/stats')
      .then(({ data }) => setStats(data.data))
      .catch((err: any) => setError(err?.response?.data?.error?.message || 'Failed to load finance stats'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-screen">Loading finance data...</div>;
  if (error) return <div className="alert alert-error">{error}</div>;
  if (!stats) return <div className="alert alert-error">No data</div>;

  const { summary, periodBreakdown, paymentDistribution, topFlats, monthlyTrend } = stats;
  const totalDist = paymentDistribution.reduce((s, d) => s + d.count, 0);

  return (
    <div className="page">
      <h1 style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>💰 Finance &amp; Revenue</h1>

      {/* ── Summary Cards ───────────────────────────────────────── */}
      <div className="stats-grid" style={{ marginBottom: 28 }}>
        <div className="stat-card">
          <span className="stat-icon">💰</span>
          <span className="stat-value">₦{summary.totalRevenue.toLocaleString()}</span>
          <span className="stat-label">Total Revenue (Confirmed + Paid)</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon">✅</span>
          <span className="stat-value">₦{summary.confirmedRevenue.toLocaleString()}</span>
          <span className="stat-label">Confirmed Revenue</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon">⏳</span>
          <span className="stat-value">₦{summary.pendingPayments.toLocaleString()}</span>
          <span className="stat-label">Pending / Outstanding</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon">🏷️</span>
          <span className="stat-value">₦{summary.totalDiscounts.toLocaleString()}</span>
          <span className="stat-label">Total Discounts Given</span>
        </div>
      </div>

      <div className="stats-grid" style={{ marginBottom: 28 }}>
        <div className="stat-card" style={{ background: '#e8f5e9' }}>
          <span className="stat-icon">📊</span>
          <span className="stat-value">{summary.totalBookings}</span>
          <span className="stat-label">Total Bookings (Non-cancelled)</span>
        </div>
        <div className="stat-card" style={{ background: '#e3f2fd' }}>
          <span className="stat-icon">📈</span>
          <span className="stat-value">₦{summary.avgBookingValue.toLocaleString()}</span>
          <span className="stat-label">Avg Booking Value</span>
        </div>
      </div>

      {/* ── Period Breakdown ────────────────────────────────────── */}
      <div className="dashboard-section">
        <h2>Revenue Breakdown</h2>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Revenue</th>
                <th>Bookings</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Today</strong></td>
                <td>₦{periodBreakdown.today.revenue.toLocaleString()}</td>
                <td>{periodBreakdown.today.bookings}</td>
              </tr>
              <tr>
                <td><strong>This Week</strong></td>
                <td>₦{periodBreakdown.thisWeek.revenue.toLocaleString()}</td>
                <td>{periodBreakdown.thisWeek.bookings}</td>
              </tr>
              <tr>
                <td><strong>This Month</strong></td>
                <td>₦{periodBreakdown.thisMonth.revenue.toLocaleString()}</td>
                <td>{periodBreakdown.thisMonth.bookings}</td>
              </tr>
              <tr>
                <td><strong>All Time</strong></td>
                <td>₦{summary.totalRevenue.toLocaleString()}</td>
                <td>{summary.totalBookings}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Payment Status Distribution ────────────────────────── */}
      <div className="dashboard-section">
        <h2>Payment Status Distribution</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '16px 0' }}>
          {paymentDistribution.map((d) => (
            <div key={d.status}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 14 }}>
                <span>{PAYMENT_LABELS[d.status] || d.status}</span>
                <span>₦{d.total.toLocaleString()} ({d.count} booking{d.count !== 1 ? 's' : ''})</span>
              </div>
              <div style={{ background: '#e5e7eb', borderRadius: 8, height: 24, overflow: 'hidden' }}>
                <div style={{
                  width: `${totalDist ? (d.count / totalDist) * 100 : 0}%`,
                  background: PAYMENT_COLORS[d.status] || '#6b7280',
                  height: '100%',
                  borderRadius: 8,
                  transition: 'width 0.5s ease',
                  display: 'flex',
                  alignItems: 'center',
                  paddingLeft: 8,
                  color: 'white',
                  fontSize: 12,
                  fontWeight: 600,
                }}>
                  {d.count}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="finance-grid" style={{ marginTop: 24 }}>

        {/* ── Top Flats by Revenue ─────────────────────────────── */}
        <div className="dashboard-section">
          <h2>🏢 Top Flats by Revenue</h2>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Flat</th>
                  <th>Revenue</th>
                  <th>Bookings</th>
                </tr>
              </thead>
              <tbody>
                {topFlats.length === 0 && (
                  <tr><td colSpan={3} className="empty-row">No data yet</td></tr>
                )}
                {topFlats.map((f, i) => (
                  <tr key={f.name}>
                    <td>{i + 1}. {f.name}</td>
                    <td>₦{f.revenue.toLocaleString()}</td>
                    <td>{f.bookings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Monthly Trend ────────────────────────────────────── */}
        <div className="dashboard-section">
          <h2>📈 Monthly Revenue Trend</h2>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Revenue</th>
                  <th>Bookings</th>
                </tr>
              </thead>
              <tbody>
                {monthlyTrend.length === 0 && (
                  <tr><td colSpan={3} className="empty-row">No data yet</td></tr>
                )}
                {monthlyTrend.map((m) => (
                  <tr key={m.label}>
                    <td>{m.label}</td>
                    <td>₦{m.revenue.toLocaleString()}</td>
                    <td>{m.bookings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}