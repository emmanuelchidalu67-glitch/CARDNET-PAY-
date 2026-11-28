import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Gift,
  KeyRound,
  Loader2,
  ShieldAlert,
  Smartphone,
  Tv,
  Wifi,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  formatDateTime,
  formatGhs,
  type AppView,
  type BpcOrderRecord,
  type RewardClaimRecord,
  type RewardConfigData,
  type UtilityPurchaseRecord,
  type WalletAccount,
} from '../types';

export function BpcPage({
  wallet,
  onNavigate,
  onRefreshWallet,
}: {
  wallet: WalletAccount;
  onNavigate: (view: AppView) => void;
  onRefreshWallet: () => Promise<void>;
}) {
  const [unitPricePesewas, setUnitPricePesewas] = useState(30000);
  const [availableStock, setAvailableStock] = useState(0);
  const [orders, setOrders] = useState<BpcOrderRecord[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'bank_transfer' | 'paystack'>(
    'wallet'
  );
  const [externalReference, setExternalReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadBpc() {
    try {
      const res = await apiFetch<{
        product: { unitPricePesewas: number; availableStock: number };
        orders: BpcOrderRecord[];
      }>('/api/bpc/info');
      setUnitPricePesewas(res.product.unitPricePesewas);
      setAvailableStock(res.product.availableStock);
      setOrders(res.orders);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void loadBpc();
  }, []);

  async function handleOrder(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await apiFetch<{ order: BpcOrderRecord; message?: string }>('/api/bpc/orders', {
        method: 'POST',
        body: JSON.stringify({
          quantity,
          paymentMethod,
          externalReference,
        }),
      });
      setSuccess(
        res.message || `Order ${res.order.reference} created (${res.order.orderStatus}).`
      );
      setExternalReference('');
      await Promise.all([loadBpc(), onRefreshWallet()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to place BPC order.');
    } finally {
      setLoading(false);
    }
  }

  function copyText(val: string) {
    void navigator.clipboard.writeText(val);
    setCopiedCode(val);
    setTimeout(() => setCopiedCode(''), 1500);
  }

  const totalPesewas = quantity * unitPricePesewas;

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
        <h1 className="font-display text-lg font-bold text-slate-900">Purchase BPC Code</h1>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF3FE] text-[#2459E9]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">BPC Code</h2>
              <p className="text-xs text-slate-500">
                Unit Price: <strong className="text-slate-900">{formatGhs(unitPricePesewas)}</strong>{' '}
                · Inventory Available: <strong className="text-slate-900">{availableStock}</strong>
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 bg-[#EEF3FE] p-3.5 text-xs text-slate-700 leading-relaxed">
            <strong>Payment Policy:</strong> Users cannot buy BPC codes using the ₵1,000.00 welcome promotional credit. Only verified Available Balance ({formatGhs(wallet.availableBalancePesewas)}) or verified external GHS payments are accepted.
          </div>

          <div className="rounded-xl bg-[#F5F7FB] p-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Unit Price</span>
              <span className="font-mono tabular-nums">{formatGhs(unitPricePesewas)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Quantity</span>
              <span className="font-mono tabular-nums">{quantity} code(s)</span>
            </div>
            <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-slate-900">
              <span>Order Total</span>
              <span className="font-mono text-[#2459E9] tabular-nums">
                {formatGhs(totalPesewas)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Checkout &amp; Payment
          </h2>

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

          <form onSubmit={handleOrder} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Quantity</label>
              <input
                type="number"
                min={1}
                max={20}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#2459E9] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Payment Method</label>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  { id: 'wallet', label: 'Available Balance' },
                  { id: 'bank_transfer', label: 'Bank / MoMo Ref' },
                  { id: 'paystack', label: 'Paystack GHS' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setPaymentMethod(opt.id as 'wallet' | 'bank_transfer' | 'paystack')
                    }
                    className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      paymentMethod === opt.id
                        ? 'border-[#2459E9] bg-[#EEF3FE] text-[#2459E9]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'bank_transfer' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Transfer / MoMo Payment Reference
                </label>
                <input
                  type="text"
                  required
                  value={externalReference}
                  onChange={(e) => setExternalReference(e.target.value)}
                  placeholder="Enter verified bank or MoMo transaction ID"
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
              <span>Confirm &amp; Pay {formatGhs(totalPesewas)}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Purchase History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-base font-semibold text-slate-900">
          BPC Purchase History
        </h3>
        {orders.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No BPC orders placed yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {orders.map((order) => {
              let codes: string[] = [];
              try {
                codes = order.issuedCodesJson ? (JSON.parse(order.issuedCodesJson) as string[]) : [];
              } catch {
                codes = [];
              }
              return (
                <div
                  key={order.id}
                  className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900">
                        {order.reference}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.quantity} code(s) · {order.paymentMethod.replace('_', ' ')} ·{' '}
                        {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {formatGhs(order.totalAmountPesewas)}
                      </p>
                      <p
                        className={`text-xs font-semibold capitalize ${
                          order.paymentStatus === 'paid'
                            ? 'text-emerald-700'
                            : order.paymentStatus === 'failed'
                              ? 'text-red-600'
                              : 'text-amber-700'
                        }`}
                      >
                        Payment: {order.paymentStatus} · Order: {order.orderStatus.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  {codes.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {codes.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => copyText(code)}
                          className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#2459E9]"
                        >
                          <span>{code}</span>
                          {copiedCode === code ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface UtilityCatalogData {
  airtime: Array<{ id: string; name: string; minGhs: number; maxGhs: number }>;
  data: Array<{
    provider: string;
    plans: Array<{ code: string; name: string; priceGhs: number }>;
  }>;
  electricity: Array<{
    id: string;
    name: string;
    supportsPostpaid: boolean;
    minGhs: number;
    maxGhs: number;
  }>;
  tv: Array<{
    provider: string;
    packages: Array<{ code: string; name: string; priceGhs: number }>;
  }>;
}

export function UtilitiesPage({
  wallet,
  onNavigate,
  onRefreshWallet,
}: {
  wallet: WalletAccount;
  onNavigate: (view: AppView) => void;
  onRefreshWallet: () => Promise<void>;
}) {
  const [category, setCategory] = useState<'airtime' | 'data' | 'electricity' | 'tv'>('airtime');
  const [catalog, setCatalog] = useState<UtilityCatalogData | null>(null);
  const [history, setHistory] = useState<UtilityPurchaseRecord[]>([]);
  const [provider, setProvider] = useState('MTN Ghana');
  const [customerNumber, setCustomerNumber] = useState('');
  const [packageCode, setPackageCode] = useState('');
  const [packageName, setPackageName] = useState('MTN Ghana Airtime');
  const [amountGhs, setAmountGhs] = useState('10');
  const [meterValidationMsg, setMeterValidationMsg] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadCatalog() {
    try {
      const res = await apiFetch<{
        catalog: UtilityCatalogData;
        history: UtilityPurchaseRecord[];
      }>('/api/utilities/catalog');
      setCatalog(res.catalog);
      setHistory(res.history);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void loadCatalog();
  }, []);

  function switchCategory(next: 'airtime' | 'data' | 'electricity' | 'tv') {
    setCategory(next);
    setError('');
    setSuccess('');
    setMeterValidationMsg('');
    setShowConfirm(false);
    if (next === 'airtime') {
      setProvider('MTN Ghana');
      setPackageCode('');
      setPackageName('MTN Ghana Airtime');
      setAmountGhs('10');
    } else if (next === 'data') {
      const firstProv = catalog?.data[0];
      const firstPlan = firstProv?.plans[0];
      setProvider(firstProv?.provider || 'MTN Ghana');
      setPackageCode(firstPlan?.code || 'MTN-1GB');
      setPackageName(firstPlan?.name || 'MTN 1GB Flexi Data');
      setAmountGhs(String(firstPlan?.priceGhs || 10));
    } else if (next === 'electricity') {
      setProvider('ECG Prepaid');
      setPackageCode('');
      setPackageName('ECG Prepaid Electricity');
      setAmountGhs('50');
    } else if (next === 'tv') {
      const firstTv = catalog?.tv[0];
      const firstPkg = firstTv?.packages[0];
      setProvider(firstTv?.provider || 'DStv Ghana');
      setPackageCode(firstPkg?.code || 'DSTV-PADI');
      setPackageName(firstPkg?.name || 'DStv Padi');
      setAmountGhs(String(firstPkg?.priceGhs || 55));
    }
  }

  async function handleValidateMeter() {
    setError('');
    setMeterValidationMsg('');
    try {
      const res = await apiFetch<{ valid: boolean; validationMessage: string }>(
        '/api/utilities/validate-meter',
        {
          method: 'POST',
          body: JSON.stringify({ provider, meterNumber: customerNumber }),
        }
      );
      setMeterValidationMsg(res.validationMessage);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Meter validation failed.');
    }
  }

  function handleReview(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setShowConfirm(true);
  }

  async function handleConfirmPurchase() {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ purchase: UtilityPurchaseRecord; message: string }>(
        '/api/utilities/purchase',
        {
          method: 'POST',
          body: JSON.stringify({
            category,
            provider,
            customerNumber,
            packageCode,
            packageName,
            amountGhs: Number(amountGhs),
          }),
        }
      );
      setShowConfirm(false);
      setSuccess(
        `${res.message} Ref: ${res.purchase.reference} · Provider: ${res.purchase.providerResponse}`
      );
      setCustomerNumber('');
      await Promise.all([loadCatalog(), onRefreshWallet()]);
    } catch (err: unknown) {
      setShowConfirm(false);
      setError(err instanceof Error ? err.message : 'Utility purchase failed.');
    } finally {
      setLoading(false);
    }
  }

  const currentDataPlans =
    catalog?.data.find((d) => d.provider === provider)?.plans || [];
  const currentTvPackages =
    catalog?.tv.find((t) => t.provider === provider)?.packages || [];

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
        <h1 className="font-display text-lg font-bold text-slate-900">Buy Ghana Utilities</h1>
      </div>

      <div className="rounded-2xl border border-blue-200 bg-[#EEF3FE] p-4 text-xs text-slate-700">
        <strong>Eligible Funds Rule:</strong> The ₵1,000.00 welcome promotion is never accepted for utilities. Purchases debit strictly from your eligible Available Balance (
        <strong className="font-mono">{formatGhs(wallet.availableBalancePesewas)}</strong>).
      </div>

      {/* Category Switch */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { id: 'airtime', label: 'Airtime', icon: Smartphone },
          { id: 'data', label: 'Data Plans', icon: Wifi },
          { id: 'electricity', label: 'Electricity', icon: Zap },
          { id: 'tv', label: 'TV Subscriptions', icon: Tv },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchCategory(tab.id as typeof category)}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#2459E9] bg-[#2459E9] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#2459E9]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="font-display text-base font-semibold text-slate-900 capitalize">
            {category} Order Details
          </h2>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="mt-4 rounded-xl border border-blue-200 bg-[#EEF3FE] px-4 py-3 text-xs font-medium text-slate-800">
              {success}
            </div>
          )}

          {!showConfirm ? (
            <form onSubmit={handleReview} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Provider</label>
                <select
                  value={provider}
                  onChange={(e) => {
                    const nextProv = e.target.value;
                    setProvider(nextProv);
                    if (category === 'airtime') {
                      setPackageName(`${nextProv} Airtime`);
                    } else if (category === 'electricity') {
                      setPackageName(`${nextProv} Bill`);
                    } else if (category === 'data') {
                      const plan = catalog?.data.find((d) => d.provider === nextProv)?.plans[0];
                      if (plan) {
                        setPackageCode(plan.code);
                        setPackageName(plan.name);
                        setAmountGhs(String(plan.priceGhs));
                      }
                    } else if (category === 'tv') {
                      const pkg = catalog?.tv.find((t) => t.provider === nextProv)?.packages[0];
                      if (pkg) {
                        setPackageCode(pkg.code);
                        setPackageName(pkg.name);
                        setAmountGhs(String(pkg.priceGhs));
                      }
                    }
                  }}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                >
                  {category === 'airtime' &&
                    (catalog?.airtime || [{ name: 'MTN Ghana' }, { name: 'Telecel Ghana' }, { name: 'AT Ghana' }]).map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  {category === 'data' &&
                    (catalog?.data || []).map((p) => (
                      <option key={p.provider} value={p.provider}>
                        {p.provider}
                      </option>
                    ))}
                  {category === 'electricity' &&
                    (catalog?.electricity || []).map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  {category === 'tv' &&
                    (catalog?.tv || []).map((p) => (
                      <option key={p.provider} value={p.provider}>
                        {p.provider}
                      </option>
                    ))}
                </select>
              </div>

              {(category === 'data' || category === 'tv') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {category === 'data' ? 'Data Plan' : 'TV Bouquet Package'}
                  </label>
                  <select
                    value={packageCode}
                    onChange={(e) => {
                      const list = category === 'data' ? currentDataPlans : currentTvPackages;
                      const found = list.find((i) => i.code === e.target.value);
                      if (found) {
                        setPackageCode(found.code);
                        setPackageName(found.name);
                        setAmountGhs(String(found.priceGhs));
                      }
                    }}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                  >
                    {(category === 'data' ? currentDataPlans : currentTvPackages).map((pkg) => (
                      <option key={pkg.code} value={pkg.code}>
                        {pkg.name} — ₵{pkg.priceGhs.toFixed(2)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {category === 'electricity'
                    ? 'Meter Number'
                    : category === 'tv'
                      ? 'Smartcard / IUC Number'
                      : 'Ghana Phone Number'}
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    required
                    value={customerNumber}
                    onChange={(e) => setCustomerNumber(e.target.value)}
                    placeholder={
                      category === 'electricity'
                        ? 'P1810023491'
                        : category === 'tv'
                          ? '7023491823'
                          : '+233241234567'
                    }
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-[#2459E9] focus:outline-none"
                  />
                  {category === 'electricity' && (
                    <button
                      type="button"
                      onClick={() => void handleValidateMeter()}
                      className="rounded-xl border border-[#2459E9] px-3.5 py-2 text-xs font-semibold text-[#2459E9] hover:bg-[#EEF3FE] whitespace-nowrap"
                    >
                      Validate Meter
                    </button>
                  )}
                </div>
                {meterValidationMsg && (
                  <p className="mt-1.5 text-xs font-medium text-emerald-700">
                    {meterValidationMsg}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Amount (GHS ₵)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  readOnly={category === 'data' || category === 'tv'}
                  value={amountGhs}
                  onChange={(e) => setAmountGhs(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#2459E9] focus:outline-none read-only:bg-[#F5F7FB]"
                />
              </div>

              <button
                type="submit"
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#2459E9] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1B46C2]"
              >
                Continue to Confirmation
              </button>
            </form>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-4 space-y-2 text-sm">
                <p className="font-display font-semibold text-slate-900">
                  Confirm Utility Payment
                </p>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Provider</span>
                  <span className="font-semibold text-slate-900">{provider}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Package / Service</span>
                  <span className="font-semibold text-slate-900">{packageName}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Customer / Meter</span>
                  <span className="font-mono font-semibold text-slate-900">{customerNumber}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Total Debit</span>
                  <span className="font-mono text-[#2459E9] tabular-nums">
                    ₵{Number(amountGhs || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowConfirm(false)}
                  className="min-h-[46px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleConfirmPurchase()}
                  className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2459E9] px-4 text-sm font-semibold text-white hover:bg-[#1B46C2] disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Pay Now</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Utility Purchase History
          </h3>
          {history.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No utility purchases yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {item.packageName} · <span className="font-mono text-xs">{item.customerNumber}</span>
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {item.reference} · {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {formatGhs(item.amountPesewas)}
                      </p>
                      <p
                        className={`text-xs font-semibold capitalize ${
                          item.status === 'successful'
                            ? 'text-emerald-700'
                            : item.status === 'failed'
                              ? 'text-red-600'
                              : 'text-amber-700'
                        }`}
                      >
                        {item.status}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">{item.providerResponse}</p>
                  {item.tokenOrPin && (
                    <p className="mt-1 font-mono text-xs font-bold text-[#2459E9]">
                      Token / Receipt: {item.tokenOrPin}
                    </p>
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

export function ClaimRewardPage({
  onNavigate,
  onRefreshWallet,
}: {
  onNavigate: (view: AppView) => void;
  onRefreshWallet: () => Promise<void>;
}) {
  const [config, setConfig] = useState<RewardConfigData | null>(null);
  const [claims, setClaims] = useState<RewardClaimRecord[]>([]);
  const [eligible, setEligible] = useState(false);
  const [eligibilityMessage, setEligibilityMessage] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [nextEligibleAt, setNextEligibleAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadStatus() {
    try {
      const res = await apiFetch<{
        config: RewardConfigData;
        eligible: boolean;
        eligibilityMessage: string;
        secondsRemaining: number;
        nextEligibleAt: string | null;
        claims: RewardClaimRecord[];
      }>('/api/rewards/status');
      setConfig(res.config);
      setEligible(res.eligible);
      setEligibilityMessage(res.eligibilityMessage);
      setSecondsLeft(res.secondsRemaining);
      setNextEligibleAt(res.nextEligibleAt);
      setClaims(res.claims);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load reward status.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void loadStatus();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft > 0]);

  async function handleClaim() {
    setError('');
    setSuccess('');
    setClaiming(true);
    try {
      const res = await apiFetch<{ claim: RewardClaimRecord; message: string }>(
        '/api/rewards/claim',
        { method: 'POST' }
      );
      setSuccess(`${res.message} Reference: ${res.claim.reference}`);
      await Promise.all([loadStatus(), onRefreshWallet()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to claim reward.');
      await loadStatus();
    } finally {
      setClaiming(false);
    }
  }

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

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
        <h1 className="font-display text-lg font-bold text-slate-900">
          5-Hour Reward Programme
        </h1>
      </div>

      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#2459E9] to-[#123084] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-100">
              <Gift className="h-4 w-4" />
              <span>
                Server-Verified {config?.intervalHours || 5}-Hour Interval Reward
              </span>
            </div>
            <p className="mt-2 font-display text-4xl font-bold tabular-nums">
              {formatGhs(config?.rewardAmountPesewas || 20000)}
            </p>
            <p className="mt-1 text-xs text-blue-100">
              Configured Pool Status:{' '}
              {config?.isEnabled && config?.isFunded
                ? `Funded (${formatGhs(config.fundingPoolPesewas)} remaining)`
                : 'Currently Unfunded / Paused'}
            </p>
          </div>

          <div className="rounded-2xl bg-white/12 px-5 py-4 backdrop-blur-xs">
            <p className="flex items-center gap-1.5 text-xs text-blue-100">
              <Clock className="h-3.5 w-3.5" />
              <span>Countdown Timer</span>
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-wider tabular-nums">
              {hrs}:{mins}:{secs}
            </p>
            <p className="mt-1 text-[11px] text-blue-100">
              {nextEligibleAt
                ? `Next claim: ${formatDateTime(nextEligibleAt)}`
                : 'Ready for initial claim'}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl bg-white/10 p-4 text-xs leading-relaxed text-blue-50">
          {config?.eligibilityNote}
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-red-500/20 border border-red-300/40 px-4 py-3 text-xs font-medium text-white">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-4 rounded-xl bg-emerald-500/25 border border-emerald-200/40 px-4 py-3 text-xs font-medium text-white">
            {success}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs font-medium text-blue-100">
            {loading ? 'Checking server eligibility...' : eligibilityMessage}
          </p>
          <button
            type="button"
            disabled={loading || claiming || !eligible || secondsLeft > 0}
            onClick={() => void handleClaim()}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#2459E9] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          >
            {claiming && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {secondsLeft > 0
                ? `Wait ${hrs}:${mins}:${secs}`
                : eligible
                  ? `Claim ${formatGhs(config?.rewardAmountPesewas || 20000)}`
                  : 'Not Eligible'}
            </span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Previous Claim History
        </h3>
        {claims.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No reward claims recorded yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {claims.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-slate-900">{c.reference}</p>
                  <p className="text-xs text-slate-500">
                    Claimed {formatDateTime(c.createdAt)} · Next eligible{' '}
                    {formatDateTime(c.nextEligibleAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                    +{formatGhs(c.amountPesewas)}
                  </p>
                  <p className="text-xs font-medium capitalize text-slate-600">{c.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
