import { useState, useEffect } from 'react';
import { useAuth } from '../lib/auth';
import api from '../lib/api';
import { confirmModal, showAlertModal } from '../components/AlertModal';

const emptyForm = {
  name: '',
  email: '',
  password: '',
  role: 'admin',
  gender: 'prefer_not_to_say',
  phone: '',
  designation: '',
  department: '',
  address: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  bio: '',
};

export default function Admins() {
  const { admin } = useAuth();
  const isSuperAdmin = admin?.role === 'super_admin';
  const [admins, setAdmins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    loadAdmins();
  }, []);

  const loadAdmins = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admins');
      setAdmins(data.data.admins || []);
    } catch {}
    finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!editingId) {
        const { data } = await api.post('/admins', payload);
        setAdmins([...admins, data.data]);
      } else {
        const { data } = await api.put(`/admins/${editingId}`, payload);
        setAdmins(admins.map((a) => (a._id === editingId ? { ...a, ...data.data } : a)));
      }
      resetForm();
    } catch {}
  };

  const edit = (a: any) => {
    setEditingId(a._id);
    setForm({
      name: a.name || '',
      email: a.email || '',
      password: '',
      role: a.role || 'admin',
      gender: a.gender || 'prefer_not_to_say',
      phone: a.phone || '',
      designation: a.designation || '',
      department: a.department || '',
      address: a.address || '',
      emergencyContactName: a.emergencyContactName || '',
      emergencyContactPhone: a.emergencyContactPhone || '',
      bio: a.bio || '',
    });
    setShowForm(true);
  };

  const remove = async (id: string) => {
    confirmModal('Delete this admin?', async () => {
      try {
        await api.delete(`/admins/${id}`);
        setAdmins(admins.filter((a) => a._id !== id));
        showAlertModal('Admin deleted successfully', 'success');
      } catch {
        showAlertModal('Failed to delete admin', 'error');
      }
    });
  };

  const toggleStatus = async (a: any) => {
    try {
      await api.put(`/admins/${a._id}`, { status: a.status === 'active' ? 'inactive' : 'active' });
      setAdmins(admins.map((x) => (x._id === a._id ? { ...x, status: x.status === 'active' ? 'inactive' : 'active' } : x)));
    } catch {}
  };

  if (loading) return <div className="loading-screen">Loading admins...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Admin Users</h1>
        {isSuperAdmin && <button className="btn btn-primary" onClick={() => { setShowForm(!showForm); if (showForm) resetForm(); }}>+ Add Admin</button>}
      </div>

      {showForm && (
        <form onSubmit={create} className="form-card">
          <h3>{editingId ? 'Edit Admin' : 'New Admin'}</h3>
          <div className="form-grid">
            <div className="form-group"><label>Name</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="form-group"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
            <div className="form-group"><label>Password</label><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={editingId ? 'Leave blank to keep current password' : ''} required={!editingId} /></div>
            <div className="form-group"><label>Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="super_admin">Super Admin</option>
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="content_editor">Content Editor</option>
                <option value="housekeeper">Housekeeper</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <div className="form-group"><label>Gender</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="prefer_not_to_say">Prefer not to say</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="non_binary">Non-binary</option>
              </select>
            </div>
            <div className="form-group"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="form-group"><label>Designation</label><input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
            <div className="form-group"><label>Department</label><input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}><label>Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            <div className="form-group"><label>Emergency Contact</label><input value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} /></div>
            <div className="form-group"><label>Emergency Phone</label><input value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} /></div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}><label>Bio</label><textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} rows={3} /></div>
          </div>
          <button type="submit" className="btn btn-primary">{editingId ? 'Save Changes' : 'Create Admin'}</button>
          {editingId && <button type="button" className="btn btn-secondary" onClick={resetForm} style={{ marginLeft: 8 }}>Cancel</button>}
        </form>
      )}

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {admins.length === 0 && <tr><td colSpan={6} className="empty-row">No admins</td></tr>}
            {admins.map((a) => (
              <tr key={a._id}>
                <td>{a.name}</td>
                <td>{a.email}</td>
                <td><span className="role-badge">{a.role}</span></td>
                <td><span className={`status-badge ${a.status}`}>{a.status}</span></td>
                <td>{a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString() : 'Never'}</td>
                <td className="actions-cell">
                  {isSuperAdmin && (
                    <>
                      <button className="btn btn-small" onClick={() => edit(a)}>Edit</button>
                      <button className="btn btn-small" onClick={() => toggleStatus(a)}>
                        {a.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button className="btn btn-small btn-danger" onClick={() => remove(a._id)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}