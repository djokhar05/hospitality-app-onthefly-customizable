import { useState, useEffect } from 'react';
import api from '../lib/api';
import { confirmModal, showAlertModal } from '../components/AlertModal';

export default function Testimonials() {
  const [testimonials, setTestimonials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  const fetchTestimonials = () => {
    setLoading(true);
    api.get('/testimonials', { params: { includeUnapproved: true, page, limit: 10 } })
      .then(({ data }) => {
        const res = data.data || {};
        setTestimonials(res.testimonials || []);
        setPagination(res.pagination || { page: 1, limit: 10, total: 0, pages: 1 });
      })
      .catch(() => setTestimonials([]))
      .finally(() => setLoading(false));
  };

  useEffect(fetchTestimonials, [page]);

  const moderate = async (id: string, isApproved: boolean) => {
    try {
      await api.put(`/testimonials/${id}`, { isApproved });
      setTestimonials(testimonials.map((t) => (t._id === id ? { ...t, isApproved } : t)));
    } catch {}
  };

  const remove = async (id: string) => {
    confirmModal('Delete this testimonial?', async () => {
      try {
        await api.delete(`/testimonials/${id}`);
        setTestimonials(testimonials.filter((t) => t._id !== id));
        if (selected?._id === id) setSelected(null);
        showAlertModal('Testimonial deleted successfully', 'success');
      } catch {
        showAlertModal('Failed to delete testimonial', 'error');
      }
    });
  };

  if (loading) return <div className="loading-screen">Loading testimonials...</div>;

  return (
    <div className="page">
      <div className="page-header"><h1>Testimonials</h1></div>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Guest</th><th>Rating</th><th>Comment</th><th>Date</th><th>Approved</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {testimonials.length === 0 && <tr><td colSpan={6} className="empty-row">No testimonials</td></tr>}
            {testimonials.map((t) => (
              <tr key={t._id}>
                <td>{t.name || t.guestName || '—'}</td>
                <td>{'⭐'.repeat(t.rating || 0)}</td>
                <td className="truncate">{t.text || t.message || t.comment || '—'}</td>
                <td>{t.createdAt ? new Date(t.createdAt).toLocaleDateString() : '—'}</td>
                <td>{t.isApproved ? '✅' : '❌'}</td>
                <td className="actions-cell">
                  <button className="btn btn-small" onClick={() => setSelected(t)}>👁 View</button>
                  <button className="btn btn-small" onClick={() => moderate(t._id, !t.isApproved)}>
                    {t.isApproved ? 'Unapprove' : 'Approve'}
                  </button>
                  <button className="btn btn-small btn-danger" onClick={() => remove(t._id)}>Delete</button>
                </td>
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

      {selected && (
        <div className="modal-overlay" onClick={() => setSelected(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Testimonial</h3>
              <button className="modal-close" onClick={() => setSelected(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="modal-field-grid">
                <div className="modal-field">
                  <span className="modal-label">Guest</span>
                  <p>{selected.name || selected.guestName || '—'}</p>
                </div>
                <div className="modal-field">
                  <span className="modal-label">Rating</span>
                  <p>{'⭐'.repeat(selected.rating || 0)}</p>
                </div>
              </div>
              <div className="modal-field-grid">
                <div className="modal-field">
                  <span className="modal-label">Email</span>
                  <p>{selected.email || '—'}</p>
                </div>
                <div className="modal-field">
                  <span className="modal-label">Date</span>
                  <p>{selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '—'}</p>
                </div>
              </div>
              <div className="modal-field">
                <span className="modal-label">Location</span>
                <p>{selected.location || '—'}</p>
              </div>
              <div className="modal-field">
                <span className="modal-label">Comment</span>
                <div className="modal-message-box">{selected.text || selected.message || selected.comment || '—'}</div>
              </div>
              <div className="modal-field">
                <span className="modal-label">Status</span>
                <p>{selected.isApproved ? '✅ Approved' : '❌ Unapproved'}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}