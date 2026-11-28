import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Gift,
  Headphones,
  Home,
  KeyRound,
  LogOut,
  ShieldCheck,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { getRedirectResult, signOut } from 'firebase/auth';
import { BrandLogo } from './components/BrandLogo';
import { apiFetch, setAuthToken } from './lib/api';
import { auth } from './lib/firebase';
import { AdminDashboard } from './pages/AdminDashboard';
import { AuthPages } from './pages/AuthPages';
import {
  FaqPage,
  SupportPage,
  TeamPage,
  WatchAndGroupPage,
} from './pages/CommunityPages';
import { DashboardHome } from './pages/DashboardHome';
import { ProfilePage } from './pages/ProfilePage';
import { BpcPage, ClaimRewardPage, UtilitiesPage } from './pages/ServicesPages';
import { ShowcasePage } from './pages/ShowcasePage';
import { DepositPage, HistoryPage, WithdrawPage } from './pages/WalletPages';
import type {
  AppView,
  ChartPoint,
  LedgerEntry,
  NotificationItem,
  UserProfile,
  WalletAccount,
} from './types';

const DEFAULT_WALLET: WalletAccount = {
  availableBalancePesewas: 0,
  todayBalancePesewas: 0,
  promoCreditPesewas: 100000,
  pendingWithdrawalPesewas: 0,
  withdrawalLimitPesewas: 1000000,
};

