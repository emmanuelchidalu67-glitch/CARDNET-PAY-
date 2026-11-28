import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Loader2,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { GHANA_BANKS, GHANA_MOMO } from '../data/ghanaBanks';
import { apiFetch } from '../lib/api';
import {
  formatDateTime,
  formatGhs,
  type AppView,
  type BankAccountCard,
  type DepositRecord,
  type LedgerEntry,
  type WalletAccount,
  type WithdrawalRecord,
} from '../types';

export function DepositPage({
  settings,
  onNavigate,
  onRefreshWallet,
}: {
  settings: Record<string, string>;
  onNavigate: (view: AppView) => void;
  onRefreshWallet: () => Promise<void>;
}) {
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [channel, setChannel] = useState<'momo' | 'bank' | 'paystack'>('momo');
  const [provider, setProvider] = useState(settings.momo_provider || 'MTN Mobile Money');
  const [amountGhs, setAmountGhs] = useState('');
  const [payerIdentifier, setPayerIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadDeposits() {
    try {
      const res = await apiFetch<{ deposits: DepositRecord[] }>('/api/wallet/deposits');
      setDeposits(res.deposits);
    } catch {
      // ignore initial error
    }
  }

  useEffect(() => {
    void loadDeposits();
  }, []);

  function copyVal(key: string, val: string) {
    void navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await apiFetch<{
        deposit: DepositRecord;
        paystack?: { authorizationUrl?: string };
      }>('/api/wallet/deposits', {
        method: 'POST',
        body: JSON.stringify({
          amountGhs: Number(amountGhs),
          channel,
          provider: channel === 'bank' ? settings.bank_name || 'GCB Bank PLC' : provider,
          payerIdentifier,
        }),
      });
      if (res.paystack?.authorizationUrl) {
        setSuccess(
          `Paystack checkout initialized (${res.deposit.reference}). Complete payment at Paystack and verify below.`
        );
      } else {
        setSuccess(
          `Deposit request ${res.deposit.reference} submitted for verification. Once confirmed, funds appear in your Available Balance.`
        );
      }
      setAmountGhs('');
      setPayerIdentifier('');
      await Promise.all([loadDeposits(), onRefreshWallet()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit deposit.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex min-h-[42px] items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#2459E9]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Dashboard</span>
        </button>
        <h1 className="font-display text-lg font-bold text-slate-900">Fund GHS Wallet</h1>
      </div>

      {/* Deposit / Withdraw Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-full border border-slate-200 bg-white p-1.5 max-w-sm">
        <button
          type="button"
          onClick={() => onNavigate('deposit')}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#2459E9] pl-2 pr-4 py-1.5 text-xs font-semibold text-white shadow-xs"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-white">
            <ArrowDownLeft className="h-3.5 w-3.5" />
          </span>
          <span>Deposit</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('withdraw')}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-full pl-2 pr-4 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-[#F5F7FB] hover:text-[#2459E9]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
          <span>Withdraw</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Official CARDNET PAY Funding Accounts
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Send Ghana Cedis (₵) to either official settlement account below, then submit your transfer reference.
            </p>

            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-4">
                <p className="text-[11px] font-semibold text-[#2459E9]">Bank Settlement Account</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {settings.bank_name || 'GCB Bank PLC'}
                </p>
                <p className="text-xs text-slate-600">
                  {settings.bank_account_name || 'CARDNET PAY GHANA LTD'}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {settings.bank_account_number || '1041180045921'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyVal('bank', settings.bank_account_number || '1041180045921')
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-medium text-slate-700 border border-slate-200"
                  >
                    {copiedKey === 'bank' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-4">
                <p className="text-[11px] font-semibold text-[#2459E9]">
                  Mobile Money Merchant Line
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {settings.momo_provider || 'MTN Mobile Money'}
                </p>
                <p className="text-xs text-slate-600">
                  {settings.momo_merchant_name || 'CARDNET PAY SERVICES'}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {settings.momo_number || '+233 24 890 4412'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyVal('momo', settings.momo_number || '+233 24 890 4412')
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-medium text-slate-700 border border-slate-200"
                  >
                    {copiedKey === 'momo' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Submit Deposit Confirmation
          </h2>

          <div className="mt-3 flex gap-2 rounded-xl bg-[#F5F7FB] p-1">
            {(['momo', 'bank', 'paystack'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setChannel(c)}
                className={`flex-1 min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  channel === c
                    ? 'bg-white text-[#2459E9] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c === 'momo' ? 'Mobile Money' : c === 'bank' ? 'Bank Transfer' : 'Paystack GHS'}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {channel === 'momo' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Mobile Money Network
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                >
                  {GHANA_MOMO.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Amount (GHS ₵)</label>
              <input
                type="number"
                step="0.01"
                min="10"
                required
                value={amountGhs}
                onChange={(e) => setAmountGhs(e.target.value)}
                placeholder="e.g. 300.00"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#2459E9] focus:outline-none"
              />
            </div>

            {channel !== 'paystack' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {channel === 'momo'
                    ? 'Sender MoMo Number & Transaction ID'
                    : 'Sender Account Name & Bank Reference'}
                </label>
                <input
                  type="text"
                  required
                  value={payerIdentifier}
                  onChange={(e) => setPayerIdentifier(e.target.value)}
                  placeholder={
                    channel === 'momo'
                      ? '+23324XXXXXXX · TXN-984321'
                      : 'Kwame Mensah · FT263310042'
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2459E9] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1B46C2] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Submit Deposit Request</span>
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-base font-semibold text-slate-900">Deposit History</h3>
        {deposits.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No deposit submissions recorded yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {deposits.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {d.provider} · <span className="font-mono text-xs">{d.reference}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {d.payerIdentifier} · {formatDateTime(d.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatGhs(d.amountPesewas)}
                  </p>
                  <p
                    className={`text-xs font-semibold capitalize ${
                      d.status === 'verified'
                        ? 'text-emerald-700'
                        : d.status === 'rejected'
                          ? 'text-red-600'
                          : 'text-amber-700'
                    }`}
                  >
                    {d.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function WithdrawPage({
  wallet,
  settings,
  onNavigate,
  onRefreshWallet,
}: {
  wallet: WalletAccount;
  settings: Record<string, string>;
  onNavigate: (view: AppView) => void;
  onRefreshWallet: () => Promise<void>;
}) {
  const [methodType, setMethodType] = useState<'momo' | 'bank'>('momo');
  const [provider, setProvider] = useState(GHANA_MOMO[0]);
  const [accountHolderName, setAccountHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [amountGhs, setAmountGhs] = useState('');
  const [description, setDescription] = useState('CARDNET PAY Payout');
  const [savedAccounts, setSavedAccounts] = useState<BankAccountCard[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadData() {
    try {
      const [wRes, aRes] = await Promise.all([
        apiFetch<{ withdrawals: WithdrawalRecord[] }>('/api/wallet/withdrawals'),
        apiFetch<{ accounts: BankAccountCard[] }>('/api/wallet/bank-accounts'),
      ]);
      setWithdrawals(wRes.withdrawals);
      setSavedAccounts(aRes.accounts);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  function handleSelectSaved(card: BankAccountCard) {
    setMethodType(card.accountType);
    setProvider(card.provider);
    setAccountHolderName(card.accountHolderName);
    setAccountNumber(card.accountNumber);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await apiFetch<{ withdrawal: WithdrawalRecord; message: string }>(
        '/api/wallet/withdrawals',
        {
          method: 'POST',
          body: JSON.stringify({
            methodType,
            provider,
            accountHolderName,
            accountNumber,
            amountGhs: Number(amountGhs),
            description,
          }),
        }
      );
      setSuccess(`${res.message} Ref: ${res.withdrawal.reference}`);
      setAmountGhs('');
      await Promise.all([loadData(), onRefreshWallet()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit withdrawal.');
    } finally {
      setLoading(false);
    }
  }

  const minGhs = Number(settings.min_withdrawal_pesewas || 5000) / 100;
  const maxGhs = Number(settings.max_withdrawal_pesewas || 1000000) / 100;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex min-h-[42px] items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#2459E9]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Dashboard</span>
        </button>
        <h1 className="font-display text-lg font-bold text-slate-900">Withdraw Funds (GHS)</h1>
      </div>

      {/* Deposit / Withdraw Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-full border border-slate-200 bg-white p-1.5 max-w-sm">
        <button
          type="button"
          onClick={() => onNavigate('deposit')}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-full pl-2 pr-4 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-[#F5F7FB] hover:text-[#2459E9]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <ArrowDownLeft className="h-3.5 w-3.5" />
          </span>
          <span>Deposit</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('withdraw')}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#2459E9] pl-2 pr-4 py-1.5 text-xs font-semibold text-white shadow-xs"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-white">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
          <span>Withdraw</span>
        </button>
      </div>

      {/* Balance & Eligibility Banner */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-500">Available Withdrawable Balance</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2459E9] tabular-nums">
            {formatGhs(wallet.availableBalancePesewas)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Minimum / Maximum</p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
            ₵{minGhs.toFixed(2)} – ₵{maxGhs.toLocaleString('en-GH', { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Welcome Promo Excluded</p>
          <p className="mt-1 text-xs text-slate-600">
            Only cleared, genuinely funded balances are withdrawable.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Request Payout
          </h2>

          {savedAccounts.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-slate-600">Quick-fill saved account:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {savedAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleSelectSaved(acc)}
                    className="rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-[#2459E9] hover:text-[#2459E9]"
                  >
                    {acc.provider} · ••••{acc.accountNumber.slice(-4)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex gap-2 rounded-xl bg-[#F5F7FB] p-1">
            <button
              type="button"
              onClick={() => {
                setMethodType('momo');
                setProvider(GHANA_MOMO[0]);
              }}
              className={`flex-1 min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                methodType === 'momo'
                  ? 'bg-white text-[#2459E9] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Ghana Mobile Money
            </button>
            <button
              type="button"
              onClick={() => {
                setMethodType('bank');
                setProvider(GHANA_BANKS[0]);
              }}
              className={`flex-1 min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                methodType === 'bank'
                  ? 'bg-white text-[#2459E9] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Ghanaian Bank Account
            </button>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {methodType === 'momo'
                  ? 'Mobile Money Provider'
                  : `Ghanaian Bank (${GHANA_BANKS.length} Bank of Ghana Institutions)`}
              </label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
              >
                {(methodType === 'momo' ? GHANA_MOMO : GHANA_BANKS).map((p) => (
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
                placeholder="Full registered account name"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                {methodType === 'momo' ? 'Mobile Money Number' : 'Bank Account Number'}
              </label>
              <input
                type="text"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={methodType === 'momo' ? '+233241234567' : '140023489012'}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-[#2459E9] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Withdrawal Amount (₵)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={minGhs}
                  max={maxGhs}
                  required
                  value={amountGhs}
                  onChange={(e) => setAmountGhs(e.target.value)}
                  placeholder="100.00"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#2459E9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Transaction Description
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2459E9] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1B46C2] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Submit Withdrawal Request</span>
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Withdrawal History
          </h3>
          {withdrawals.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              You have not requested any withdrawals yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {w.provider}
                      </p>
                      <p className="text-xs text-slate-600">
                        {w.accountHolderName} · <span className="font-mono">{w.accountNumber}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {formatGhs(w.amountPesewas)}
                      </p>
                      <p
                        className={`text-xs font-semibold capitalize ${
                          w.status === 'completed'
                            ? 'text-emerald-700'
                            : w.status === 'approved'
                              ? 'text-[#2459E9]'
                              : w.status === 'rejected'
                                ? 'text-red-600'
                                : 'text-amber-700'
                        }`}
                      >
                        {w.status}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-slate-500">
                    {w.reference} · {formatDateTime(w.createdAt)}
                  </p>
                  {w.adminNote && (
                    <p className="mt-1 text-xs text-slate-600">{w.adminNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function HistoryPage() {
  const [transactions, setTransactions] = useState<LedgerEntry[]>([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadTransactions() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        type: typeFilter,
        status: statusFilter,
        search,
      });
      const res = await apiFetch<{ transactions: LedgerEntry[] }>(
        `/api/wallet/transactions?${qs.toString()}`
      );
      setTransactions(res.transactions);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTransactions();
  }, [typeFilter, statusFilter]);

  const types = [
    { key: 'all', label: 'All' },
    { key: 'deposit', label: 'Deposits' },
    { key: 'withdrawal', label: 'Withdrawals' },
    { key: 'utility', label: 'Utilities' },
    { key: 'bpc', label: 'BPC' },
    { key: 'reward', label: 'Rewards' },
    { key: 'promo_credit', label: 'Promo' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900">Transaction History</h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Complete immutable ledger of all deposits, withdrawals, utilities, BPC orders, and reward claims.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void loadTransactions();
              }}
              placeholder="Search reference ID or description..."
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-[#2459E9] focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="failed">Failed</option>
          </select>
          <button
            type="button"
            onClick={() => void loadTransactions()}
            className="min-h-[42px] rounded-xl bg-[#2459E9] px-4 text-xs font-semibold text-white hover:bg-[#1B46C2]"
          >
            Search
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTypeFilter(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                typeFilter === t.key
                  ? 'bg-[#2459E9] text-white'
                  : 'bg-[#F5F7FB] text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : transactions.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No transactions match the selected filters.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.map((tx) => {
              const isCredit = tx.direction === 'credit';
              return (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{tx.description}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-mono">{tx.reference}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{tx.entryType.replace('_', ' ')}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatDateTime(tx.createdAt)}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono text-sm font-bold tabular-nums ${
                        tx.balanceType === 'promo'
                          ? 'text-[#2459E9]'
                          : isCredit
                            ? 'text-emerald-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatGhs(tx.amountPesewas)}
                    </p>
                    <p
                      className={`text-xs font-semibold capitalize ${
                        tx.status === 'completed'
                          ? 'text-emerald-700'
                          : tx.status === 'pending'
                            ? 'text-amber-700'
                            : tx.status === 'rejected' || tx.status === 'failed'
                              ? 'text-red-600'
                              : 'text-[#2459E9]'
                      }`}
                    >
                      {tx.status}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
