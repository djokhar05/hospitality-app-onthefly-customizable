import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { confirmModal, promptModal, showAlertModal } from '../components/AlertModal';

export default function Flats() {
  const [flats, setFlats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [freeupFlat, setFreeupFlat] = useState<any>(null);
  const [freeupBooking, setFreeupBooking] = useState<any>(null);
  const [freeupLoading, setFreeupLoading] = useState(false);
  const [freeupReason, setFreeupReason] = useState('');
  const [freeupSubmitting, setFreeupSubmitting] = useState(false);

  useEffect(() => {
    api.get('/flats?includeInactive=true')
      .then(({ data }) => setFlats(data.data.flats || []))
      .catch(() => setError('Failed to load flats'))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: string) => {
    confirmModal('Delete this flat?', async () => {
      try {
        await api.delete(`/flats/${id}`);
        setFlats(flats.filter((f) => f._id !== id));
        showAlertModal('Flat deleted successfully', 'success');
      } catch {
        showAlertModal('Failed to delete flat', 'error');
      }
    });
  };

  const assignMaintenanceTask = async (flat: any) => {
    promptModal('Maintenance task title', `Maintenance check for ${flat.name}`, async (taskName) => {
      if (!taskName) return;
      try {
        await api.post('/housekeeping/update', {
          flatId: flat._id,
          flatName: flat.name,
          taskType: taskName,
          assignedTo: 'housekeeper',
          status: 'pending',
          notes: 'Maintenance flag requires housekeeping follow-up.',
        });
        showAlertModal('Maintenance task assigned to housekeeping.', 'success');
      } catch {
        showAlertModal('Failed to assign maintenance task', 'error');
      }
    });
  };

  const openFreeup = async (flat: any) => {
    setFreeupLoading(true);
    setFreeupFlat(flat);
    setFreeupReason('');
    try {
      const { data: res } = await api.get(`/flats/${flat._id}/freeup-check`);
      setFreeupBooking(res.data);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to check occupancy';
      showAlertModal(msg, 'error');
      setFreeupFlat(null);
    } finally {
      setFreeupLoading(false);
    }
  };

  const executeFreeup = async () => {
    if (!freeupFlat || !freeupBooking) return;
    const isForce = freeupBooking.occupied && !freeupBooking.checkoutExpired;
    if (isForce && !freeupReason.trim()) {
      showAlertModal('Please provide a reason for force freeing up this flat.', 'error');
      return;
    }
    setFreeupSubmitting(true);
    try {
      const payload: any = {};
      if (isForce) payload.reason = freeupReason.trim();
      await api.post(`/flats/${freeupFlat._id}/freeup`, payload);
      showAlertModal(
        isForce
          ? `Flat force-freed. Booking ${freeupBooking.booking?.bookingRef || ''} cancelled. Reason recorded.`
          : `Flat freed up. Booking ${freeupBooking.booking?.bookingRef || ''} completed.`,
        'success',
      );
      setFreeupFlat(null);
      setFreeupBooking(null);
      setFreeupReason('');
      // Refresh flats list
      const { data } = await api.get('/flats?includeInactive=true');
      setFlats(data.data.flats || []);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to free up flat';
      showAlertModal(msg, 'error');
    } finally {
      setFreeupSubmitting(false);
    }
  };

  if (loading) return <div className="loading-screen">Loading flats...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Flats</h1>
        <Link to="/flats/new" className="btn btn-primary">+ Add Flat</Link>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Price/Night</th>
              <th>Capacity</th>
              <th>Size</th>
              <th>Status</th>
              <th>Booking</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {flats.length === 0 && <tr><td colSpan={7} className="empty-row">No flats yet</td></tr>}
            {flats.map((f) => {
              const flatStatus = f.status === 'maintenance' ? 'Maintenance' : f.status === 'decommissioned' ? 'Decommissioned' : (f.status || 'Active').charAt(0).toUpperCase() + (f.status || 'Active').slice(1);
              const bookingStatus = f.status === 'active' ? (f.booked ? 'Occupied' : 'Free') : 'Unavailable';
              const bookingClass = f.status === 'active' ? (f.booked ? 'occupied' : 'free') : 'inactive';

              return (
                <tr key={f._id}>
                  <td>{f.name}</td>
                  <td>₦{f.pricePerNight?.toLocaleString()}</td>
                  <td>{f.capacity}</td>
                  <td>{f.size}</td>
                  <td>
                    <span className={`status-badge ${f.status}`}>
                      {flatStatus}
                    </span>
                  </td>
                  <td>
                    <span className={`status-badge ${bookingClass}`}>
                      {bookingStatus}
                    </span>
                  </td>
                  <td className="actions-cell">
                    <Link to={`/flats/${f._id}`} className="btn btn-small">Edit</Link>
                    {f.booked && (
                      <button
                        className="btn btn-small btn-primary"
                        style={{ background: '#856404', borderColor: '#856404' }}
                        onClick={() => openFreeup(f)}
                      >Free Up</button>
                    )}
                    {f.status === 'maintenance' && (
                      <button
                        className="btn btn-small btn-primary"
                        onClick={() => assignMaintenanceTask(f)}
                      >Assign Task</button>
                    )}
                    <button
                      className="btn btn-small btn-danger"
                      onClick={() => handleDelete(f._id)}
                    >Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Free Up Modal ── */}
      {freeupFlat && (
        <div className="modal-overlay" onClick={() => !freeupSubmitting && (setFreeupFlat(null), setFreeupBooking(null))}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🔓 Free Up Flat — {freeupFlat.name}</h3>
              <button className="modal-close" onClick={() => !freeupSubmitting && (setFreeupFlat(null), setFreeupBooking(null))}>×</button>
            </div>
            <div className="modal-body">
              {freeupLoading ? (
                <p style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-light)' }}>Checking occupancy...</p>
              ) : freeupBooking && freeupBooking.occupied ? (
                <>
                  <div className="form-card" style={{ padding: '14px 16px', marginBottom: 16 }}>
                    <div style={{ fontSize: 13, marginBottom: 6 }}><strong>Booking Ref:</strong> {freeupBooking.booking?.bookingRef || '—'}</div>
                    <div style={{ fontSize: 13, marginBottom: 6 }}><strong>Guest:</strong> {freeupBooking.booking?.guest?.name || freeupBooking.booking?.guest?.email || '—'}</div>
                    <div style={{ fontSize: 13, marginBottom: 6 }}><strong>Check-in:</strong> {freeupBooking.booking?.checkIn ? new Date(freeupBooking.booking.checkIn).toLocaleDateString('en-NG') : '—'}</div>
                    <div style={{ fontSize: 13, marginBottom: 6 }}><strong>Check-out:</strong> {freeupBooking.booking?.checkOut ? new Date(freeupBooking.booking.checkOut).toLocaleDateString('en-NG') : '—'}</div>
                    <div style={{ fontSize: 13, marginBottom: 6 }}><strong>Total:</strong> ₦{(freeupBooking.booking?.totalPrice || 0).toLocaleString()}</div>
                    <div style={{ fontSize: 13, marginBottom: 6 }}><strong>Payment:</strong> {freeupBooking.booking?.paymentStatus || '—'}</div>
                    <div style={{ fontSize: 13, marginTop: 8 }}>
                      <span className={`badge ${freeupBooking.checkoutExpired ? 'badge-success' : 'badge-muted'}`}>
                        {freeupBooking.checkoutExpired ? '✅ Check-out time reached' : '⏳ Check-out time NOT reached'}
                      </span>
                    </div>
                  </div>
                  {!freeupBooking.checkoutExpired && (
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontWeight: 600, color: '#721c24' }}>⚠️ Reason for force freeing up (required)</label>
                      <textarea
                        className="filter-input"
                        style={{ width: '100%', minHeight: 80, resize: 'vertical' }}
                        placeholder="e.g. Guest extension request, maintenance issue, admin override..."
                        value={freeupReason}
                        onChange={(e) => setFreeupReason(e.target.value)}
                        disabled={freeupSubmitting}
                      />
                    </div>
                  )}
                </>
              ) : freeupBooking && !freeupBooking.occupied ? (
                <p style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-light)' }}>This flat is not currently occupied.</p>
              ) : null}
            </div>
            {freeupBooking && freeupBooking.occupied && (
              <div style={{ padding: '14px 22px', borderTop: '1px solid var(--border)', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button className="btn" onClick={() => { setFreeupFlat(null); setFreeupBooking(null); }} disabled={freeupSubmitting}>Cancel</button>
                <button
                  className={`btn ${freeupBooking.checkoutExpired ? 'btn-primary' : 'btn-danger'}`}
                  onClick={executeFreeup}
                  disabled={freeupSubmitting || (!freeupBooking.checkoutExpired && !freeupReason.trim())}
                >
                  {freeupSubmitting ? 'Processing...' : freeupBooking.checkoutExpired ? '✓ Free Up Flat' : '⚠️ Force Free Up'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}