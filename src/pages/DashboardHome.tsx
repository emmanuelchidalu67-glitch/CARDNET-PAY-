import { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpRight,
  Bell,
  Clock,
  Eye,
  EyeOff,
  Gift,
  HelpCircle,
  KeyRound,
  MessageSquare,
  PlayCircle,
  RefreshCw,
  ShieldAlert,
  Users,
  Zap,
  X,
} from 'lucide-react';
import { AnimatedBalance } from '../components/AnimatedBalance';
import { VolumeChart } from '../components/VolumeChart';
import {
  formatDateTime,
  formatGhs,
  type AppView,
  type ChartPoint,
  type LedgerEntry,
  type NotificationItem,
  type UserProfile,
  type WalletAccount,
} from '../types';

interface DashboardHomeProps {
  user: UserProfile;
  wallet: WalletAccount;
  recentTransactions: LedgerEntry[];
  notifications: NotificationItem[];
  chartSeries: ChartPoint[];
  settings: Record<string, string>;
  onNavigate: (view: AppView) => void;
  onMarkNotificationsRead: () => Promise<void>;
}

export function DashboardHome({
  user,
  wallet,
  recentTransactions,
  notifications,
  chartSeries,
  settings,
  onNavigate,
  onMarkNotificationsRead,
}: DashboardHomeProps) {
  const [hideBalances, setHideBalances] = useState(false);
  const [showNotifPanel, setShowNotifPanel] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const initials = `${user.firstName?.[0] || 'C'}${user.lastName?.[0] || 'P'}`.toUpperCase();

  const shortcuts: Array<{
    id: string;
    label: string;
    subtitle: string;
    icon: typeof KeyRound;
    action: () => void;
  }> = [
    {
      id: 'reset',
      label: 'Reset',
      subtitle: 'Password & security',
      icon: RefreshCw,
      action: () => onNavigate('profile'),
    },
    {
      id: 'buy-bpc',
      label: 'Buy BPC',
      subtitle: `${formatGhs(Number(settings.bpc_price_pesewas || 30000))} / code`,
      icon: KeyRound,
      action: () => onNavigate('bpc'),
    },
    {
      id: 'watch',
      label: 'Watch',
      subtitle: 'Platform guide',
      icon: PlayCircle,
      action: () => onNavigate('watch'),
    },
    {
      id: 'contact',
      label: 'Contact',
      subtitle: 'Live help desk',
      icon: MessageSquare,
      action: () => onNavigate('support'),
    },
    {
      id: 'group',
      label: 'Group',
      subtitle: 'Telegram & WhatsApp',
      icon: Users,
      action: () => onNavigate('watch'),
    },
    {
      id: 'faq',
      label: 'FAQ',
      subtitle: 'Answers & terms',
      icon: HelpCircle,
      action: () => onNavigate('faq'),
    },
    {
      id: 'withdraw',
      label: 'Withdraw',
      subtitle: 'Bank & MoMo',
      icon: ArrowUpRight,
      action: () => onNavigate('withdraw'),
    },
    {
      id: 'utilities',
      label: 'Utilities',
      subtitle: 'Airtime, ECG, TV',
      icon: Zap,
      action: () => onNavigate('utilities'),
    },
    {
      id: 'claim',
      label: 'Claim reward',
      subtitle: '5-hour timer',
      icon: Gift,
      action: () => onNavigate('claim'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Royal Blue Profile Header + Balance Card */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#2459E9] via-[#1E50D8] to-[#163EB0] p-5 text-white shadow-lg shadow-blue-900/15 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 font-display text-base font-bold text-white">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-2xl object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-blue-100">Welcome back</p>
              <h1 className="truncate font-display text-lg font-bold text-white sm:text-xl">
                {user.fullName}
              </h1>
              <p className="truncate text-xs text-blue-100/90">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowNotifPanel(true)}
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white hover:bg-white/25 transition-colors"
            aria-label="Open notifications"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 font-mono text-[10px] font-bold text-[#2459E9]">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        {/* Balance Card Inside Header */}
        <div className="mt-6 rounded-2xl bg-white/12 p-5 backdrop-blur-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-blue-100">
                  Available Withdrawable Balance
                </span>
                <button
                  type="button"
                  onClick={() => setHideBalances((v) => !v)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors"
                  aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                >
                  {hideBalances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
                <AnimatedBalance
                  pesewas={wallet.availableBalancePesewas}
                  hidden={hideBalances}
                />
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs text-blue-100">Today Balance</p>
              <p className="mt-0.5 font-display text-lg font-semibold tabular-nums">
                <AnimatedBalance
                  pesewas={wallet.todayBalancePesewas}
                  hidden={hideBalances}
                  maskedText="₵ ••••"
                />
              </p>
              <p className="mt-1 text-[11px] text-blue-100 tabular-nums">
                Daily Withdrawal Limit: {formatGhs(wallet.withdrawalLimitPesewas)}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 rounded-full bg-white/12 p-1.5 sm:inline-grid sm:min-w-[330px]">
            <button
              type="button"
              onClick={() => onNavigate('deposit')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white pl-2 pr-4 py-1.5 text-sm font-semibold text-[#2459E9] shadow-xs hover:bg-blue-50 transition-colors whitespace-nowrap"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF3FE] text-[#2459E9]">
                <ArrowDownToLine className="h-3.5 w-3.5" />
              </span>
              <span>Deposit</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('withdraw')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white/15 pl-2 pr-4 py-1.5 text-sm font-semibold text-white hover:bg-white/25 transition-colors whitespace-nowrap"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-white">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
              <span>Withdraw</span>
            </button>
          </div>
          {wallet.pendingWithdrawalPesewas > 0 && (
            <p className="mt-2.5 text-xs text-blue-100 tabular-nums">
              Pending Payout: {formatGhs(wallet.pendingWithdrawalPesewas)}
            </p>
          )}
        </div>
      </section>

      {/* Welcome Promotional Credit Card */}
      <section className="rounded-2xl border border-blue-200/80 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#2459E9]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Welcome Promotional Credit · Non-Withdrawable</span>
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
              <AnimatedBalance
                pesewas={wallet.promoCreditPesewas}
                hidden={hideBalances}
              />
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {settings.promo_conditions ||
                'This ₵1,000.00 promotional credit is an introductory bonus. It cannot be withdrawn, transferred, or used to pay for utilities or BPC codes.'}
            </p>
          </div>
          <div className="text-xs font-medium text-slate-500">
            Status: Restricted Promo Ledger
          </div>
        </div>
      </section>

      {/* 9 Dashboard Shortcuts */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Quick Services
          </h2>
          <span className="text-xs text-slate-500">9 Actions</span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-9">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className="group flex flex-col items-center justify-start rounded-2xl p-2 text-center hover:bg-[#F5F7FB] transition-colors"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-blue-100 bg-[#EEF3FE] text-[#2459E9] shadow-xs group-hover:border-[#2459E9] group-hover:bg-[#2459E9] group-hover:text-white transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="mt-2 text-xs font-semibold text-slate-900 whitespace-nowrap">
                  {item.label}
                </span>
                <span className="mt-0.5 text-[10px] text-slate-500 line-clamp-1">
                  {item.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Chart + Recent Activity Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <VolumeChart data={chartSeries} />
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Recent Ledger Entries
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-[#2459E9] hover:underline whitespace-nowrap"
            >
              View All
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="mt-6 rounded-xl bg-[#F5F7FB] p-5 text-center">
              <Clock className="mx-auto h-6 w-6 text-slate-400" />
              <p className="mt-2 text-xs font-medium text-slate-700">No ledger entries yet</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Fund your GHS wallet or claim an eligible reward to see activity here.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {recentTransactions.slice(0, 5).map((entry) => {
                const isCredit = entry.direction === 'credit';
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {entry.description}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        <span className="font-mono">{entry.reference}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="capitalize">{entry.status}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          isCredit ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatGhs(entry.amountPesewas)}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {formatDateTime(entry.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Notifications Drawer */}
      {showNotifPanel && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">Notifications</h3>
                <p className="text-xs text-slate-500">{unreadCount} unread updates</p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkNotificationsRead}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#2459E9] hover:bg-[#EEF3FE]"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNotifPanel(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Close notifications"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No notifications yet.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-2xl border p-4 ${
                      n.isRead
                        ? 'border-slate-200 bg-white'
                        : 'border-blue-200 bg-[#EEF3FE]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                      <span className="text-[11px] text-slate-400 capitalize">
                        {n.category}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.body}</p>
                    <p className="mt-2 text-[10px] text-slate-400">
                      {formatDateTime(n.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
