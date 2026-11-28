import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  formatDateTime,
  formatGhs,
  type AppView,
  type FaqItem,
  type RewardConfigData,
} from '../types';

type AdminTab =
  | 'overview'
  | 'users'
  | 'finance'
  | 'bpc_utils'
  | 'rewards'
  | 'support_faq'
  | 'settings';

interface AdminUserRow {
  id: number;
  accountId: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  availableBalancePesewas: number | null;
  promoCreditPesewas: number | null;
  withdrawalLimitPesewas: number | null;
  createdAt: string;
}

interface AdminDepositRow {
  id: number;
  reference: string;
  amountPesewas: number;
  provider: string;
  payerIdentifier: string;
  status: string;
  createdAt: string;
  userFullName: string;
  userUsername: string;
}

interface AdminWithdrawalRow {
  id: number;
  reference: string;
  provider: string;
  accountHolderName: string;
  accountNumber: string;
  amountPesewas: number;
  status: string;
  createdAt: string;
  userFullName: string;
  userUsername: string;
}

interface AdminBpcOrderRow {
  id: number;
  reference: string;
  quantity: number;
  totalAmountPesewas: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  providerReference?: string | null;
  userFullName: string;
  userUsername: string;
}

interface AdminUtilityRow {
  id: number;
  reference: string;
  category: string;
  provider: string;
  customerNumber: string;
  packageName: string;
  amountPesewas: number;
  status: string;
  userUsername: string;
}

interface AdminTicketRow {
  id: number;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  userFullName: string;
  userUsername: string;
  messages: Array<{ id: number; senderRole: string; message: string; createdAt: string }>;
}

