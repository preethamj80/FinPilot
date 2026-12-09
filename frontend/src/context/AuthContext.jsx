import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setCsrfToken } from '../api/client';
import { DEMO_MODE } from '../demo/demoMode';

const AuthContext = createContext(null);

function isPublicAuthPath(pathname) {
  return pathname === '/login' || pathname === '/register';
}

// A browser can retain a valid session cookie after the in-memory CSRF token
// has been cleared (for example, after a reload or a failed logout). Refresh
// the token from that session before sending authentication mutations.
async function refreshCsrfTokenForExistingSession() {
  try {
    const csrfData = await api.get('/api/auth/csrf-token');
    setCsrfToken(csrfData?.csrf_token || null);
  } catch (error) {
    if (error?.status === 401) {
      setCsrfToken(null);
      return;
    }
    throw error;
  }
}

function createDemoUser() {
  return { full_name: 'Alex Morgan', username: 'Demo account', email: 'Not collected', is_demo: true };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (!DEMO_MODE) return null;
    return isPublicAuthPath(window.location.pathname) ? null : createDemoUser();
  });
  const [loading, setLoading] = useState(!DEMO_MODE);
  const [authError, setAuthError] = useState(null);

  const checkSession = useCallback(async () => {
    if (DEMO_MODE) {
      const demoUser = isPublicAuthPath(window.location.pathname) ? null : createDemoUser();
      setUser(demoUser);
      setLoading(false);
      return demoUser;
    }
    try {
      const userData = await api.get('/api/auth/me');
      setUser(userData);
      try {
        const csrfData = await api.get('/api/auth/csrf-token');
        if (csrfData && csrfData.csrf_token) {
          setCsrfToken(csrfData.csrf_token);
        }
      } catch {
        // CSRF fetch fallback
      }
    } catch {
      setUser(null);
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (DEMO_MODE) {
      return undefined;
    }
    let mounted = true;
    async function init() {
      try {
        const userData = await api.get('/api/auth/me');
        if (!mounted) return;
        setUser(userData);
        try {
          const csrfData = await api.get('/api/auth/csrf-token');
          if (mounted && csrfData && csrfData.csrf_token) {
            setCsrfToken(csrfData.csrf_token);
          }
        } catch {
          // CSRF fetch fallback
        }
      } catch {
        if (mounted) {
          setUser(null);
          setCsrfToken(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();

    const handleUnauthorized = () => {
      setUser(null);
      setCsrfToken(null);
    };

    window.addEventListener('finpilot:unauthorized', handleUnauthorized);
    return () => {
      mounted = false;
      window.removeEventListener('finpilot:unauthorized', handleUnauthorized);
    };
  }, []);

  const login = async (email, password) => {
    if (DEMO_MODE) {
      return enterDemo();
    }
    setAuthError(null);
    try {
      await refreshCsrfTokenForExistingSession();
      const data = await api.post('/api/auth/login', { email, password });
      setUser(data.user);
      if (data.csrf_token) {
        setCsrfToken(data.csrf_token);
      }
      return data.user;
    } catch (err) {
      setAuthError(err.message || 'Login failed');
      throw err;
    }
  };

  const register = async (fullName, email, password, confirmPassword) => {
    if (DEMO_MODE) {
      throw new Error('Real account registration is disabled in Demo Mode.');
    }
    setAuthError(null);
    try {
      await refreshCsrfTokenForExistingSession();
      const data = await api.post('/api/auth/register', {
        full_name: fullName,
        email,
        password,
        confirm_password: confirmPassword,
      });
      setUser(data.user);
      if (data.csrf_token) {
        setCsrfToken(data.csrf_token);
      }
      return data.user;
    } catch (err) {
      setAuthError(err.message || 'Registration failed');
      throw err;
    }
  };

  const logout = async () => {
    try {
      if (!DEMO_MODE) {
        await refreshCsrfTokenForExistingSession();
        await api.post('/api/auth/logout');
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      setUser(null);
      setCsrfToken(null);
    }
  };

  const enterDemo = () => {
    const demoUser = createDemoUser();
    setUser(demoUser);
    setAuthError(null);
    return demoUser;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        isAuthenticated: !!user,
        login,
        register,
        enterDemo,
        logout,
        checkSession,
        demoMode: DEMO_MODE,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
