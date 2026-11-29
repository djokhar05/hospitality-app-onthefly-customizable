import React, { useState, useEffect } from 'react';
import api from '../lib/api';

const ACTION_LABELS: Record<string, string> = {
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
  login: 'Logged In',
  logout: 'Logged Out',
  confirm_payment: 'Confirmed Payment',
  cancel: 'Cancelled',
  approve: 'Approved',
  reject: 'Rejected',
};

const ACTION_COLORS: Record<string, string> = {
  create: '#d4edda',
  update: '#cce5ff',
  delete: '#f8d7da',
  login: '#d4edda',
  logout: '#e2e3e5',
  confirm_payment: '#d4edda',
  cancel: '#f8d7da',
  approve: '#d4edda',
  reject: '#f8d7da',
};

function formatDiff(before: any, after: any): string {
  if (!before && !after) return '';
  if (!before) return JSON.stringify(after, null, 2);
  if (!after) return JSON.stringify(before, null, 2);
  const changed: string[] = [];
  const allKeys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of allKeys) {
    const bv = JSON.stringify(before[key]);
    const av = JSON.stringify(after[key]);
    if (bv !== av) {
      changed.push(`${key}: ${bv} → ${av}`);
    }
  }
  return changed.join('\n');
}

export default function DashboardLogs() {
  const [tab, setTab] = useState<'activity' | 'audit'>('activity');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });

  // Audit filters
  const [filterAction, setFilterAction] = useState('');
  const [filterResource, setFilterResource] = useState('');
  const [filterAdmin, setFilterAdmin] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  // Reset to page 1 when tab or filters change
  useEffect(() => {
    setPage(1);
  }, [tab, filterAction, filterResource, filterAdmin]);

  useEffect(() => {
    setLoading(true);
    setExpandedId(null);
    const params: Record<string, string> = { page: String(page), limit: '20' };
    if (tab === 'audit') {
      if (filterAction) params.action = filterAction;
      if (filterResource) params.resource = filterResource;
      if (filterAdmin) params.adminEmail = filterAdmin;
    }
    api.get(`/logs/${tab}`, { params })
      .then(({ data }) => {
        setRows(data.data.logs || data.data.rows || []);
        setPagination(data.data.pagination || { page: 1, limit: 20, total: 0, pages: 1 });
      })
      .catch(() => { setRows([]); setPagination({ page: 1, limit: 20, total: 0, pages: 1 }); })
      .finally(() => setLoading(false));
  }, [tab, page, filterAction, filterResource, filterAdmin]);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const hasBeforeAfter = (r: any) =>
    r.before && Object.keys(r.before).length > 0 ||
    r.after && Object.keys(r.after).length > 0;

  if (loading) return <div className="loading-screen">Loading logs...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Logs</h1>
        <div className="tabs">
          <button className={`tab ${tab === 'activity' ? 'active' : ''}`} onClick={() => setTab('activity')}>Activity</button>
          <button className={`tab ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>Audit</button>
        </div>
      </div>

      {/* ── Audit Filters ──────────────────────────────────── */}
      {tab === 'audit' && (
        <>
          <button className="btn btn-small filter-toggle" onClick={() => setFilterOpen(!filterOpen)} style={{marginBottom: 8}}>
            {filterOpen ? '\u25b2' : '\u25bc'} Filters
          </button>
          {filterOpen && (
          <div className="form-card" style={{ padding: '14px 18px', marginBottom: 18, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)', whiteSpace: 'nowrap' }}>🔍 Filters</label>
          <select
            className="filter-select"
            style={{ width: 'auto', minWidth: 150 }}
            value={filterAction}
            onChange={(e) => { setFilterAction(e.target.value); }}
          >
            <option value="">All Actions</option>
            {Object.entries(ACTION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <input
            className="filter-input"
            style={{ width: 'auto', minWidth: 150, flex: '0 1 200px' }}
            placeholder="Filter by resource..."
            value={filterResource}
            onChange={(e) => { setFilterResource(e.target.value); }}
          />
          <input
            className="filter-input"
            style={{ width: 'auto', minWidth: 180, flex: '0 1 240px' }}
            placeholder="Filter by admin email..."
            value={filterAdmin}
            onChange={(e) => { setFilterAdmin(e.target.value); }}
          />
          {(filterAction || filterResource || filterAdmin) && (
            <button className="btn btn-small" onClick={() => { setFilterAction(''); setFilterResource(''); setFilterAdmin(''); }} style={{ marginLeft: 'auto' }}>
              ✕ Clear
            </button>
          )}
        </div>
          )}
        </>
      )}
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              {tab === 'activity' ? (
                <><th>Action</th><th>Resource</th><th>Details</th><th>Timestamp</th></>
              ) : (
                <><th style={{ width: 30 }}></th><th>Actor</th><th>Action</th><th>Resource</th><th>Resource ID</th><th>IP</th><th>Timestamp</th></>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={tab === 'activity' ? 4 : 7} className="empty-row">No logs found</td></tr>
            )}
            {rows.map((r, i) => {
              const rowId = r._id || r.id || String(i);
              const isExpanded = expandedId === rowId;
              return (
                <React.Fragment key={rowId}>
                  <tr className={isExpanded ? 'row-expanded' : ''}
                      onClick={() => tab === 'audit' ? toggleExpand(rowId) : undefined}
                      style={tab === 'audit' ? { cursor: 'pointer' } : undefined}>
                    {tab === 'activity' ? (
                      <>
                        <td>{r.action || r.type || '—'}</td>
                        <td>{r.resource || (r.type ? r.type.split('_')[0] : '—')}</td>
                        <td className="truncate" style={{ maxWidth: 300 }}>{r.details || r.description || '—'}</td>
                        <td>{r.createdAt || r.timestamp ? new Date(r.createdAt || r.timestamp).toLocaleString() : '—'}</td>
                      </>
                    ) : (
                      <>
                        <td>{isExpanded ? '▼' : '▶'}</td>
                        <td>
                          <div>{r.actor?.name || r.actor?.email || r.actor || '—'}</div>
                          {r.actor?.email && r.actor?.name && (
                            <div style={{ fontSize: 11, color: 'var(--text-light)' }}>{r.actor.email}</div>
                          )}
                          {r.actor?.role && (
                            <span style={{ fontSize: 10, background: 'var(--border)', padding: '1px 5px', borderRadius: 3, textTransform: 'capitalize' }}>
                              {r.actor.role.replace('_', ' ')}
                            </span>
                          )}
                        </td>
                        <td>
                          <span style={{
                            background: ACTION_COLORS[r.action] || '#e2e3e5',
                            color: '#1a1f36',
                            padding: '2px 8px',
                            borderRadius: 4,
                            fontSize: 12,
                            fontWeight: 600,
                          }}>
                            {ACTION_LABELS[r.action] || r.action}
                          </span>
                        </td>
                        <td>{r.resource || '—'}</td>
                        <td style={{ fontSize: 13 }}>{r.resourceId ? (typeof r.resourceId === 'string' ? r.resourceId.slice(-8) : String(r.resourceId).slice(-8)) : '—'}</td>
                        <td style={{ fontSize: 12 }}>{r.ip || '—'}</td>
                        <td>{r.timestamp ? new Date(r.timestamp).toLocaleString() : '—'}</td>
                      </>
                    )}
                  </tr>
{/* ── Expanded detail row ── */}
                  {tab === 'audit' && isExpanded && (
                    <tr key={`${rowId}-detail`}>
                      <td colSpan={7} style={{ padding: 0, borderBottom: '2px solid var(--primary)' }}>
                        <div style={{ padding: '16px 20px', background: '#f8f9fa' }}>
                          {hasBeforeAfter(r) && (
                            <div style={{ marginBottom: 12 }}>
                              <strong style={{ display: 'block', marginBottom: 6, fontSize: 14 }}>Changes</strong>
                              <pre style={{
                                fontSize: 12,
                                background: '#1a1f36',
                                color: '#e5e7eb',
                                padding: '12px 16px',
                                borderRadius: 8,
                                overflow: 'auto',
                                maxHeight: 200,
                                margin: 0,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                              }}>
                                {formatDiff(r.before, r.after) || 'No changes recorded'}
                              </pre>
                            </div>
                          )}
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: 13 }}>
                            <div><strong>Admin ID:</strong> {r.actor?.adminId || '—'}</div>
                            {r.userAgent && r.userAgent !== 'unknown' && (
                              <div style={{ gridColumn: '1 / -1' }}>
                                <strong>User Agent:</strong>
                                <span style={{ color: 'var(--text-light)', marginLeft: 6, fontSize: 12 }}>{r.userAgent}</span>
                              </div>
                            )}
                            {r.actor?.role && (
                              <div><strong>Role:</strong> <span style={{ textTransform: 'capitalize' }}>{r.actor.role.replace('_', ' ')}</span></div>
                            )}
                            {r.metadata && (
                              <div style={{ gridColumn: '1 / -1' }}>
                                <strong>Metadata:</strong>
                                <pre style={{ fontSize: 11, margin: '4px 0 0', background: '#fff', padding: 8, borderRadius: 4, border: '1px solid var(--border)' }}>
                                  {JSON.stringify(r.metadata, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination.pages > 1 && (
        <div className="pagination">
          <button className="btn btn-small" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
          <span className="page-indicator">Page {pagination.page} of {pagination.pages} ({pagination.total} total)</span>
          <button className="btn btn-small" disabled={page >= pagination.pages} onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}>Next</button>
        </div>
      )}
    </div>
  );
}