import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Download,
  HelpCircle,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AtmCard, SavedBankCardItem } from '../components/AtmCard';
import { GHANA_BANKS, GHANA_MOMO } from '../data/ghanaBanks';
import { apiFetch } from '../lib/api';
import {
  formatDateTime,
  type AppView,
  type BankAccountCard,
  type UserProfile,
} from '../types';

interface ProfilePageProps {
  user: UserProfile;
  settings: Record<string, string>;
  onNavigate: (view: AppView) => void;
  onUserUpdated: (user: UserProfile) => void;
  onSignOut: () => void;
}

export function ProfilePage({
  user,
  settings,
  onNavigate,
  onUserUpdated,
  onSignOut,
}: ProfilePageProps) {
  const [bankAccounts, setBankAccounts] = useState<BankAccountCard[]>([]);
  const [showAddBank, setShowAddBank] = useState(false);
  const [accountType, setAccountType] = useState<'bank' | 'momo'>('bank');
  const [provider, setProvider] = useState(GHANA_BANKS[0]);
  const [accountHolderName, setAccountHolderName] = useState(user.fullName);
  const [accountNumber, setAccountNumber] = useState('');
  const [isDefault, setIsDefault] = useState(true);

  const [editFirst, setEditFirst] = useState(user.firstName);
  const [editLast, setEditLast] = useState(user.lastName);
  const [editPhone, setEditPhone] = useState(user.phone);
  const [editCountry, setEditCountry] = useState(user.country);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [activeSection, setActiveSection] = useState<'menu' | 'edit' | 'password'>('menu');
  const [loading, setLoading] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadBankAccounts() {
    try {
      const res = await apiFetch<{ accounts: BankAccountCard[] }>('/api/wallet/bank-accounts');
      setBankAccounts(res.accounts);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void loadBankAccounts();
  }, []);

  async function handleAddBank(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await apiFetch('/api/wallet/bank-accounts', {
        method: 'POST',
        body: JSON.stringify({
          accountType,
          provider,
          accountHolderName,
          accountNumber,
          isDefault,
        }),
      });
      setAccountNumber('');
      setShowAddBank(false);
      setSuccess('Payout ATM card added to your profile.');
      await loadBankAccounts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save bank account.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteBank(id: number) {
    try {
      await apiFetch(`/api/wallet/bank-accounts/${id}`, { method: 'DELETE' });
      await loadBankAccounts();
    } catch {
      // ignore
    }
  }

  async function handleUpdateProfile(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await apiFetch<{ user: UserProfile; message: string }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: editFirst,
          lastName: editLast,
          phone: editPhone,
          country: editCountry,
        }),
      });
      onUserUpdated(res.user);
      setSuccess(res.message);
      setActiveSection('menu');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/profile/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      setSuccess(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setActiveSection('menu');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setLoading(false);
    }
  }

  function handleCopyReferral() {
    void navigator.clipboard.writeText(user.referralCode);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1500);
  }

  const initials = `${user.firstName?.[0] || 'C'}${user.lastName?.[0] || 'P'}`.toUpperCase();
  const apkUrl = settings.apk_download_url || '/api/public/app-package';

  const quickLinks: Array<{
    label: string;
    subtitle: string;
    icon: typeof KeyRound;
    onClick: () => void;
    highlight?: boolean;
  }> = [
    {
      label: 'Buy BPC',
      subtitle: 'Purchase ₵300.00 BPC codes',
      icon: KeyRound,
      onClick: () => onNavigate('bpc'),
    },
    {
      label: 'Withdraw',
      subtitle: 'Payout to Ghana Bank or MoMo',
      icon: ArrowUpRight,
      onClick: () => onNavigate('withdraw'),
    },
    {
      label: 'Add Bank Account',
      subtitle: 'Link ATM payout card',
      icon: CreditCard,
      onClick: () => setShowAddBank(true),
    },
    {
      label: 'History',
      subtitle: 'All GHS wallet transactions',
      icon: Clock,
      onClick: () => onNavigate('history'),
    },
    {
      label: 'Team',
      subtitle: '3-level referrals & invite link',
      icon: Users,
      onClick: () => onNavigate('team'),
    },
    {
      label: 'FAQ',
      subtitle: 'Rules, security & guides',
      icon: HelpCircle,
      onClick: () => onNavigate('faq'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Profile Identity Header */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#2459E9] font-display text-xl font-bold text-white">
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
              <h1 className="truncate font-display text-xl font-bold text-slate-900">
                {user.fullName}
              </h1>
              <p className="text-xs text-slate-500">
                @{user.username} · {user.email}
              </p>
              <p className="mt-1 text-xs font-medium text-emerald-700 capitalize">
                Account {user.status} · Role: {user.role}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveSection(activeSection === 'edit' ? 'menu' : 'edit')}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#2459E9]"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveSection(activeSection === 'password' ? 'menu' : 'password')
              }
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#2459E9]"
            >
              Change Password
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-xs sm:grid-cols-4">
          <div>
            <p className="text-slate-500">Account ID</p>
            <p className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
              {user.accountId}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Phone Number</p>
            <p className="mt-1 font-mono font-semibold text-slate-900">{user.phone}</p>
          </div>
          <div>
            <p className="text-slate-500">Country</p>
            <p className="mt-1 font-semibold text-slate-900">{user.country}</p>
          </div>
          <div>
            <p className="text-slate-500">Referral Code</p>
            <button
              type="button"
              onClick={handleCopyReferral}
              className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-[#2459E9]"
            >
              <span>{user.referralCode}</span>
              {copiedRef ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
        {user.createdAt && (
          <p className="mt-3 text-[11px] text-slate-400">
            Registered on {formatDateTime(user.createdAt)}
          </p>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {success}
        </div>
      )}

      {activeSection === 'edit' && (
        <form
          onSubmit={handleUpdateProfile}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-slate-900">Edit Profile</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">First name</label>
              <input
                type="text"
                required
                value={editFirst}
                onChange={(e) => setEditFirst(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Last name</label>
              <input
                type="text"
                required
                value={editLast}
                onChange={(e) => setEditLast(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone (+233)</label>
              <input
                type="text"
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Country</label>
              <input
                type="text"
                required
                value={editCountry}
                onChange={(e) => setEditCountry(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="min-h-[42px] rounded-xl bg-[#2459E9] px-5 text-xs font-semibold text-white"
            >
              Save Changes
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('menu')}
              className="min-h-[42px] rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {activeSection === 'password' && (
        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-slate-900">Change Password</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Confirm Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="min-h-[42px] rounded-xl bg-[#2459E9] px-5 text-xs font-semibold text-white"
            >
              Update Password
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('menu')}
              className="min-h-[42px] rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ATM Card Bank & MoMo Accounts */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Bank &amp; Payout ATM Cards
            </h2>
            <p className="text-xs text-slate-500">
              Linked Ghanaian bank and Mobile Money accounts styled as payout cards.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddBank((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2459E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B46C2]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Bank Account</span>
          </button>
        </div>

        {showAddBank && (
          <form
            onSubmit={handleAddBank}
            className="mt-4 rounded-2xl border border-slate-200 bg-[#F5F7FB] p-4 space-y-3"
          >
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAccountType('bank');
                  setProvider(GHANA_BANKS[0]);
                }}
                className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold ${
                  accountType === 'bank'
                    ? 'bg-[#2459E9] text-white'
                    : 'bg-white text-slate-600'
                }`}
              >
                Ghanaian Bank
              </button>
              <button
                type="button"
                onClick={() => {
                  setAccountType('momo');
                  setProvider(GHANA_MOMO[0]);
                }}
                className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold ${
                  accountType === 'momo'
                    ? 'bg-[#2459E9] text-white'
                    : 'bg-white text-slate-600'
                }`}
              >
                Mobile Money
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Provider</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {(accountType === 'bank' ? GHANA_BANKS : GHANA_MOMO).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Account Holder Name
                </label>
                <input
                  type="text"
                  required
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {accountType === 'bank' ? 'Account Number' : 'MoMo Number'}
                </label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder={accountType === 'bank' ? '1041180045921' : '+233241234567'}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                />
                <span>Set as primary payout card</span>
              </label>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2459E9] px-4 text-xs font-semibold text-white"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Card</span>
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <AtmCard
            holderName={user.fullName}
            provider="CARDNET PAY Ghana"
            accountNumber={user.accountId.replace(/-/g, '')}
            accountType="virtual"
            accountId={user.accountId}
          />
          {bankAccounts.map((card) => (
            <SavedBankCardItem
              key={card.id}
              card={card}
              onDelete={(id) => void handleDeleteBank(id)}
            />
          ))}
        </div>
      </section>

      {/* Profile Action Links */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-base font-bold text-slate-900">
          Account Shortcuts &amp; Tools
        </h2>

        <div className="mt-3 divide-y divide-slate-100">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left hover:bg-[#F5F7FB] rounded-xl px-2 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3FE] text-[#2459E9]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-500">{item.subtitle}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
            );
          })}

          <a
            href={apkUrl}
            target={apkUrl.startsWith('http') ? '_blank' : undefined}
            rel={apkUrl.startsWith('http') ? 'noreferrer' : undefined}
            download={apkUrl.startsWith('/') ? 'cardnet-pay-app.json' : undefined}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left hover:bg-[#F5F7FB] rounded-xl px-2 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3FE] text-[#2459E9]">
                <Download className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Download APK / App</p>
                <p className="text-xs text-slate-500">
                  Install CARDNET PAY mobile application package
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </a>

          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left hover:bg-[#EEF3FE] rounded-xl px-2 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2459E9] text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#2459E9]">Admin Panel</p>
                  <p className="text-xs text-slate-500">
                    Manage users, ledger, deposits, withdrawals, BPC &amp; platform channels
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-[#2459E9]" />
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left hover:bg-red-50 rounded-xl px-2 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <LogOut className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-red-600">Sign Out</p>
                <p className="text-xs text-slate-500">End your current session safely</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-red-400" />
          </button>
        </div>
      </section>
    </div>
  );
}
