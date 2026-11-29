import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

const defaultFilters = {
  status: '',
  paymentStatus: '',
  source: '',
  flatId: '',
  flatName: '',
  guestEmail: '',
  guestName: '',
  bookingRef: '',
  adminEmail: '',
  extensionStatus: '',
  dateFrom: '',
  dateTo: '',
  checkInFrom: '',
  checkInTo: '',
  checkOutFrom: '',
  checkOutTo: '',
};

export default function Bookings() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(defaultFilters);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [filterOpen, setFilterOpen] = useState(false);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }

    debounceRef.current = window.setTimeout(() => {
      const params: any = { page, limit: 10 };
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params[key] = value;
      });

      setLoading(true);
      api.get('/bookings', { params })
        .then(({ data }) => {
          const res = data.data || {};
          setBookings(res.bookings || []);
          setPagination(res.pagination || { page: 1, limit: 10, total: 0, pages: 1 });
        })
        .catch(() => {
          setBookings([]);
          setPagination({ page: 1, limit: 10, total: 0, pages: 1 });
        })
        .finally(() => setLoading(false));
    }, 450);

    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [filters, page]);

  const updateFilter = (key: keyof typeof defaultFilters, value: string) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setPage(1);
    setFilters(defaultFilters);
  };

  if (loading) return <div className="loading-screen">Loading bookings...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Bookings</h1>
      </div>

      <button
        className="btn btn-small filter-toggle"
        onClick={() => setFilterOpen(!filterOpen)}
        style={{ marginBottom: 12 }}
      >
        {filterOpen ? '▲' : '▼'} Filters
      </button>

      {filterOpen && (
      <div className="filter-panel">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Status</label>
          <select value={filters.status} onChange={(e) => updateFilter('status', e.target.value)} className="filter-select">
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="checkin">Checked In</option>
            <option value="checkout">Checked Out</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Payment</label>
          <select value={filters.paymentStatus} onChange={(e) => updateFilter('paymentStatus', e.target.value)} className="filter-select">
            <option value="">All Payment</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="partial">Partial</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Flat ID</label>
          <input value={filters.flatId} onChange={(e) => updateFilter('flatId', e.target.value)} className="filter-input" placeholder="Flat ID" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Flat name</label>
          <input value={filters.flatName} onChange={(e) => updateFilter('flatName', e.target.value)} className="filter-input" placeholder="Flat name" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Booking ref</label>
          <input value={filters.bookingRef} onChange={(e) => updateFilter('bookingRef', e.target.value)} className="filter-input" placeholder="Booking ref" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Guest name</label>
          <input value={filters.guestName} onChange={(e) => updateFilter('guestName', e.target.value)} className="filter-input" placeholder="Guest name" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Guest email</label>
          <input value={filters.guestEmail} onChange={(e) => updateFilter('guestEmail', e.target.value)} className="filter-input" placeholder="Guest email" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Handled by email</label>
          <input value={filters.adminEmail} onChange={(e) => updateFilter('adminEmail', e.target.value)} className="filter-input" placeholder="Handled by email" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Source</label>
          <input value={filters.source} onChange={(e) => updateFilter('source', e.target.value)} className="filter-input" placeholder="Source / channel" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Extension</label>
          <select value={filters.extensionStatus} onChange={(e) => updateFilter('extensionStatus', e.target.value)} className="filter-select">
            <option value="">All</option>
            <option value="pending_payment">Pending Payment</option>
            <option value="paid">Paid (Awaiting Confirmation)</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
          </select>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Booked from</label>
          <input type="date" value={filters.dateFrom} onChange={(e) => updateFilter('dateFrom', e.target.value)} className="filter-input" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Booked to</label>
          <input type="date" value={filters.dateTo} onChange={(e) => updateFilter('dateTo', e.target.value)} className="filter-input" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Check-in from</label>
          <input type="date" value={filters.checkInFrom} onChange={(e) => updateFilter('checkInFrom', e.target.value)} className="filter-input" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Check-in to</label>
          <input type="date" value={filters.checkInTo} onChange={(e) => updateFilter('checkInTo', e.target.value)} className="filter-input" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Check-out from</label>
          <input type="date" value={filters.checkOutFrom} onChange={(e) => updateFilter('checkOutFrom', e.target.value)} className="filter-input" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, }}>
          <label style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Check-out to</label>
          <input type="date" value={filters.checkOutTo} onChange={(e) => updateFilter('checkOutTo', e.target.value)} className="filter-input" />
        </div>
      </div>)}

      <div style={{ marginBottom: '18px' }}>
        <button className="btn btn-small" onClick={resetFilters}>Clear filters</button>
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
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bookings.length === 0 && <tr><td colSpan={8} className="empty-row">No bookings</td></tr>}
            {bookings.map((b) => (
              <tr key={b._id}>
                <td>{b.bookingRef || b._id.slice(-6)}</td>
                <td>{b.guest?.name || b.guest?.email || '—'}</td>
                <td>{b.flatName || '—'}</td>
                <td>{b.checkIn ? new Date(b.checkIn).toLocaleDateString() : '—'}</td>
                <td>{b.checkOut ? new Date(b.checkOut).toLocaleDateString() : '—'}</td>
                <td>
                  <span className={`status-badge ${b.bookingStatus}`}>{b.bookingStatus}</span>
                  {b.paymentStatus && b.paymentStatus !== 'pending' && (
                    <span className={`status-badge ${b.paymentStatus} ms-1`} style={{ fontSize: '11px' }}>
                      {b.paymentStatus === 'confirmed' ? 'Paid' : b.paymentStatus}
                    </span>
                  )}
                  {b.extensionRequests && b.extensionRequests.length > 0 && (() => {
                    const activeExt = b.extensionRequests.find((e: any) => ['pending_payment', 'paid'].includes(e.status));
                    const approvedExt = b.extensionRequests.find((e: any) => e.status === 'approved');
                    if (activeExt) {
                      return <span className="badge badge-info ms-1" style={{ fontSize: '10px' }}>↻ Ext.</span>;
                    }
                    if (approvedExt) {
                      return <span className="badge badge-success ms-1" style={{ fontSize: '10px' }}>↻ Ext.</span>;
                    }
                    return null;
                  })()}
                </td>
                <td>₦{(b.totalPrice || 0).toLocaleString()}</td>
                <td><Link to={`/bookings/${b._id}`} className="btn btn-small">View</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination.pages > 1 && (
        <div className="pagination">
          <button className="btn btn-small" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
          <span className="page-indicator">Page {pagination.page} of {pagination.pages}</span>
          <button className="btn btn-small" disabled={page >= pagination.pages} onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}>Next</button>
        </div>
      )}
    </div>
  );
}