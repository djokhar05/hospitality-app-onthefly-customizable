import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import api from './api';

interface Admin {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
}

interface AuthContextType {
  admin: Admin | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

/** Decode the payload of a JWT without verifying the signature. */
function decodeJwt(token: string): Record<string, any> | null {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Get token expiry in milliseconds from now (negative if already expired). */
function getTokenExpiryMs(token: string): number {
  const decoded = decodeJwt(token);
  if (!decoded || !decoded.exp) return 0;
  return (decoded.exp * 1000) - Date.now();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.clear();
    setAdmin(null);
  }, []);

  // ── Session expiry watcher ──────────────────────────────────
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    function scheduleCheck() {
      const accessToken = localStorage.getItem('accessToken');
      if (!accessToken) return;

      const msUntilExpiry = getTokenExpiryMs(accessToken);
      if (msUntilExpiry <= 0) {
        // Already expired — try to refresh, else log out
        tryRefreshOrLogout();
        return;
      }

      // Check 5 seconds before actual expiry (or every 30s for long-lived tokens)
      const checkIn = Math.min(msUntilExpiry - 5000, 30_000);
      timeoutId = setTimeout(checkSession, Math.max(checkIn, 5000));
    }

    async function tryRefreshOrLogout() {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await api.post('/auth/refresh', { refreshToken });
          localStorage.setItem('accessToken', data.data.accessToken);
          setAdmin(data.data.admin);
          scheduleCheck(); // schedule next check with new token
          return;
        } catch {
          // Refresh failed — session truly expired
        }
      }
      logout();
    }

    function checkSession() {
      const accessToken = localStorage.getItem('accessToken');
      if (!accessToken) { logout(); return; }

      const msUntilExpiry = getTokenExpiryMs(accessToken);
      if (msUntilExpiry <= 5000) {
        // Expired or about to expire — try to refresh
        tryRefreshOrLogout();
      } else {
        // Still valid — schedule next check
        const checkIn = Math.min(msUntilExpiry - 5000, 30_000);
        timeoutId = setTimeout(checkSession, Math.max(checkIn, 5000));
      }
    }

    // Start watcher after initial auth settles
    if (!loading) {
      if (localStorage.getItem('accessToken')) {
        scheduleCheck();
      }
    }

    return () => clearTimeout(timeoutId);
  }, [loading, logout]);

  // ── Initial auth check ──────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem('accessToken');
      const refreshToken = localStorage.getItem('refreshToken');
      if (!token && !refreshToken) { setLoading(false); return; }
      try {
        const { data } = await api.get('/auth/me');
        setAdmin(data.data);
      } catch {
        if (refreshToken) {
          try {
            const { data } = await api.post('/auth/refresh', { refreshToken });
            localStorage.setItem('accessToken', data.data.accessToken);
            setAdmin(data.data.admin);
          } catch {
            localStorage.clear();
          }
        } else {
          localStorage.clear();
        }
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const login = async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('accessToken', data.data.accessToken);
    localStorage.setItem('refreshToken', data.data.refreshToken);
    setAdmin(data.data.admin);
  };

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}