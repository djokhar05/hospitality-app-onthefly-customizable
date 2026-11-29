import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';

const STATUSES = ['pending', 'confirmed', 'checkin', 'checkout', 'completed', 'cancelled'];

const STATUS_META: Record<string, { label: string; icon: string; desc: string }> = {
  pending:   { label: 'Pending',     icon: '⏳', desc: 'Booking is awaiting payment or confirmation.' },
  confirmed: { label: 'Confirmed',   icon: '✅', desc: 'Booking is confirmed and payment received.' },
  checkin:   { label: 'Checked In',  icon: '🏠', desc: 'Guest has checked in to the apartment.' },
  checkout:  { label: 'Checked Out', icon: '🚪', desc: 'Guest has checked out.' },
  completed: { label: 'Completed',   icon: '🎉', desc: 'Booking is fully completed and closed.' },
  cancelled: { label: 'Cancelled',   icon: '❌', desc: 'Booking has been cancelled.' },
};

const EXT_STATUS_LABELS: Record<string, string> = {
  pending_payment: '⏳ Pending Payment',
  paid: '💰 Paid (Awaiting Confirmation)',
  approved: '✅ Approved',
  rejected: '❌ Rejected',
  expired: '⌛ Expired',
};

export default function BookingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{ status: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [historyPage, setHistoryPage] = useState(0);
  const HISTORY_PAGE_SIZE = 5;

  useEffect(() => {
    api.get(`/bookings/${id}`)
      .then(({ data }) => setBooking(data.data.booking || data.data))
      .catch(() => setError('Failed to load booking'))
      .finally(() => setLoading(false));
  }, [id]);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const updateStatus = async (status: string) => {
    setConfirmModal(null);
    setSubmitting(true);
    try {
      await api.put(`/bookings/${id}`, { bookingStatus: status });
      const { data } = await api.get(`/bookings/${id}`);
      setBooking(data.data.booking || data.data);
      setHistoryPage(0);
      showToast(`Status updated to ${STATUS_META[status]?.label || status}`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to update status';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExtensionAction = async (extensionId: string, approve: boolean) => {
    const b = booking;
    if (!b?.bookingRef) return;
    setSubmitting(true);
    try {
      await api.post('/extensions/confirm', { bookingRef: b.bookingRef, extensionId, approve });
      const { data } = await api.get(`/bookings/${id}`);
      setBooking(data.data.booking || data.data);
      showToast(`Extension ${approve ? 'approved' : 'rejected'} successfully`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to process extension';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="loading-screen">Loading booking...</div>;
  if (error) return <div className="alert alert-error">{error}</div>;
  if (!booking) return <div className="alert alert-error">Booking not found</div>;

  const b = booking;
  const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const fmtDateTime = (d: string) => d ? new Date(d).toLocaleString('en-NG') : '—';
  const totalNights = b.nights || 0;
  const subtotal = (b.basePrice || 0) * totalNights;
  const discountAmount = b.discount || 0;

  return (
    <div className="page">
      {toast && (
        <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, padding: '12px 20px', borderRadius: 8, color: '#fff', background: toast.type === 'success' ? '#155724' : '#721c24', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', fontWeight: 500, maxWidth: 360 }}>
          {toast.message}
        </div>
      )}

      <div className="page-header">
        <h1>Booking {b.bookingRef || ''}</h1>
        <button className="btn" onClick={() => navigate('/bookings')}>← Back to Bookings</button>
      </div>

      {/* ── Top Status Badges ── */}
      <div className="detail-card mb-3" style={{ padding: '12px 20px' }}>
        <div className="d-flex flex-wrap align-items-center gap-3">
          <span className={`status-badge ${b.bookingStatus}`} style={{ fontSize: 14, padding: '6px 14px' }}>
            {b.bookingStatus || 'pending'}
          </span>
          <span className={`status-badge ${b.paymentStatus || 'pending'}`} style={{ fontSize: 14, padding: '6px 14px' }}>
            Payment: {b.paymentStatus || 'pending'}
          </span>
          {b.promoCode && (
            <span className="status-badge" style={{ background: '#cce5ff', color: '#004085', fontSize: 14, padding: '6px 14px' }}>
              Promo: {b.promoCode}
            </span>
          )}
          <span className="text-muted" style={{ fontSize: 13 }}>
            Created: {fmtDateTime(b.createdAt)}
          </span>
          {b.updatedAt && (
            <span className="text-muted" style={{ fontSize: 13 }}>
              Updated: {fmtDateTime(b.updatedAt)}
            </span>
          )}
        </div>
      </div>

      <div className="detail-grid">
        {/* ── Guest Info ── */}
        <div className="detail-card">
          <h3>Guest Info</h3>
          <p><strong>Name:</strong> {b.guest?.name || '—'}</p>
          <p><strong>Email:</strong> {b.guest?.email || '—'}</p>
          <p><strong>Phone:</strong> {b.guest?.phone || '—'}</p>
        </div>

        {/* ── Stay Details ── */}
        <div className="detail-card">
          <h3>Stay Details</h3>
          <p><strong>Apartment:</strong> {b.flatName || b.flatId || '—'}</p>
          <p><strong>Check-in:</strong> {fmtDate(b.checkIn)}</p>
          <p><strong>Check-out:</strong> {fmtDate(b.checkOut)}</p>
          <p><strong>Nights:</strong> {totalNights}</p>
          <p><strong>Adults:</strong> {b.adults ?? '—'}</p>
          <p><strong>Children:</strong> {b.children ?? '—'}</p>
          <p><strong>Source:</strong> {b.source || '—'}</p>
          {b.specialRequests && (
            <p><strong>Special Requests:</strong> {b.specialRequests}</p>
          )}
          {b.adminNotes && (
            <p><strong>Admin Notes:</strong> {b.adminNotes}</p>
          )}
        </div>

        {/* ── Payment ── */}
        <div className="detail-card">
          <h3>Payment</h3>
          <p><strong>Payment Method:</strong> {b.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : b.paymentMethod === 'cash' ? 'Cash at Check-in' : b.paymentMethod || '—'}</p>
          <p><strong>Base Price / Night:</strong> ₦{(b.basePrice || 0).toLocaleString()}</p>
          <p><strong>Subtotal:</strong> ₦{subtotal.toLocaleString()} ({totalNights} nights × ₦{(b.basePrice || 0).toLocaleString()})</p>
          {discountAmount > 0 && (
            <p><strong>Discount:</strong> -₦{discountAmount.toLocaleString()} {b.promoCode ? `(promo: ${b.promoCode})` : ''}</p>
          )}
          <p className="fw-700"><strong>Total:</strong> ₦{(b.totalPrice || 0).toLocaleString()}</p>
          <p><strong>Amount Paid:</strong> ₦{(b.amountPaid || 0).toLocaleString()}</p>
          <p><strong>Balance:</strong> ₦{((b.totalPrice || 0) - (b.amountPaid || 0)).toLocaleString()}</p>

          <p className="mt-3 mb-1 fw-600">Payment Status:</p>
          <div className="d-flex align-items-center gap-2 mb-2">
            <select
              className={`payment-status-select payment-status-${b.paymentStatus || 'pending'}`}
              value={b.paymentStatus || 'pending'}
              onChange={async (e) => {
                const newStatus = e.target.value;
                try {
                  await api.put(`/bookings/${id}`, { paymentStatus: newStatus });
                  const { data } = await api.get(`/bookings/${id}`);
                  setBooking(data.data.booking || data.data);
                  setHistoryPage(0);
                  showToast(`Payment status updated to ${newStatus}`, 'success');
                } catch (err: any) {
                  const msg = err?.response?.data?.error?.message || 'Failed to update payment status';
                  showToast(msg, 'error');
                }
              }}
            >
              <option value="pending">⏳ Pending</option>
              <option value="paid">💰 Paid (Guest)</option>
              <option value="confirmed">✅ Confirmed</option>
              <option value="refunded">↩️ Refunded</option>
            </select>
          </div>

          {b.paymentProofUrl && (
            <p><strong>Payment Proof:</strong> <a href={b.paymentProofUrl} target="_blank" rel="noreferrer">View Receipt</a></p>
          )}
          {b.paymentConfirmedAt && (
            <p><strong>Payment Confirmed At:</strong> {fmtDateTime(b.paymentConfirmedAt)}</p>
          )}
          {b.paymentMarkedAt && (
            <p><strong>Guest Marked as Paid At:</strong> {fmtDateTime(b.paymentMarkedAt)}</p>
          )}

          {b.paymentStatus === 'paid' && (
            <p className="mt-2">
              <button className="btn btn-sm btn-success" onClick={async () => {
                try {
                  await api.put(`/bookings/${id}`, { paymentStatus: 'confirmed' });
                  const { data } = await api.get(`/bookings/${id}`);
                  setBooking(data.data.booking || data.data);
                  setHistoryPage(0);
                  showToast('Payment confirmed successfully', 'success');
                } catch (err: any) {
                  const msg = err?.response?.data?.error?.message || 'Failed to confirm payment';
                  showToast(msg, 'error');
                }
              }}>
                <i className="fa-solid fa-check-circle me-1"></i> Confirm Payment
              </button>
              <span className="text-muted ms-2 text-3">Guest marked as paid — verify and confirm</span>
            </p>
          )}
        </div>

        {/* ── Booking Status ── */}
        <div className="detail-card">
          <h3>Booking Status</h3>
          <div className="status-actions">
            {STATUSES.map((s) => (
              <button
                key={s}
                className={`btn btn-small ${(b.bookingStatusLabel || b.bookingStatus) === s ? 'btn-primary' : ''}`}
                onClick={() => setConfirmModal({ status: s })}
              >
                {STATUS_META[s]?.icon} {STATUS_META[s]?.label || s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Action History ── */}
      <div className="detail-card mb-3">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>Action History</h3>
          <span style={{ fontSize: 13, color: 'var(--text-light)' }}>
            {(b.actionHistory?.length || 0)} action{(b.actionHistory?.length || 0) !== 1 ? 's' : ''}
          </span>
        </div>

        <div style={{ fontSize: 13, color: 'var(--text-light)', marginBottom: 12 }}>
          <strong>Ref:</strong> <code style={{ fontSize: 13, fontWeight: 700 }}>{b.bookingRef || '—'}</code>
          <span style={{ margin: '0 12px' }}>·</span>
          <strong>ID:</strong> <code style={{ fontSize: 12 }}>{b._id || b.id || id}</code>
          <span style={{ margin: '0 12px' }}>·</span>
          <strong>OTP:</strong> {b.trackingOTPHash ? 'Generated' : 'None'}
        </div>

        {(!b.actionHistory || b.actionHistory.length === 0) ? (
          <p style={{ color: 'var(--text-light)', fontSize: 14 }}>No admin actions recorded yet.</p>
        ) : (() => {
          const sorted = [...b.actionHistory].reverse();
          const totalPages = Math.ceil(sorted.length / HISTORY_PAGE_SIZE);
          const page = sorted.slice(historyPage * HISTORY_PAGE_SIZE, (historyPage + 1) * HISTORY_PAGE_SIZE);
          return (
            <>
              <div style={{ position: 'relative', paddingLeft: 24 }}>
                <div style={{ position: 'absolute', left: 7, top: 0, bottom: 0, width: 2, background: 'var(--border)' }} />
                {page.map((entry: any, i: number) => (
                  <div key={i} style={{ position: 'relative', marginBottom: 20 }}>
                    <div style={{ position: 'absolute', left: -21, top: 3, width: 10, height: 10, borderRadius: '50%', background: 'var(--primary)', border: '2px solid #fff', boxShadow: '0 0 0 2px var(--primary)' }} />
                    <div style={{ background: 'var(--bg-secondary, #f8f9fa)', borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{entry.action}</div>
                      <div style={{ fontSize: 13, color: 'var(--text-light)' }}>
                        <span style={{ fontWeight: 500, color: 'var(--text)' }}>{entry.adminName || entry.adminFullName || '—'}</span>
                        {entry.adminEmail && <span style={{ color: 'var(--text-light)' }}>({entry.adminEmail})</span>}
                        {entry.adminRole && <span style={{ marginLeft: 4, fontSize: 11, background: 'var(--border)', padding: '1px 6px', borderRadius: 4, textTransform: 'capitalize' }}>{entry.adminRole.replace('_', ' ')}</span>}
                        <span style={{ marginLeft: 8 }}>{fmtDateTime(entry.at)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <button
                    className="btn btn-small"
                    disabled={historyPage === 0}
                    onClick={() => setHistoryPage(p => p - 1)}
                  >← Newer</button>
                  <span style={{ fontSize: 13, color: 'var(--text-light)' }}>Page {historyPage + 1} of {totalPages}</span>
                  <button
                    className="btn btn-small"
                    disabled={historyPage >= totalPages - 1}
                    onClick={() => setHistoryPage(p => p + 1)}
                  >Older →</button>
                </div>
              )}
            </>
          );
        })()}
      </div>

      {/* ── Check-in Instructions ── */}
      {(b.doorCode || b.wifiSSID || b.parkingInfo || b.checkInTime) && (
        <div className="detail-card mb-3">
          <h3>Check-in Instructions</h3>
          {b.doorCode && <p><strong>Door Code:</strong> {b.doorCode}</p>}
          {b.wifiSSID && <p><strong>WiFi:</strong> {b.wifiSSID} {b.wifiPassword ? `/ ${b.wifiPassword}` : ''}</p>}
          {b.parkingInfo && <p><strong>Parking:</strong> {b.parkingInfo}</p>}
          {b.checkInTime && <p><strong>Check-in Time:</strong> {b.checkInTime}</p>}
          {b.checkOutTime && <p><strong>Check-out Time:</strong> {b.checkOutTime}</p>}
        </div>
      )}

      {/* ── Extension Requests ── */}
      {b.extensionRequests && b.extensionRequests.length > 0 && (
        <div className="detail-card mb-3">
          <h3>Extension Requests ({b.extensionRequests.length})</h3>
          {b.extensionRequests.map((ext: any, i: number) => (
            <div key={i} className="mb-3 p-3" style={{ background: '#f8f9fa', borderRadius: 8, border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>Request #{i + 1}</span>
                <span className={`badge ${ext.status === 'approved' ? 'badge-success' : ext.status === 'rejected' || ext.status === 'expired' ? 'badge-muted' : 'badge-info'}`}>
                  {EXT_STATUS_LABELS[ext.status] || ext.status}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13, marginBottom: 8 }}>
                <div><strong>Extra Nights:</strong> {ext.extraNights || '—'}</div>
                <div><strong>Extra Amount:</strong> ₦{(ext.extraAmount || 0).toLocaleString()}</div>
                <div><strong>New Check-out:</strong> {ext.requestedCheckOut ? fmtDate(ext.requestedCheckOut) : '—'}</div>
                <div><strong>Requested At:</strong> {ext.createdAt ? fmtDateTime(ext.createdAt) : '—'}</div>
              </div>
              {ext.paymentProofUrl && (
                <div style={{ marginBottom: 8 }}>
                  <strong style={{ fontSize: 13 }}>Payment Proof:</strong>{' '}
                  <a href={ext.paymentProofUrl} target="_blank" rel="noreferrer" style={{ fontSize: 13 }}>View Receipt</a>
                </div>
              )}
              {ext.paidAt && (
                <div style={{ fontSize: 12, color: 'var(--text-light)', marginBottom: 8 }}>
                  <strong>Paid At:</strong> {fmtDateTime(ext.paidAt)}
                </div>
              )}
              {(ext.status === 'pending_payment' || ext.status === 'paid') && (
                <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  {ext.status === 'paid' && (
                    <button
                      className="btn btn-small"
                      style={{ fontSize: 12, padding: '3px 10px', background: '#d4edda', color: '#155724', border: '1px solid #c3e6cb' }}
                      onClick={() => handleExtensionAction(ext.extensionId, true)}
                    >
                      ✅ Approve
                    </button>
                  )}
                  <button
                    className="btn btn-small"
                    style={{ fontSize: 12, padding: '3px 10px', background: '#f8d7da', color: '#721c24', border: '1px solid #f5c6cb' }}
                    onClick={() => handleExtensionAction(ext.extensionId, false)}
                  >
                    ❌ Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── Notes / Metadata ── */}
      {b.notes && (
        <div className="detail-card">
          <h3>Notes</h3>
          <p>{b.notes}</p>
        </div>
      )}

      {/* ── Status Confirmation Modal ── */}
      {confirmModal && (() => {
        const meta = STATUS_META[confirmModal.status];
        const isCurrent = b.bookingStatus === confirmModal.status || b.bookingStatusLabel === confirmModal.status;
        return (
          <div className="modal-overlay" onClick={() => setConfirmModal(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>{meta.icon} Change Booking Status</h3>
                <button className="modal-close" onClick={() => setConfirmModal(null)}>×</button>
              </div>
              <div className="modal-body">
                <div className="modal-field">
                  <span className="modal-label">Booking</span>
                  <div className="modal-message-box" style={{ fontWeight: 600 }}>{b.bookingRef} — {b.guest?.name || '—'}</div>
                </div>
                <div className="modal-field-grid">
                  <div className="modal-field">
                    <span className="modal-label">Current Status</span>
                    <span className={`status-badge ${b.bookingStatusLabel || b.bookingStatus}`} style={{ fontSize: 13, padding: '5px 12px' }}>
                      {STATUS_META[b.bookingStatusLabel || b.bookingStatus]?.label || b.bookingStatus}
                    </span>
                  </div>
                  <div className="modal-field">
                    <span className="modal-label">New Status</span>
                    <span className={`status-badge ${confirmModal.status}`} style={{ fontSize: 13, padding: '5px 12px' }}>
                      {meta.label}
                    </span>
                  </div>
                </div>
                <div className="modal-field">
                  <span className="modal-label">What this means</span>
                  <p style={{ fontSize: 14, color: 'var(--text-light)', marginTop: 4 }}>{meta.desc}</p>
                </div>
                {isCurrent && (
                  <p style={{ fontSize: 13, color: '#856404', background: '#fff3cd', padding: '8px 12px', borderRadius: 8, marginTop: 4 }}>
                    ⚠️ This is already the current status.
                  </p>
                )}
              </div>
              <div style={{ padding: '14px 22px', borderTop: '1px solid var(--border)', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button className="btn" onClick={() => setConfirmModal(null)} disabled={submitting}>Cancel</button>
                <button
                  className={`btn ${confirmModal.status === 'cancelled' ? 'btn-danger' : 'btn-primary'}`}
                  onClick={() => updateStatus(confirmModal.status)}
                  disabled={submitting}
                >
                  Confirm — Set to {meta.label}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}