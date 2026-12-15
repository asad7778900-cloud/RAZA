import React, { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { BrandLogoMark } from './BrandMark.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface PublicLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ currentPath, onNavigate, children }) => {
  const { user, bootstrap } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Features', path: '/features' },
    { label: 'AI Tools', path: '/tools' },
    { label: 'Pricing', path: '/pricing' },
    { label: 'Help', path: '/help' },
    { label: 'About', path: '/about' },
  ];

  const go = (path: string) => {
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0B0F19] dark:text-slate-100">
      {bootstrap?.settings.maintenanceMode && (
        <div className="bg-amber-600 text-white text-xs text-center py-2 px-4 font-medium">
          Scheduled maintenance is currently active. Standard AI endpoints may be paused while administrators complete updates.
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B0F19]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              go('/');
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            <BrandLogoMark className="w-7 h-7 shrink-0" />
            <span>NEXORA AI</span>
          </a>

          {/* Zone 2: 5 concise single-line text links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Primary">
            {navItems.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    go(item.path);
                  }}
                  className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                    active
                      ? 'text-slate-900 dark:text-white border-blue-600 dark:border-blue-500'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (+ mobile menu button on small viewports) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => go(user ? '/app' : '/register')}
              className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Get Started'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F19] px-4 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium min-h-[44px] ${
                  currentPath === item.path
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => go(user ? '/app' : '/login')}
                className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                {user ? 'Dashboard' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => go(user ? '/app/chat' : '/register')}
                className="min-h-[44px] rounded-lg bg-blue-600 text-white text-sm font-medium"
              >
                {user ? 'Open Chat' : 'Get Started'}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                <BrandLogoMark className="w-6 h-6" />
                <span>NEXORA AI</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                One Platform. Limitless Creativity. Unified tools for reasoning, writing, study, visual editing, and support.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px]"
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                </button>
                <PWAInstallButton compact />
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-200 mb-3">Platform</h3>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li><button type="button" onClick={() => go('/')} className="hover:text-slate-900 dark:hover:text-white">Home</button></li>
                <li><button type="button" onClick={() => go('/features')} className="hover:text-slate-900 dark:hover:text-white">Features</button></li>
                <li><button type="button" onClick={() => go('/tools')} className="hover:text-slate-900 dark:hover:text-white">AI Tools</button></li>
                <li><button type="button" onClick={() => go('/pricing')} className="hover:text-slate-900 dark:hover:text-white">Pricing</button></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-200 mb-3">Resources</h3>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li><button type="button" onClick={() => go('/about')} className="hover:text-slate-900 dark:hover:text-white">About Us</button></li>
                <li><button type="button" onClick={() => go('/help')} className="hover:text-slate-900 dark:hover:text-white">Help Center</button></li>
                <li><button type="button" onClick={() => go('/contact')} className="hover:text-slate-900 dark:hover:text-white">Contact</button></li>
                <li><button type="button" onClick={() => go('/privacy')} className="hover:text-slate-900 dark:hover:text-white">Privacy Policy</button></li>
                <li><button type="button" onClick={() => go('/terms')} className="hover:text-slate-900 dark:hover:text-white">Terms of Service</button></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-200 mb-3">Account</h3>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li><button type="button" onClick={() => go('/login')} className="hover:text-slate-900 dark:hover:text-white">Sign In</button></li>
                <li><button type="button" onClick={() => go('/register')} className="hover:text-slate-900 dark:hover:text-white">Create Free Account</button></li>
                <li><button type="button" onClick={() => go('/forgot-password')} className="hover:text-slate-900 dark:hover:text-white">Forgot Password</button></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <p>© {new Date().getFullYear()} NEXORA AI. All rights reserved.</p>
            <p>Installable Web & PWA Platform · Android Capacitor Ready</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
