import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Briefcase,
  FolderKanban,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PenTool,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { PRODUCTIVITY_TOOLS, WRITER_TOOLS } from '../types/nexora.ts';
import { BrandLogoMark } from './BrandMark.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface AppLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Dashboard',
  '/app/chat': 'Universal AI Chat',
  '/app/writer': 'AI Content Writer',
  '/app/study': 'AI Study Assistant',
  '/app/photo': 'AI Photo Studio',
  '/app/video': 'AI Video Studio',
  '/app/productivity': 'Productivity Tools',
  '/app/projects': 'Saved Projects',
  '/app/support': 'Live Support',
  '/app/settings': 'Account Settings',
  '/admin': 'Admin Console',
};

export const AppLayout: React.FC<AppLayoutProps> = ({ currentPath, onNavigate, children }) => {
  const { user, notifications, unreadCount, markNotificationRead, markAllNotificationsRead, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchText, setSearchText] = useState('');

  const navItems = useMemo(() => {
    const base = [
      { path: '/app', label: 'Dashboard', icon: Home },
      { path: '/app/chat', label: 'AI Chat', icon: MessageSquare },
      { path: '/app/writer', label: 'Content Writer', icon: PenTool },
      { path: '/app/study', label: 'Study Assistant', icon: BookOpen },
      { path: '/app/photo', label: 'Photo Studio', icon: ImageIcon },
      { path: '/app/video', label: 'Video Studio', icon: Video },
      { path: '/app/productivity', label: 'Productivity', icon: Briefcase },
      { path: '/app/projects', label: 'Saved Projects', icon: FolderKanban },
      { path: '/app/support', label: 'Live Support', icon: LifeBuoy },
      { path: '/app/settings', label: 'Account Settings', icon: Settings },
    ];
    if (user?.role === 'admin') {
      base.push({ path: '/admin', label: 'Admin Console', icon: ShieldCheck });
    }
    return base;
  }, [user?.role]);

  const searchResults = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return [];
    const results: { label: string; category: string; path: string }[] = [];
    for (const item of navItems) {
      if (item.label.toLowerCase().includes(q)) {
        results.push({ label: item.label, category: 'Studio', path: item.path });
      }
    }
    for (const w of WRITER_TOOLS) {
      if (w.name.toLowerCase().includes(q)) {
        results.push({ label: w.name, category: 'Writer', path: `/app/writer?tool=${w.id}` });
      }
    }
    for (const p of PRODUCTIVITY_TOOLS) {
      if (p.name.toLowerCase().includes(q)) {
        results.push({ label: p.name, category: 'Productivity', path: `/app/productivity?tool=${p.id}` });
      }
    }
    return results.slice(0, 8);
  }, [searchText, navItems]);

  const go = (path: string) => {
    setDrawerOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchText('');
    onNavigate(path);
  };

  const baseRoute = currentPath.split('?')[0];
  const pageTitle = ROUTE_TITLES[baseRoute] || 'Workspace';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#0B0F19] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422]">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => go('/')}
            className="inline-flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
          >
            <BrandLogoMark className="w-6 h-6" />
            <span>NEXORA AI</span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Workspace Navigation">
          {navItems.map((item) => {
            const active = baseRoute === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <PWAInstallButton compact />
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Role: {user?.role}</span>
            <button type="button" onClick={() => go('/help')} className="hover:underline">Help</button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0B0F19]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open studio navigation"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">NEXORA AI</span>
              <span className="hidden sm:inline text-slate-400 dark:text-slate-600" aria-hidden="true">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-white truncate">{pageTitle}</h1>
            </div>
          </div>

          {/* Global Search */}
          <div className="hidden md:block relative w-72 lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Jump to tool or studio..."
              className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] pl-9 pr-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-xl py-1 z-50">
                {searchResults.map((res) => (
                  <button
                    key={res.path + res.label}
                    type="button"
                    onClick={() => go(res.path)}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-slate-900 dark:text-white truncate">{res.label}</span>
                    <span className="text-slate-400 shrink-0">{res.category}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Utilities */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 dark:text-slate-400">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.notificationId}
                          type="button"
                          onClick={() => {
                            void markNotificationRead(n.notificationId);
                            if (n.link) go(n.link);
                          }}
                          className={`w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                            !n.read ? 'bg-blue-500/5' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{n.title}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">{n.read ? 'Read' : 'New'}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="min-h-[40px] flex items-center gap-2 pl-1.5 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {user?.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName} className="w-6 h-6 rounded-md object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="w-6 h-6 rounded-md bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">
                    {user?.displayName.slice(0, 1).toUpperCase() || 'U'}
                  </span>
                )}
                <span className="hidden sm:inline text-xs font-medium text-slate-800 dark:text-slate-200 max-w-[110px] truncate">
                  {user?.displayName}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-xl z-50 py-1">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.displayName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => go('/app/settings')}
                    className="w-full px-4 py-2.5 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Account Settings</span>
                  </button>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => go('/admin')}
                      className="w-full px-4 py-2.5 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Admin Console</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void logout().then(() => go('/'))}
                    className="w-full px-4 py-2.5 text-left text-xs text-red-600 dark:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0E1422]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          {[
            { path: '/app', label: 'Home', icon: Home },
            { path: '/app/chat', label: 'Chat', icon: MessageSquare },
            { path: '/app/writer', label: 'Writer', icon: PenTool },
            { path: '/app/support', label: 'Support', icon: LifeBuoy },
          ].map((tab) => {
            const active = baseRoute === tab.path;
            return (
              <button
                key={tab.path}
                type="button"
                onClick={() => go(tab.path)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 ${
                  active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <tab.icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile All-Tools Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0E1422] h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="inline-flex items-center gap-2 font-display font-bold text-slate-900 dark:text-white">
                <BrandLogoMark className="w-6 h-6" />
                <span>NEXORA AI</span>
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const active = baseRoute === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => go(item.path)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium min-h-[44px] ${
                      active
                        ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <item.icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => go('/tools')}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 min-h-[44px]"
              >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                <span>Public Tool Directory</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
