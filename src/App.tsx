import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AppLayout } from './components/AppLayout.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { PublicLayout } from './components/PublicLayout.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthPages } from './pages/AuthPages.tsx';
import { PublicPages } from './pages/PublicPages.tsx';

// Lazy-load heavy studio & admin chunks for performance
const DashboardHome = lazy(() => import('./pages/DashboardHome.tsx').then((m) => ({ default: m.DashboardHome })));
const ChatStudio = lazy(() => import('./pages/ChatStudio.tsx').then((m) => ({ default: m.ChatStudio })));
const WriterStudio = lazy(() => import('./pages/WriterStudio.tsx').then((m) => ({ default: m.WriterStudio })));
const StudyStudio = lazy(() => import('./pages/StudyStudio.tsx').then((m) => ({ default: m.StudyStudio })));
const PhotoStudio = lazy(() => import('./pages/PhotoStudio.tsx').then((m) => ({ default: m.PhotoStudio })));
const VideoStudio = lazy(() => import('./pages/VideoStudio.tsx').then((m) => ({ default: m.VideoStudio })));
const ProductivityStudio = lazy(() => import('./pages/ProductivityStudio.tsx').then((m) => ({ default: m.ProductivityStudio })));
const SavedProjectsPage = lazy(() => import('./pages/ProjectsAndSettings.tsx').then((m) => ({ default: m.SavedProjectsPage })));
const AccountSettingsPage = lazy(() => import('./pages/ProjectsAndSettings.tsx').then((m) => ({ default: m.AccountSettingsPage })));
const SupportCenter = lazy(() => import('./pages/SupportCenter.tsx').then((m) => ({ default: m.SupportCenter })));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.tsx').then((m) => ({ default: m.AdminDashboard })));

const PUBLIC_PATHS = new Set([
  '/',
  '/features',
  '/tools',
  '/pricing',
  '/about',
  '/contact',
  '/help',
  '/privacy',
  '/terms',
  '/login',
  '/register',
  '/forgot-password',
]);

const LoadingFallback: React.FC = () => (
  <div className="min-h-[320px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
    Loading workspace...
  </div>
);

function NexoraRouter() {
  const { user, loading } = useAuth();
  const [fullPath, setFullPath] = useState<string>(() => window.location.pathname + window.location.search);

  useEffect(() => {
    const onPop = () => setFullPath(window.location.pathname + window.location.search);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === fullPath) return;
    window.history.pushState({}, '', to);
    setFullPath(to);
    window.scrollTo({ top: 0 });
  }, [fullPath]);

  const [pathname, search] = fullPath.split('?');
  const params = new URLSearchParams(search || '');
  const cleanPath = pathname || '/';

  // Auth routes
  if (cleanPath === '/login' || cleanPath === '/register' || cleanPath === '/forgot-password') {
    if (!loading && user) {
      return (
        <AppLayout currentPath="/app" onNavigate={navigate}>
          <Suspense fallback={<LoadingFallback />}>
            <DashboardHome onNavigate={navigate} />
          </Suspense>
        </AppLayout>
      );
    }
    const mode = cleanPath === '/login' ? 'login' : cleanPath === '/register' ? 'register' : 'forgot';
    return (
      <PublicLayout currentPath={cleanPath} onNavigate={navigate}>
        <AuthPages mode={mode} onNavigate={navigate} />
      </PublicLayout>
    );
  }

  // Protected workspace & admin routes
  if (cleanPath.startsWith('/app') || cleanPath.startsWith('/admin')) {
    if (loading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-500">
          Restoring session...
        </div>
      );
    }
    if (!user) {
      return (
        <PublicLayout currentPath="/login" onNavigate={navigate}>
          <AuthPages mode="login" onNavigate={navigate} />
        </PublicLayout>
      );
    }

    return (
      <AppLayout currentPath={fullPath} onNavigate={navigate}>
        <Suspense fallback={<LoadingFallback />}>
          {cleanPath === '/app' && <DashboardHome onNavigate={navigate} />}
          {cleanPath === '/app/chat' && (
            <ChatStudio initialQuery={params.get('q') || ''} initialConvId={params.get('id') || ''} />
          )}
          {cleanPath === '/app/writer' && <WriterStudio initialToolId={params.get('tool') || undefined} />}
          {cleanPath === '/app/study' && <StudyStudio />}
          {cleanPath === '/app/photo' && <PhotoStudio />}
          {cleanPath === '/app/video' && <VideoStudio />}
          {cleanPath === '/app/productivity' && <ProductivityStudio initialToolId={params.get('tool') || undefined} />}
          {cleanPath === '/app/projects' && <SavedProjectsPage />}
          {cleanPath === '/app/support' && <SupportCenter />}
          {cleanPath === '/app/settings' && <AccountSettingsPage onNavigate={navigate} />}
          {cleanPath === '/admin' && <AdminDashboard />}
        </Suspense>
      </AppLayout>
    );
  }

  // Public website routes
  const resolvedPublic = PUBLIC_PATHS.has(cleanPath) ? cleanPath : '/';
  return (
    <PublicLayout currentPath={resolvedPublic} onNavigate={navigate}>
      <PublicPages path={resolvedPublic} onNavigate={navigate} />
    </PublicLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <NexoraRouter />
          <OfflineIndicator />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
