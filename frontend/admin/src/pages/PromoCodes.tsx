import { useState, useEffect } from 'react';
import api from '../lib/api';

export default function PromoCodes() {
  const [codes, setCodes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: '', discountPercent: 0, maxUses: 100, expiresAt: '' });

  useEffect(() => {
    api.get('/promo-codes')
      .then(({ data }) => setCodes(data.data.promoCodes || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/promo-codes', form);
      setCodes([...codes, data.data.promoCode]);
      setShowForm(false);
      setForm({ code: '', discountPercent: 0, maxUses: 100, expiresAt: '' });
    } catch {}
  };

  if (loading) return <div className="loading-screen">Loading promo codes...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Promo Codes</h1>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ Add Code</button>
      </div>

      {showForm && (
        <form onSubmit={create} className="form-card">
          <h3>New Promo Code</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Code</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required />
            </div>
            <div className="form-group">
              <label>Discount %</label>
              <input type="number" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: Number(e.target.value) })} required />
            </div>
            <div className="form-group">
              <label>Max Uses</label>
              <input type="number" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label>Expires</label>
              <input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">Create</button>
        </form>
      )}

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Code</th><th>Discount</th><th>Uses</th><th>Max Uses</th><th>Expires</th><th>Active</th></tr>
          </thead>
          <tbody>
            {codes.length === 0 && <tr><td colSpan={6} className="empty-row">No promo codes</td></tr>}
            {codes.map((c) => (
              <tr key={c._id}>
                <td><strong>{c.code}</strong></td>
                <td>{c.discountPercent}%</td>
                <td>{c.usedCount || 0}</td>
                <td>{c.maxUses || '∞'}</td>
                <td>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : '—'}</td>
                <td>{c.isActive !== false ? '✅' : '❌'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}