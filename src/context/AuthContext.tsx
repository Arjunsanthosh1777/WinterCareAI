import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';
import { firebaseSignOut, signInWithGooglePopup } from '../services/firebase';
import type { NotificationItem, SystemCapabilities, User, UserRole } from '../types/wintercare';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  capabilities: SystemCapabilities | null;
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  loginWithGoogle: (role?: Exclude<UserRole, 'admin'>) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: Exclude<UserRole, 'admin'>;
    phone: string;
    location: string;
    availability?: string;
    organizationName?: string;
    address?: string;
    city?: string;
  }) => Promise<User>;
  claimAdmin: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    location?: string;
  }) => Promise<User>;
  demoLogin: (role: Exclude<UserRole, 'admin'>) => Promise<User>;
  updateProfile: (patch: { name?: string; phone?: string; location?: string; availability?: string }) => Promise<User>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Token held strictly in React state memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshNotifications = useCallback(async () => {
    if (!token) {
      setNotifications([]);
      return;
    }
    try {
      const data = await apiRequest<{ notifications: NotificationItem[] }>('/api/notifications', {
        token,
      });
      setNotifications(data.notifications);
    } catch {
      // ignore transient notification polling errors
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const health = await apiRequest<{ capabilities: SystemCapabilities }>('/api/health');
        if (active) setCapabilities(health.capabilities);
      } catch {
        // ignore initial health failure
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (token) {
      void refreshNotifications();
    } else {
      setNotifications([]);
    }
  }, [token, refreshNotifications]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const loginWithGoogle = async (role: Exclude<UserRole, 'admin'> = 'donor'): Promise<User> => {
    const { idToken } = await signInWithGooglePopup();
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/google', {
      method: 'POST',
      body: { idToken, role },
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    role: Exclude<UserRole, 'admin'>;
    phone: string;
    location: string;
    availability?: string;
    organizationName?: string;
    address?: string;
    city?: string;
  }): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: payload,
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const claimAdmin = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    location?: string;
  }): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/claim-admin', {
      method: 'POST',
      body: payload,
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const demoLogin = async (role: Exclude<UserRole, 'admin'>): Promise<User> => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/demo-login', {
      method: 'POST',
      body: { role },
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const updateProfile = async (patch: {
    name?: string;
    phone?: string;
    location?: string;
    availability?: string;
  }): Promise<User> => {
    const res = await apiRequest<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: patch,
      token,
    });
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setNotifications([]);
    void firebaseSignOut();
  };

  const markNotificationRead = async (id: string) => {
    if (!token) return;
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH', token });
    setNotifications((prev) =>
      prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n))
    );
  };

  const markAllNotificationsRead = async () => {
    if (!token) return;
    await apiRequest('/api/notifications/read-all', { method: 'PATCH', token });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        capabilities,
        notifications,
        unreadCount,
        loading,
        login,
        loginWithGoogle,
        register,
        claimAdmin,
        demoLogin,
        updateProfile,
        logout,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
