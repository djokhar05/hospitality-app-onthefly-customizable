import { useState, useEffect } from 'react';
import api from '../lib/api';

export default function Inquiries() {
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  const fetchInquiries = () => {
    setLoading(true);
    api.get('/inquiries', { params: { page, limit: 10 } })
      .then(({ data }) => {
        const res = data.data || {};
        setInquiries(res.inquiries || []);
        setPagination(res.pagination || { page: 1, limit: 10, total: 0, pages: 1 });
      })
      .catch(() => setInquiries([]))
      .finally(() => setLoading(false));
  };

  useEffect(fetchInquiries, [page]);

  const markResolved = async (id: string) => {
    try {
      await api.put(`/inquiries/${id}`, { status: 'resolved' });
      setInquiries(inquiries.map((i) => (i._id === id ? { ...i, status: 'resolved' } : i)));
    } catch {}
  };

  if (loading) return <div className="loading-screen">Loading inquiries...</div>;

  return (
    <div className="page">
      <div className="page-header"><h1>Inquiries</h1></div>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Name</th><th>Email</th><th>Subject</th><th>Date</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {inquiries.length === 0 && <tr><td colSpan={6} className="empty-row">No inquiries</td></tr>}
            {inquiries.map((i) => (
              <tr key={i._id}>
                <td>{i.name || '—'}</td>
                <td>{i.email || '—'}</td>
                <td className="truncate">{i.subject || '—'}</td>
                <td>{i.createdAt ? new Date(i.createdAt).toLocaleDateString() : '—'}</td>
                <td><span className={`status-badge ${i.status}`}>{i.status || 'new'}</span></td>
                <td className="actions-cell">
                  <button className="btn btn-small" onClick={() => setSelected(i)}>👁 View</button>
                  {i.status !== 'resolved' && (
                    <button className="btn btn-small btn-success" onClick={() => markResolved(i._id)}>Resolve</button>
                  )}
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
              <h3>Inquiry</h3>
              <button className="modal-close" onClick={() => setSelected(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="modal-field-grid">
                <div className="modal-field">
                  <span className="modal-label">Name</span>
                  <p>{selected.name || '—'}</p>
                </div>
                <div className="modal-field">
                  <span className="modal-label">Phone</span>
                  <p>{selected.phone || '—'}</p>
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
              <div className="modal-field-grid">
                <div className="modal-field">
                  <span className="modal-label">Type</span>
                  <p>{selected.type || '—'}</p>
                </div>
                <div className="modal-field">
                  <span className="modal-label">Status</span>
                  <p><span className={`status-badge ${selected.status}`}>{selected.status || 'new'}</span></p>
                </div>
              </div>
              <div className="modal-field">
                <span className="modal-label">Subject</span>
                <p>{selected.subject || '—'}</p>
              </div>
              <div className="modal-field">
                <span className="modal-label">Message</span>
                <div className="modal-message-box">{selected.message || '—'}</div>
              </div>
              {selected.status !== 'resolved' && (
                <button className="btn btn-success" onClick={() => { markResolved(selected._id); setSelected({ ...selected, status: 'resolved' }); }}>
                  Mark as Resolved
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}