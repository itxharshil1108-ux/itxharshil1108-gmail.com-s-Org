import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AuthView } from './components/AuthView';
import { DashboardLayout } from './components/dashboard/DashboardLayout';
import { LandingPage } from './components/LandingPage';
import { apiFetch, getSessionToken, setSessionToken } from './lib/api';
import { firebaseAuth, signOutFirebase } from './lib/firebase';
import type { QuotaStatus, UserInfo } from './types';

type AppScreen = 'landing' | 'auth' | 'dashboard';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [quota, setQuota] = useState<QuotaStatus>({
    planId: 'free',
    planName: 'Free Plan',
    quotaLimit: 5,
    quotaPeriod: 'daily',
    used: 0,
    remaining: 5,
    maxMcqQuestions: 5,
    maxPdfMb: 5,
  });

  const loadAuthenticatedProfile = useCallback(async (navigateToDashboard = false) => {
    try {
      const bundle = await apiFetch<{ user: UserInfo; quota: QuotaStatus }>('/api/profile');
      setUser(bundle.user);
      setQuota(bundle.quota);
      if (navigateToDashboard) {
        setScreen('dashboard');
      }
    } catch {
      setUser(null);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (fbUser) => {
      if (fbUser || getSessionToken()) {
        loadAuthenticatedProfile(false);
      } else {
        setUser(null);
        setInitializing(false);
      }
    });
    return () => unsubscribe();
  }, [loadAuthenticatedProfile]);

  const handleOpenAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setScreen('auth');
  };

  const handleAuthSuccess = async () => {
    setInitializing(true);
    await loadAuthenticatedProfile(true);
  };

  const handleLogout = async () => {
    setSessionToken(null);
    try {
      await signOutFirebase();
    } catch {
      // Ignore if signed in via email session
    }
    setUser(null);
    setScreen('landing');
  };

  if (initializing) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          Loading StudyMate AI...
        </div>
      </div>
    );
  }

  if (screen === 'auth' && !user) {
    return (
      <AuthView
        initialMode={authMode}
        onBack={() => setScreen('landing')}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  if (screen === 'dashboard' && user) {
    return (
      <DashboardLayout
        user={user}
        quota={quota}
        onQuotaChange={setQuota}
        onUserUpdated={setUser}
        onLogout={handleLogout}
        onBackToHome={() => setScreen('landing')}
      />
    );
  }

  return (
    <LandingPage
      isAuthenticated={Boolean(user)}
      onOpenAuth={handleOpenAuth}
      onGoToDashboard={() => setScreen('dashboard')}
    />
  );
}
