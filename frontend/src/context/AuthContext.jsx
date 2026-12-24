import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { loginUser as loginRequest } from '../services/authService';
import { clearSessionData } from '../utils/session';

export const AuthContext = createContext(null);

// Login returns `id`, /auth/me returns `_id`. Expose both everywhere.
const withIds = (u) => {
  if (!u) return u;
  const id = u._id || u.id;
  return { ...u, id, _id: id };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Rehydrate session from localStorage on first load and stay in sync across tabs
  // so logging in as another role in a different tab doesn't leave stale UI state.
  useEffect(() => {
    const syncFromStorage = () => {
      const storedUser = localStorage.getItem('loadshare_user');
      const token = localStorage.getItem('loadshare_token');
      if (storedUser && token) {
        try {
          setUser(withIds(JSON.parse(storedUser)));
        } catch {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    };

    syncFromStorage();
    setLoading(false);

    const handleStorage = (e) => {
      if (e.key === 'loadshare_user' || e.key === 'loadshare_token' || e.key === null) {
        syncFromStorage();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const login = async (email, password) => {
    const { data } = await loginRequest({ email, password });
    localStorage.setItem('loadshare_token', data.token);
    const loggedIn = withIds(data.user);
    localStorage.setItem('loadshare_user', JSON.stringify(loggedIn));
    setUser(loggedIn);
    return loggedIn;
  };

  // Tell the server first (the request still needs the token), then clear
  // everything kept for this account and reload, so nothing from this
  // session stays in memory either.
  const logout = async () => {
    try {
      await api.post('/auth/logout', null, { timeout: 4000 });
    } catch {
      /* offline: still sign out on this device */
    }
    await clearSessionData();
    setUser(null);
    window.location.replace('/login');
  };

  // Used after editing the profile (PATCH /auth/me) to sync the fresh
  // user object into both state and localStorage without a full re-login.
  const updateUser = (updatedUser) => {
    const next = withIds(updatedUser);
    localStorage.setItem('loadshare_user', JSON.stringify(next));
    setUser(next);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

// 🟢 FIX: Added the missing useAuth custom hook so other components can import it!
export const useAuth = () => {
  return useContext(AuthContext);
};