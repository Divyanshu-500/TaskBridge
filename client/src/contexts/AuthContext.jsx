import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { setLoading(false); return; }
    authAPI.getMe()
      .then(({ data }) => {
        setUser(data.user);
        setOrganization(data.organization);
        // Apply dark mode preference
        if (data.user.preferences?.darkMode) {
          document.documentElement.classList.add('dark');
        }
        // Apply org branding
        applyBranding(data.organization.branding);
      })
      .catch(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      })
      .finally(() => setLoading(false));
  }, []);

  const applyBranding = (branding) => {
    if (!branding) return;
    const root = document.documentElement;
    root.style.setProperty('--color-primary', branding.primaryColor || '#6366f1');
    root.style.setProperty('--color-secondary', branding.secondaryColor || '#8b5cf6');
  };

  const login = useCallback((token, userData, orgData) => {
    localStorage.setItem('token', token);
    setUser(userData);
    setOrganization(orgData);
    if (userData.preferences?.darkMode) document.documentElement.classList.add('dark');
    applyBranding(orgData?.branding);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setOrganization(null);
    document.documentElement.classList.remove('dark');
  }, []);

  const updateUser = useCallback((updates) => {
    setUser((prev) => ({ ...prev, ...updates }));
    if (updates.preferences?.darkMode !== undefined) {
      if (updates.preferences.darkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  }, []);

  const updateOrganization = useCallback((updates) => {
    setOrganization((prev) => ({ ...prev, ...updates }));
    if (updates.branding) applyBranding(updates.branding);
  }, []);

  return (
    <AuthContext.Provider value={{ user, organization, loading, login, logout, updateUser, updateOrganization }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
