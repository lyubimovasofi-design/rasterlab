import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore, setUnauthorizedHandler } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  // true — пользователь вышел сам (защищённые страницы отправят на главную, а не на форму входа)
  const [manualLogout, setManualLogout] = useState(false);

  const logout = useCallback((manual = false) => {
    tokenStore.clear();
    setManualLogout(manual === true);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) {
      setReady(true);
      return;
    }
    api.me()
      .then(({ user: u }) => setUser(u))
      .catch(() => tokenStore.clear())
      .finally(() => setReady(true));
  }, [logout]);

  const applyAuth = ({ user: u, token }) => {
    tokenStore.set(token);
    setManualLogout(false);
    setUser(u);
    return u;
  };

  const value = useMemo(
    () => ({
      user,
      ready,
      isAdmin: user?.role === 'admin',
      manualLogout,
      login: async (data) => applyAuth(await api.login(data)),
      register: async (data) => applyAuth(await api.register(data)),
      logout,
    }),
    [user, ready, logout, manualLogout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
