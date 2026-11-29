import { useState, useEffect } from 'react';
import api from '../lib/api';
import { showAlertModal } from '../components/AlertModal';

export default function Content() {
  const [sections, setSections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/content')
      .then(({ data }) => setSections(Array.isArray(data.data) ? data.data : data.data.sections || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const updateSection = (idx: number, field: string, value: any) => {
    const updated = [...sections];
    updated[idx] = { ...updated[idx], [field]: value };
    setSections(updated);
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/content', { sections });
      showAlertModal('Content saved!', 'success');
    } catch {
      showAlertModal('Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="loading-screen">Loading content...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Content Management</h1>
        <button className="btn btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Saving...' : 'Save All'}
        </button>
      </div>
      {sections.map((section, idx) => (
        <div key={section._id || idx} className="form-card">
          <h3>{section.pageId} / {section.section}</h3>
          <div className="form-group">
            <label>Title</label>
            <input value={section.title || ''} onChange={(e) => updateSection(idx, 'title', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Body (JSON)</label>
            <textarea
              value={typeof section.body === 'string' ? section.body : JSON.stringify(section.body, null, 2)}
              onChange={(e) => {
                try { updateSection(idx, 'body', JSON.parse(e.target.value)); }
                catch { updateSection(idx, 'body', e.target.value); }
              }}
              rows={6}
            />
          </div>
        </div>
      ))}
    </div>
  );
}