export default function App() {
  const [view, setView] = useState<AppView>('showcase');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<WalletAccount>(DEFAULT_WALLET);
  const [recentTransactions, setRecentTransactions] = useState<LedgerEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [chartSeries, setChartSeries] = useState<ChartPoint[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [platformInitialized, setPlatformInitialized] = useState<boolean | null>(null);
  const [requiresInitKey, setRequiresInitKey] = useState(false);
  const [initialReferralCode, setInitialReferralCode] = useState('');

  const loadPublicBootstrap = useCallback(async () => {
    try {
      const [statusRes, settingsRes] = await Promise.all([
        apiFetch<{ initialized: boolean; requiresInitKey: boolean }>(
          '/api/auth/platform-status'
        ),
        apiFetch<{ settings: Record<string, string> }>('/api/public/settings'),
      ]);
      setPlatformInitialized(statusRes.initialized);
      setRequiresInitKey(statusRes.requiresInitKey);
      setSettings(settingsRes.settings);
    } catch {
      // keep resilient defaults
    }
  }, []);

  const loadWalletOverview = useCallback(async () => {
    try {
      const res = await apiFetch<{
        wallet: WalletAccount;
        recentTransactions: LedgerEntry[];
        notifications: NotificationItem[];
        chartSeries: ChartPoint[];
        settings: Record<string, string>;
      }>('/api/wallet/overview');
      setWallet(res.wallet);
      setRecentTransactions(res.recentTransactions);
      setNotifications(res.notifications);
      setChartSeries(res.chartSeries);
      setSettings(res.settings);
    } catch {
      // ignore if signed out
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    const cleanRef = refParam ? refParam.trim().toUpperCase() : '';
    if (cleanRef) {
      setInitialReferralCode(cleanRef);
    }
    void loadPublicBootstrap();

    void (async () => {
      try {
        const redirectResult = await getRedirectResult(auth);
        if (!redirectResult?.user) return;
        const idToken = await redirectResult.user.getIdToken();
        const res = await apiFetch<{ token: string; user: UserProfile }>(
          '/api/auth/firebase-session',
          {
            method: 'POST',
            body: JSON.stringify({ idToken, referralCode: cleanRef }),
          }
        );
        setAuthToken(res.token);
        setUser(res.user);
        setView('home');
        await loadWalletOverview();
      } catch {
        // Ignore silent redirect check failures on initial load
      }
    })();
  }, [loadPublicBootstrap, loadWalletOverview]);

  async function handleAuthenticated(token: string, authedUser: UserProfile) {
    setAuthToken(token);
    setUser(authedUser);
    setView('home');
    await Promise.all([loadPublicBootstrap(), loadWalletOverview()]);
  }

  function handleSignOut() {
    setAuthToken(null);
    setUser(null);
    setWallet(DEFAULT_WALLET);
    setRecentTransactions([]);
    setNotifications([]);
    setView('showcase');
    void signOut(auth).catch(() => {});
  }

  async function handleMarkNotificationsRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  function navigateSafe(nextView: AppView) {
    const publicViews: AppView[] = [
      'showcase',
      'login',
      'register',
      'forgot-password',
      'init-admin',
    ];
    if (!user && !publicViews.includes(nextView)) {
      setView('login');
      return;
    }
    if (nextView === 'admin' && user?.role !== 'admin') {
      setView('home');
      return;
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Unauthenticated gate: visitors NEVER enter the dashboard before login/registration
  if (!user) {
    if (
      view === 'login' ||
      view === 'register' ||
      view === 'forgot-password' ||
      view === 'init-admin'
    ) {
      return (
        <AuthPages
          mode={view}
          platformInitialized={platformInitialized}
          requiresInitKey={requiresInitKey}
          initialReferralCode={initialReferralCode}
          onNavigate={navigateSafe}
          onAuthenticated={(tok, usr) => void handleAuthenticated(tok, usr)}
        />
      );
    }

    return (
      <ShowcasePage
        onNavigate={navigateSafe}
        platformInitialized={platformInitialized}
        settings={settings}
      />
    );
  }

  const bottomTabs: Array<{ id: AppView; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'history', label: 'History', icon: Clock },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'support', label: 'Support', icon: Headphones },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const activeBottomTab: AppView =
    view === 'history' ||
    view === 'team' ||
    view === 'support' ||
    view === 'profile'
      ? view
      : view === 'admin'
        ? 'profile'
        : 'home';

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900">
      <div className="mx-auto flex max-w-7xl">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-200 lg:bg-white lg:p-5">
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => navigateSafe('home')}
              className="text-left"
            >
              <BrandLogo />
            </button>

            <nav className="space-y-1">
              {[
                { id: 'home', label: 'Home', icon: Home },
                { id: 'history', label: 'History', icon: Clock },
                { id: 'team', label: 'Team', icon: Users },
                { id: 'support', label: 'Support', icon: Headphones },
                { id: 'profile', label: 'Profile', icon: User },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeBottomTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateSafe(item.id as AppView)}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#2459E9] text-white'
                        : 'text-slate-600 hover:bg-[#F5F7FB] hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="my-3 border-t border-slate-100 pt-3">
                <p className="px-3.5 pb-1.5 text-[11px] font-semibold text-slate-400">
                  Services
                </p>
                {[
                  { id: 'utilities', label: 'Buy Utilities', icon: Zap },
                  { id: 'bpc', label: 'Buy BPC', icon: KeyRound },
                  { id: 'withdraw', label: 'Withdraw', icon: ArrowUpRight },
                  { id: 'claim', label: '5-Hour Reward', icon: Gift },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = view === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateSafe(item.id as AppView)}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#EEF3FE] font-semibold text-[#2459E9]'
                          : 'text-slate-600 hover:bg-[#F5F7FB] hover:text-slate-900'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => navigateSafe('admin')}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                    view === 'admin'
                      ? 'bg-[#2459E9] text-white'
                      : 'bg-[#EEF3FE] text-[#2459E9] hover:bg-blue-100'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Admin Panel</span>
                </button>
              )}
            </nav>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </aside>

        {/* Main Viewport */}
        <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10 lg:pt-7">
          <div className="mx-auto max-w-5xl">
            {view === 'home' && (
              <DashboardHome
                user={user}
                wallet={wallet}
                recentTransactions={recentTransactions}
                notifications={notifications}
                chartSeries={chartSeries}
                settings={settings}
                onNavigate={navigateSafe}
                onMarkNotificationsRead={handleMarkNotificationsRead}
              />
            )}
            {view === 'deposit' && (
              <DepositPage
                settings={settings}
                onNavigate={navigateSafe}
                onRefreshWallet={loadWalletOverview}
              />
            )}
            {view === 'withdraw' && (
              <WithdrawPage
                wallet={wallet}
                settings={settings}
                onNavigate={navigateSafe}
                onRefreshWallet={loadWalletOverview}
              />
            )}
            {view === 'history' && <HistoryPage />}
            {view === 'bpc' && (
              <BpcPage
                wallet={wallet}
                onNavigate={navigateSafe}
                onRefreshWallet={loadWalletOverview}
              />
            )}
            {view === 'utilities' && (
              <UtilitiesPage
                wallet={wallet}
                onNavigate={navigateSafe}
                onRefreshWallet={loadWalletOverview}
              />
            )}
            {view === 'claim' && (
              <ClaimRewardPage
                onNavigate={navigateSafe}
                onRefreshWallet={loadWalletOverview}
              />
            )}
            {view === 'team' && <TeamPage />}
            {view === 'support' && <SupportPage settings={settings} />}
            {view === 'faq' && <FaqPage onNavigate={navigateSafe} />}
            {view === 'watch' && (
              <WatchAndGroupPage settings={settings} onNavigate={navigateSafe} />
            )}
            {view === 'profile' && (
              <ProfilePage
                user={user}
                settings={settings}
                onNavigate={navigateSafe}
                onUserUpdated={(updated) => setUser(updated)}
                onSignOut={handleSignOut}
              />
            )}
            {view === 'admin' && user.role === 'admin' && (
              <AdminDashboard
                onNavigate={navigateSafe}
                onSettingsUpdated={loadPublicBootstrap}
              />
            )}
          </div>
        </main>
      </div>

      {/* Floating Customer Support Button */}
      {view !== 'support' && (
        <button
          type="button"
          onClick={() => navigateSafe('support')}
          aria-label="Open Customer Support"
          className="fixed bottom-20 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#2459E9] text-white shadow-lg shadow-blue-900/25 hover:bg-[#1B46C2] transition-transform active:scale-95 lg:bottom-6 lg:right-6"
        >
          <Headphones className="h-5 w-5" />
        </button>
      )}

      {/* Mobile Fixed 5-Tab Bottom Navigation */}
      <nav
        aria-label="Primary Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center">
          {bottomTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeBottomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateSafe(tab.id)}
                className={`flex h-full flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#2459E9]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-semibold tracking-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
