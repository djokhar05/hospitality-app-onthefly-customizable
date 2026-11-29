import { useState, useEffect } from 'react';
import api from '../lib/api';

export default function Housekeeping() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/housekeeping')
      .then(({ data }) => setTasks(data.data.tasks || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.post('/housekeeping/update', { taskId: id, status });
      setTasks(tasks.map((t) => (t._id === id ? { ...t, status } : t)));
    } catch {}
  };

  if (loading) return <div className="loading-screen">Loading housekeeping tasks...</div>;

  return (
    <div className="page">
      <div className="page-header"><h1>Housekeeping</h1></div>
      {tasks.length === 0 && <div className="empty-state">No housekeeping tasks for today</div>}
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Flat</th><th>Task</th><th>Assigned To</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t._id}>
                <td>{t.flatName || t.flatId || '—'}</td>
                <td>{t.taskType || t.type || '—'}</td>
                <td>{t.assignedTo || '—'}</td>
                <td><span className={`status-badge ${t.status}`}>{t.status}</span></td>
                <td className="actions-cell">
                  {['pending', 'in_progress'].includes(t.status) && (
                    <button className="btn btn-small" onClick={() => updateStatus(t._id, 'in_progress')}>Start</button>
                  )}
                  {t.status !== 'completed' && (
                    <button className="btn btn-small btn-primary" onClick={() => updateStatus(t._id, 'completed')}>Complete</button>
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