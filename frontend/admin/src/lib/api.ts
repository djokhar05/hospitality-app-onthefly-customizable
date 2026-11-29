import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'https://api.yourcompany.com/prod';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// ── Loading overlay integration ─────────────────────
let loadingApi: { startLoading: (m?: string) => void; stopLoading: () => void } | null = null;
let onExpiredSessionCb: (() => void) | null = null;

export function setLoadingApi(loading: { startLoading: (m?: string) => void; stopLoading: () => void }) {
  loadingApi = loading;
}

/** Register a callback that fires when the session expires and cannot be refreshed. */
export function setOnExpiredSession(cb: () => void) {
  onExpiredSessionCb = cb;
}

// ── Request interceptor: attach token + show loading overlay ───────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (loadingApi) {
    const method = config.method?.toUpperCase() || 'REQUEST';
    let msg = 'Loading...';
    if (method === 'POST') msg = '';
    else if (method === 'PUT' || method === 'PATCH') msg = 'Saving...';
    else if (method === 'DELETE') msg = 'Deleting...';
    loadingApi.startLoading(msg);
  }
  return config;
});

// ── Response interceptor: hide loading overlay ──────
api.interceptors.response.use(
  (res) => {
    if (loadingApi) loadingApi.stopLoading();
    return res;
  },
  async (err) => {
    if (loadingApi) loadingApi.stopLoading();
    const original = err.config;

    // Don't try to refresh on login or me failures — auth context handles these
    if (original.url?.includes('/auth/login') || original.url?.includes('/auth/me')) {
      return Promise.reject(err);
    }

    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
          localStorage.setItem('accessToken', data.data.accessToken);
          original.headers.Authorization = `Bearer ${data.data.accessToken}`;
          return api(original);
        } catch {
          if (onExpiredSessionCb) {
            onExpiredSessionCb();
          } else {
            localStorage.clear();
            window.location.href = '/login';
          }
        }
      } else {
        if (onExpiredSessionCb) {
          onExpiredSessionCb();
        } else {
          localStorage.clear();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(err);
  }
);

export default api;