export function AdminDashboard({
  onNavigate,
  onSettingsUpdated,
}: {
  onNavigate: (view: AppView) => void;
  onSettingsUpdated: () => Promise<void>;
}) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Overview
  const [stats, setStats] = useState<Record<string, number>>({});
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: number; action: string; targetId: string; details: string; createdAt: string }>
  >([]);

  // Users
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [adjUserId, setAdjUserId] = useState<number | null>(null);
  const [adjDirection, setAdjDirection] = useState<'credit' | 'debit'>('credit');
  const [adjAmountGhs, setAdjAmountGhs] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [issuedResetInfo, setIssuedResetInfo] = useState('');

  // Finance
  const [deposits, setDeposits] = useState<AdminDepositRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRow[]>([]);

  // BPC & Utilities
  const [bpcInventory, setBpcInventory] = useState<
    Array<{ id: number; code: string; batchLabel: string; status: string }>
  >([]);
  const [bpcOrders, setBpcOrders] = useState<AdminBpcOrderRow[]>([]);
  const [utilities, setUtilities] = useState<AdminUtilityRow[]>([]);
  const [bpcCodesText, setBpcCodesText] = useState('');
  const [bpcGenCount, setBpcGenCount] = useState('10');

  // Rewards & Referrals
  const [rewardCfg, setRewardCfg] = useState<RewardConfigData | null>(null);
  const [rewardClaims, setRewardClaims] = useState<
    Array<{
      id: number;
      reference: string;
      amountPesewas: number;
      createdAt: string;
      userUsername: string;
    }>
  >([]);
  const [referrals, setReferrals] = useState<
    Array<{ id: number; level: number; memberName: string; memberUsername: string; createdAt: string }>
  >([]);
  const [poolGhsInput, setPoolGhsInput] = useState('50000');
  const [rewardGhsInput, setRewardGhsInput] = useState('200');
  const [intervalInput, setIntervalInput] = useState('5');

  // Support & FAQs & Notifications
  const [tickets, setTickets] = useState<AdminTicketRow[]>([]);
  const [ticketReply, setTicketReply] = useState<Record<number, string>>({});
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqCat, setFaqCat] = useState('Registration');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');

  // Settings
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});

  async function loadTabData(targetTab: AdminTab) {
    setLoading(true);
    setError('');
    try {
      if (targetTab === 'overview') {
        const res = await apiFetch<{
          stats: Record<string, number>;
          auditLogs: typeof auditLogs;
        }>('/api/admin/overview');
        setStats(res.stats);
        setAuditLogs(res.auditLogs);
      } else if (targetTab === 'users') {
        const res = await apiFetch<{ users: AdminUserRow[] }>('/api/admin/users');
        setUsers(res.users);
      } else if (targetTab === 'finance') {
        const [dRes, wRes] = await Promise.all([
          apiFetch<{ deposits: AdminDepositRow[] }>('/api/admin/deposits'),
          apiFetch<{ withdrawals: AdminWithdrawalRow[] }>('/api/admin/withdrawals'),
        ]);
        setDeposits(dRes.deposits);
        setWithdrawals(wRes.withdrawals);
      } else if (targetTab === 'bpc_utils') {
        const [bRes, uRes] = await Promise.all([
          apiFetch<{ inventory: typeof bpcInventory; orders: AdminBpcOrderRow[] }>('/api/admin/bpc'),
          apiFetch<{ utilities: AdminUtilityRow[] }>('/api/admin/utilities'),
        ]);
        setBpcInventory(bRes.inventory);
        setBpcOrders(bRes.orders);
        setUtilities(uRes.utilities);
      } else if (targetTab === 'rewards') {
        const [rRes, refRes] = await Promise.all([
          apiFetch<{ config: RewardConfigData; claims: typeof rewardClaims }>('/api/admin/rewards'),
          apiFetch<{ referrals: typeof referrals }>('/api/admin/referrals'),
        ]);
        setRewardCfg(rRes.config);
        setRewardClaims(rRes.claims);
        setReferrals(refRes.referrals);
        if (rRes.config) {
          setPoolGhsInput(String(rRes.config.fundingPoolPesewas / 100));
          setRewardGhsInput(String(rRes.config.rewardAmountPesewas / 100));
          setIntervalInput(String(rRes.config.intervalHours));
        }
      } else if (targetTab === 'support_faq') {
        const [sRes, fRes] = await Promise.all([
          apiFetch<{ tickets: AdminTicketRow[] }>('/api/admin/support'),
          apiFetch<{ faqs: FaqItem[] }>('/api/public/faqs'),
        ]);
        setTickets(sRes.tickets);
        setFaqs(fRes.faqs);
      } else if (targetTab === 'settings') {
        const res = await apiFetch<{ settings: Record<string, string> }>('/api/admin/settings');
        setSettingsForm(res.settings);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTabData(tab);
  }, [tab]);

  async function handleToggleUserStatus(u: AdminUserRow) {
    try {
      const nextStatus = u.status === 'active' ? 'suspended' : 'active';
      await apiFetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(`Updated @${u.username} to ${nextStatus}.`);
      await loadTabData('users');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  async function handleIssueResetCode(u: AdminUserRow) {
    try {
      const res = await apiFetch<{ resetCode: string }>(`/api/admin/users/${u.id}/issue-reset-code`, {
        method: 'POST',
      });
      setIssuedResetInfo(`Reset code for @${u.username}: ${res.resetCode} (valid 30 mins)`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to issue code.');
    }
  }

  async function handleLedgerAdjust(e: FormEvent) {
    e.preventDefault();
    if (!adjUserId) return;
    try {
      const res = await apiFetch<{ reference: string }>(
        `/api/admin/users/${adjUserId}/wallet-adjustment`,
        {
          method: 'POST',
          body: JSON.stringify({
            direction: adjDirection,
            amountGhs: Number(adjAmountGhs),
            reason: adjReason,
          }),
        }
      );
      setNotice(`Wallet adjusted (${res.reference}).`);
      setAdjUserId(null);
      setAdjAmountGhs('');
      setAdjReason('');
      await loadTabData('users');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Adjustment failed.');
    }
  }

  async function handleDepositAction(id: number, action: 'verify' | 'reject') {
    try {
      await apiFetch(`/api/admin/deposits/${id}/${action}`, { method: 'POST', body: '{}' });
      setNotice(`Deposit #${id} ${action === 'verify' ? 'verified and credited' : 'rejected'}.`);
      await loadTabData('finance');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Deposit update failed.');
    }
  }

  async function handleWithdrawalAction(id: number, status: 'approved' | 'completed' | 'rejected') {
    try {
      await apiFetch(`/api/admin/withdrawals/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setNotice(`Withdrawal #${id} updated to ${status}.`);
      await loadTabData('finance');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Withdrawal update failed.');
    }
  }

  async function handleAddBpcInventory(mode: 'manual' | 'generate') {
    try {
      const res = await apiFetch<{ added: number }>('/api/admin/bpc/inventory', {
        method: 'POST',
        body: JSON.stringify(
          mode === 'manual'
            ? { codesText: bpcCodesText, batchLabel: 'Manual Entry' }
            : { generateCount: Number(bpcGenCount), batchLabel: 'Verified Batch' }
        ),
      });
      setNotice(`Added ${res.added} BPC code(s) to inventory.`);
      setBpcCodesText('');
      await loadTabData('bpc_utils');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add BPC codes.');
    }
  }

  async function handleFulfillBpc(id: number) {
    try {
      await apiFetch(`/api/admin/bpc/orders/${id}/fulfill`, { method: 'POST' });
      setNotice(`BPC Order #${id} confirmed and codes issued.`);
      await loadTabData('bpc_utils');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Fulfillment failed.');
    }
  }

  async function handleProcessUtility(id: number, status: 'successful' | 'failed') {
    try {
      await apiFetch(`/api/admin/utilities/${id}/process`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setNotice(`Utility #${id} marked ${status}.`);
      await loadTabData('bpc_utils');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Utility processing failed.');
    }
  }

  async function handleUpdateRewardConfig(patch: Record<string, unknown>) {
    try {
      const res = await apiFetch<{ config: RewardConfigData }>('/api/admin/rewards/config', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setRewardCfg(res.config);
      setNotice('Reward programme settings updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update reward config.');
    }
  }

  async function handleReplyTicket(ticketId: number, status = 'in_progress') {
    const message = (ticketReply[ticketId] || '').trim();
    if (!message) return;
    try {
      await apiFetch(`/api/admin/support/${ticketId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message, status }),
      });
      setTicketReply((prev) => ({ ...prev, [ticketId]: '' }));
      setNotice('Support reply sent.');
      await loadTabData('support_faq');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Reply failed.');
    }
  }

  async function handleCreateFaq(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/faqs', {
        method: 'POST',
        body: JSON.stringify({ question: faqQ, answer: faqA, category: faqCat }),
      });
      setFaqQ('');
      setFaqA('');
      setNotice('FAQ entry published.');
      await loadTabData('support_faq');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add FAQ.');
    }
  }

  async function handleDeleteFaq(id: number) {
    try {
      await apiFetch(`/api/admin/faqs/${id}`, { method: 'DELETE' });
      await loadTabData('support_faq');
    } catch {
      // ignore
    }
  }

  async function handleBroadcastNotif(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/notifications', {
        method: 'POST',
        body: JSON.stringify({ title: notifTitle, body: notifBody }),
      });
      setNotifTitle('');
      setNotifBody('');
      setNotice('Broadcast notification sent to all users.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send notification.');
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ settings: Record<string, string> }>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ settings: settingsForm }),
      });
      setSettingsForm(res.settings);
      await onSettingsUpdated();
      setNotice('Platform settings saved across CARDNET PAY.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users & Ledger' },
    { id: 'finance', label: 'Deposits & Withdrawals' },
    { id: 'bpc_utils', label: 'BPC & Utilities' },
    { id: 'rewards', label: 'Rewards & Team' },
    { id: 'support_faq', label: 'Support & FAQs' },
    { id: 'settings', label: 'Settings & Channels' },
  ];

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#2459E9] p-5 text-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 hover:bg-white/25"
            aria-label="Back to Profile"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2 text-xs text-blue-100">
              <ShieldCheck className="h-4 w-4" />
              <span>Verified Administrator Console</span>
            </div>
            <h1 className="font-display text-lg font-bold">CARDNET PAY Admin Control Center</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadTabData(tab)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-xs font-semibold text-white hover:bg-white/25"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Admin Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setNotice('');
              setTab(t.id);
            }}
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'bg-[#2459E9] text-white'
                : 'text-slate-600 hover:bg-[#F5F7FB] hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Users</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {stats.totalUsers || 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Available GHS</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#2459E9] tabular-nums">
                {formatGhs(stats.totalAvailablePesewas)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Pending Deposits / Withdrawals</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {stats.pendingDeposits || 0} / {stats.pendingWithdrawals || 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">BPC Stock / Open Tickets</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {stats.availableBpc || 0} / {stats.openTickets || 0}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">
              Admin Activity &amp; Audit Logs
            </h2>
            <div className="mt-4 divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-3 text-xs">
                  <div className="flex justify-between gap-2 font-semibold text-slate-900">
                    <span>
                      {log.action} · <span className="font-mono">{log.targetId}</span>
                    </span>
                    <span className="text-slate-400">{formatDateTime(log.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-slate-600">{log.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Filter users by name, username, or email..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
            />
            {issuedResetInfo && (
              <p className="mt-2 rounded-lg bg-[#EEF3FE] px-3 py-2 font-mono text-xs text-[#2459E9]">
                {issuedResetInfo}
              </p>
            )}
          </div>

          {adjUserId && (
            <form
              onSubmit={handleLedgerAdjust}
              className="rounded-2xl border border-blue-200 bg-[#EEF3FE] p-4 space-y-3"
            >
              <p className="text-sm font-bold text-slate-900">
                Wallet Ledger Adjustment (User #{adjUserId})
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={adjDirection}
                  onChange={(e) => setAdjDirection(e.target.value as 'credit' | 'debit')}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="credit">Credit Available GHS (+)</option>
                  <option value="debit">Debit Available GHS (-)</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={adjAmountGhs}
                  onChange={(e) => setAdjAmountGhs(e.target.value)}
                  placeholder="Amount (₵)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                />
                <input
                  type="text"
                  required
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Audit reason"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded-xl bg-[#2459E9] px-4 py-2 text-xs font-semibold text-white"
                >
                  Apply Ledger Entry
                </button>
                <button
                  type="button"
                  onClick={() => setAdjUserId(null)}
                  className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {u.fullName} (@{u.username}) ·{' '}
                    <span className="uppercase text-xs text-[#2459E9]">{u.role}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {u.email} · {u.phone} · ID: <span className="font-mono">{u.accountId}</span>
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-700 tabular-nums">
                    Available: {formatGhs(u.availableBalancePesewas)} · Promo:{' '}
                    {formatGhs(u.promoCreditPesewas)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjUserId(u.id)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#2459E9]"
                  >
                    Adjust Wallet
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleIssueResetCode(u)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#2459E9]"
                  >
                    Reset Code
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleUserStatus(u)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                      u.status === 'active'
                        ? 'bg-red-600 hover:bg-red-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {u.status === 'active' ? 'Suspend' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'finance' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Deposits Queue</h2>
            <div className="mt-4 space-y-3">
              {deposits.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3.5">
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {d.userFullName} (@{d.userUsername})
                      </p>
                      <p className="text-xs text-slate-600">
                        {d.provider} · {d.payerIdentifier}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">{d.reference}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold tabular-nums">
                        {formatGhs(d.amountPesewas)}
                      </p>
                      <p className="text-xs font-semibold capitalize text-[#2459E9]">{d.status}</p>
                    </div>
                  </div>
                  {d.status === 'pending' && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDepositAction(d.id, 'verify')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Verify &amp; Credit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDepositAction(d.id, 'reject')}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">
              Withdrawals Queue
            </h2>
            <div className="mt-4 space-y-3">
              {withdrawals.map((w) => (
                <div key={w.id} className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3.5">
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {w.userFullName} (@{w.userUsername})
                      </p>
                      <p className="text-xs text-slate-600">
                        {w.provider} · {w.accountHolderName} ({w.accountNumber})
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">{w.reference}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold tabular-nums">
                        {formatGhs(w.amountPesewas)}
                      </p>
                      <p className="text-xs font-semibold capitalize text-[#2459E9]">{w.status}</p>
                    </div>
                  </div>
                  {(w.status === 'pending' || w.status === 'approved') && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {w.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleWithdrawalAction(w.id, 'approved')}
                          className="rounded-lg bg-[#2459E9] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleWithdrawalAction(w.id, 'completed')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleWithdrawalAction(w.id, 'rejected')}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Reject &amp; Refund
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'bpc_utils' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900">
                BPC Inventory Management ({bpcInventory.filter((i) => i.status === 'available').length}{' '}
                available)
              </h2>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={bpcGenCount}
                  onChange={(e) => setBpcGenCount(e.target.value)}
                  className="w-24 rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handleAddBpcInventory('generate')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2459E9] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  <span>Generate BPC Batch</span>
                </button>
              </div>
              <div>
                <textarea
                  rows={3}
                  value={bpcCodesText}
                  onChange={(e) => setBpcCodesText(e.target.value)}
                  placeholder="Or paste custom BPC codes separated by comma or newline"
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleAddBpcInventory('manual')}
                  className="mt-2 rounded-xl border border-[#2459E9] px-4 py-2 text-xs font-semibold text-[#2459E9]"
                >
                  Add Custom Codes
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-bold text-slate-900">BPC Orders</h2>
              <div className="mt-3 space-y-3">
                {bpcOrders.map((o) => (
                  <div key={o.id} className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3">
                    <div className="flex justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">
                          {o.reference} · @{o.userUsername}
                        </p>
                        <p className="text-slate-600">
                          {o.quantity}x · {o.paymentMethod} {o.providerReference ? `(${o.providerReference})` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold">{formatGhs(o.totalAmountPesewas)}</p>
                        <p className="capitalize text-[#2459E9]">{o.orderStatus}</p>
                      </div>
                    </div>
                    {o.orderStatus !== 'fulfilled' && (
                      <button
                        type="button"
                        onClick={() => void handleFulfillBpc(o.id)}
                        className="mt-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Confirm Payment &amp; Issue Codes
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">
              Utility Transactions Settlement
            </h2>
            <div className="mt-4 space-y-3">
              {utilities.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F5F7FB] p-3.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {u.packageName} · @{u.userUsername} · {u.customerNumber}
                    </p>
                    <p className="font-mono text-slate-500">{u.reference}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold">{formatGhs(u.amountPesewas)}</span>
                    <span className="font-semibold capitalize text-[#2459E9]">{u.status}</span>
                    {u.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleProcessUtility(u.id, 'successful')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleProcessUtility(u.id, 'failed')}
                          className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white"
                        >
                          Fail &amp; Refund
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'rewards' && rewardCfg && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              5-Hour Reward Pool &amp; Eligibility
            </h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  void handleUpdateRewardConfig({ isEnabled: !rewardCfg.isEnabled })
                }
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                  rewardCfg.isEnabled ? 'bg-emerald-600' : 'bg-slate-600'
                }`}
              >
                {rewardCfg.isEnabled ? 'Programme Enabled' : 'Programme Paused'}
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleUpdateRewardConfig({ isFunded: !rewardCfg.isFunded })
                }
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                  rewardCfg.isFunded ? 'bg-[#2459E9]' : 'bg-amber-600'
                }`}
              >
                {rewardCfg.isFunded ? 'Pool Funded' : 'Mark Unfunded'}
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleUpdateRewardConfig({
                    requireVerifiedDeposit: !rewardCfg.requireVerifiedDeposit,
                  })
                }
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Require Deposit: {rewardCfg.requireVerifiedDeposit ? 'Yes' : 'No'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600">Pool (₵)</label>
                <input
                  type="number"
                  value={poolGhsInput}
                  onChange={(e) => setPoolGhsInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600">Reward (₵)</label>
                <input
                  type="number"
                  value={rewardGhsInput}
                  onChange={(e) => setRewardGhsInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600">Hours</label>
                <input
                  type="number"
                  value={intervalInput}
                  onChange={(e) => setIntervalInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleUpdateRewardConfig({
                  fundingPoolGhs: Number(poolGhsInput),
                  rewardAmountGhs: Number(rewardGhsInput),
                  intervalHours: Number(intervalInput),
                })
              }
              className="rounded-xl bg-[#2459E9] px-4 py-2.5 text-xs font-semibold text-white"
            >
              Save Reward Funding &amp; Rates
            </button>

            <h3 className="pt-3 font-display text-sm font-bold text-slate-900">
              Recent 5-Hour Claims ({rewardClaims.length})
            </h3>
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {rewardClaims.map((c) => (
                <div key={c.id} className="flex justify-between text-xs border-b border-slate-100 pb-2">
                  <span>
                    @{c.userUsername} · <span className="font-mono">{c.reference}</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-700">
                    {formatGhs(c.amountPesewas)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">
              3-Level Referral Relationships ({referrals.length})
            </h2>
            <div className="mt-4 max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {referrals.map((r) => (
                <div key={r.id} className="flex justify-between py-2.5 text-xs">
                  <span>
                    {r.memberName} (@{r.memberUsername})
                  </span>
                  <span className="font-semibold text-[#2459E9]">Level {r.level}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'support_faq' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-bold text-slate-900">Support Tickets</h2>
              <div className="mt-3 space-y-3">
                {tickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3.5 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>
                        {t.subject} (@{t.userUsername})
                      </span>
                      <span className="capitalize text-[#2459E9]">{t.status}</span>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {t.messages.map((m) => (
                        <p key={m.id} className="rounded bg-white p-2">
                          <strong>{m.senderRole}:</strong> {m.message}
                        </p>
                      ))}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={ticketReply[t.id] || ''}
                        onChange={(e) =>
                          setTicketReply((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        placeholder="Write admin reply..."
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                      />
                      <button
                        type="button"
                        onClick={() => void handleReplyTicket(t.id, 'resolved')}
                        className="rounded-lg bg-[#2459E9] px-3 py-1.5 font-semibold text-white"
                      >
                        Reply &amp; Resolve
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-5">
              <form
                onSubmit={handleBroadcastNotif}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <h2 className="font-display text-base font-bold text-slate-900">
                  Broadcast Notification
                </h2>
                <input
                  type="text"
                  required
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="Notification title"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  required
                  value={notifBody}
                  onChange={(e) => setNotifBody(e.target.value)}
                  placeholder="Broadcast message to all users..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#2459E9] px-4 py-2 text-xs font-semibold text-white"
                >
                  Send Broadcast
                </button>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-slate-900">Manage FAQs</h2>
                <form onSubmit={handleCreateFaq} className="space-y-2.5">
                  <input
                    type="text"
                    required
                    value={faqCat}
                    onChange={(e) => setFaqCat(e.target.value)}
                    placeholder="Category"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={faqQ}
                    onChange={(e) => setFaqQ(e.target.value)}
                    placeholder="FAQ question"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <textarea
                    rows={2}
                    required
                    value={faqA}
                    onChange={(e) => setFaqA(e.target.value)}
                    placeholder="FAQ answer"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#2459E9] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Add FAQ
                  </button>
                </form>

                <div className="max-h-56 space-y-2 overflow-y-auto pt-2">
                  {faqs.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-start justify-between gap-2 rounded-xl bg-[#F5F7FB] p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{f.question}</p>
                        <p className="text-slate-500">{f.category}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteFaq(f.id)}
                        className="text-red-600 hover:text-red-800"
                        aria-label="Delete FAQ"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <h2 className="font-display text-base font-bold text-slate-900">
            Admin-Controlled Bank Account, Channels &amp; Platform Settings
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { key: 'bank_name', label: 'Settlement Bank Name' },
              { key: 'bank_account_name', label: 'Bank Account Name' },
              { key: 'bank_account_number', label: 'Bank Account Number' },
              { key: 'momo_provider', label: 'MoMo Merchant Network' },
              { key: 'momo_merchant_name', label: 'MoMo Merchant Name' },
              { key: 'momo_number', label: 'MoMo Merchant Number' },
              { key: 'telegram_url', label: 'Official Telegram Link' },
              { key: 'whatsapp_url', label: 'WhatsApp Chat Link' },
              { key: 'apk_download_url', label: 'APK / App Download URL' },
              { key: 'support_email', label: 'Support Email' },
              { key: 'support_phone', label: 'Support Phone' },
              { key: 'bpc_price_pesewas', label: 'BPC Unit Price (Pesewas, 30000 = ₵300)' },
              { key: 'min_withdrawal_pesewas', label: 'Min Withdrawal (Pesewas)' },
              { key: 'max_withdrawal_pesewas', label: 'Max Withdrawal (Pesewas)' },
            ].map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-medium text-slate-700">{field.label}</label>
                <input
                  type="text"
                  value={settingsForm[field.key] || ''}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#2459E9] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Welcome Promotional Credit Conditions
            </label>
            <textarea
              rows={2}
              value={settingsForm.promo_conditions || ''}
              onChange={(e) =>
                setSettingsForm((prev) => ({ ...prev, promo_conditions: e.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#2459E9] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2459E9] px-6 text-sm font-semibold text-white hover:bg-[#1B46C2]"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Save Platform Settings</span>
          </button>
        </form>
      )}
    </div>
  );
}
