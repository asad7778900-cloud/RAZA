import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setMemoryToken } from '../lib/api.ts';
import type {
  Announcement,
  AppNotification,
  FaqItem,
  ProviderStatus,
  PublicUser,
  UsageLimits,
  UsageRecord,
} from '../types/nexora.ts';
import { useTheme } from './ThemeContext.tsx';

export interface PublicBootstrapData {
  announcements: Announcement[];
  faqs: FaqItem[];
  settings: {
    maintenanceMode: boolean;
    dailyLimits: UsageLimits;
    enabledTools: Record<string, boolean>;
    timezone: string;
    humanSupportOnline: boolean;
  };
  providers: ProviderStatus;
  adminBootstrapAvailable: boolean;
  hasAdmin: boolean;
}

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  bootstrap: PublicBootstrapData | null;
  usage: { record: UsageRecord; limits: UsageLimits; timezone: string } | null;
  notifications: AppNotification[];
  unreadCount: number;
  login: (email: string, password: string) => Promise<PublicUser>;
  register: (payload: { displayName: string; email: string; password: string; timezone: string }) => Promise<PublicUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  refreshUsage: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  bootstrapAdmin: (payload: { passcode?: string; displayName?: string; email?: string; password?: string }) => Promise<PublicUser>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setTheme } = useTheme();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrap, setBootstrap] = useState<PublicBootstrapData | null>(null);
  const [usage, setUsage] = useState<{ record: UsageRecord; limits: UsageLimits; timezone: string } | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch<PublicBootstrapData>('/api/public/bootstrap');
      setBootstrap(data);
    } catch {
      // ignore transient error
    }
  }, []);

  const refreshUsage = useCallback(async () => {
    try {
      const data = await apiFetch<{ record: UsageRecord; limits: UsageLimits; timezone: string }>('/api/usage');
      setUsage(data);
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await apiFetch<{ notifications: AppNotification[] }>('/api/notifications');
      setNotifications(data.notifications);
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: PublicUser }>('/api/auth/me');
      setUser(data.user);
      if (data.user.preferences?.theme) {
        setTheme(data.user.preferences.theme);
      }
    } catch {
      setUser(null);
    }
  }, [setTheme]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await Promise.all([refreshBootstrap(), refreshUser()]);
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [refreshBootstrap, refreshUser]);

  useEffect(() => {
    if (!user) {
      setUsage(null);
      setNotifications([]);
      return;
    }
    void refreshUsage();
    void refreshNotifications();
  }, [user, refreshUsage, refreshNotifications]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ user: PublicUser; token?: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) setMemoryToken(res.token);
    setUser(res.user);
    if (res.user.preferences?.theme) setTheme(res.user.preferences.theme);
    await refreshBootstrap();
    return res.user;
  };

  const register = async (payload: { displayName: string; email: string; password: string; timezone: string }) => {
    const res = await apiFetch<{ user: PublicUser; token?: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) setMemoryToken(res.token);
    setUser(res.user);
    await refreshBootstrap();
    return res.user;
  };

  const bootstrapAdmin = async (payload: { passcode?: string; displayName?: string; email?: string; password?: string }) => {
    const res = await apiFetch<{ user: PublicUser; token?: string }>('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) setMemoryToken(res.token);
    setUser(res.user);
    await refreshBootstrap();
    return res.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setMemoryToken(null);
    setUser(null);
    setUsage(null);
    setNotifications([]);
  };

  const markNotificationRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.notificationId === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        bootstrap,
        usage,
        notifications,
        unreadCount,
        login,
        register,
        logout,
        refreshUser,
        refreshBootstrap,
        refreshUsage,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        bootstrapAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
