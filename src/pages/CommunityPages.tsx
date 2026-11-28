import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  HelpCircle,
  Loader2,
  MessageCircle,
  PlayCircle,
  Search,
  Send,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  formatDateTime,
  type AppView,
  type FaqItem,
  type SupportTicketItem,
} from '../types';

interface TeamMember {
  relationshipId: number;
  level: number;
  joinedAt: string;
  memberId: number;
  fullName: string;
  username: string;
  status: string;
  registeredAt: string;
}

export function TeamPage() {
  const [referralCode, setReferralCode] = useState('');
  const [totalMembers, setTotalMembers] = useState(0);
  const [stats, setStats] = useState({
    level1Count: 0,
    level2Count: 0,
    level3Count: 0,
    activeCount: 0,
  });
  const [levels, setLevels] = useState<{
    level1: TeamMember[];
    level2: TeamMember[];
    level3: TeamMember[];
  }>({ level1: [], level2: [], level3: [] });
  const [activeLevel, setActiveLevel] = useState<1 | 2 | 3>(1);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{
      referralCode: string;
      totalMembers: number;
      stats: typeof stats;
      levels: typeof levels;
    }>('/api/team')
      .then((res) => {
        setReferralCode(res.referralCode);
        setTotalMembers(res.totalMembers);
        setStats(res.stats);
        setLevels(res.levels);
      })
      .finally(() => setLoading(false));
  }, []);

  const referralLink = `${window.location.origin}/?ref=${referralCode}`;

  function handleCopy() {
    void navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const currentMembers =
    activeLevel === 1 ? levels.level1 : activeLevel === 2 ? levels.level2 : levels.level3;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900">
          3-Level Referral Team
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Track direct Level 1 invites as well as Level 2 and Level 3 network members.
        </p>
      </div>

      {/* Referral Link Card */}
      <div className="rounded-2xl bg-[#2459E9] p-5 text-white">
        <p className="text-xs font-medium text-blue-100">Your Unique Referral Link</p>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          <div className="flex-1 min-w-[200px] truncate rounded-xl bg-white/15 px-3.5 py-2.5 font-mono text-xs text-white">
            {referralLink}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#2459E9] hover:bg-blue-50"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
        </div>
        <p className="mt-2 text-xs text-blue-100">
          Referral Code: <strong className="font-mono">{referralCode}</strong> · Total Active:{' '}
          <strong className="tabular-nums">{stats.activeCount}</strong>
        </p>
      </div>

      {/* Level Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Team</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalMembers}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Level 1 (Direct)</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2459E9] tabular-nums">
            {stats.level1Count}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Level 2</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats.level2Count}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Level 3</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats.level3Count}
          </p>
        </div>
      </div>

      {/* Level Tabs & Member List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex gap-2 rounded-xl bg-[#F5F7FB] p-1">
          {([1, 2, 3] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setActiveLevel(lvl)}
              className={`flex-1 min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeLevel === lvl
                  ? 'bg-white text-[#2459E9] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Level {lvl} (
              {lvl === 1 ? stats.level1Count : lvl === 2 ? stats.level2Count : stats.level3Count})
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : currentMembers.length === 0 ? (
          <div className="py-10 text-center">
            <Users className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No Level {activeLevel} members yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Share your referral link above to grow your network transparently.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {currentMembers.map((m) => (
              <div
                key={m.relationshipId}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{m.fullName}</p>
                  <p className="text-xs text-slate-500">
                    @{m.username} · Joined {formatDateTime(m.registeredAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-xs font-semibold capitalize ${
                      m.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {m.status}
                  </p>
                  <p className="text-[11px] text-slate-400">Level {m.level} Member</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function SupportPage({ settings }: { settings: Record<string, string> }) {
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Deposits & Withdrawals');
  const [transactionRef, setTransactionRef] = useState('');
  const [message, setMessage] = useState('');
  const [replyText, setReplyText] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadTickets() {
    try {
      const res = await apiFetch<{ tickets: SupportTicketItem[] }>('/api/support/tickets');
      setTickets(res.tickets);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void loadTickets();
  }, []);

  async function handleCreateTicket(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await apiFetch<{ ticket: SupportTicketItem }>('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, category, transactionRef, message }),
      });
      setSuccess(`Support ticket ${res.ticket.ticketNumber} created.`);
      setSubject('');
      setTransactionRef('');
      setMessage('');
      await loadTickets();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit ticket.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReply(ticketId: number) {
    const text = (replyText[ticketId] || '').trim();
    if (!text) return;
    try {
      await apiFetch(`/api/support/tickets/${ticketId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: text }),
      });
      setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
      await loadTickets();
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-5">
      {/* Support Specialist Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 overflow-hidden rounded-2xl bg-[#EEF3FE] shrink-0">
            {!imgError ? (
              <img
                src="/src/assets/images/support_specialist_ghana_1795842473571.jpg"
                alt="CARDNET PAY Customer Support Specialist"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-bold text-[#2459E9]">
                CS
              </div>
            )}
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              Customer Support Centre
            </h1>
            <p className="text-xs text-slate-500">
              {settings.support_email || 'support@cardnetpay.com.gh'} ·{' '}
              {settings.support_phone || '+233 30 290 4412'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <a
            href={settings.whatsapp_url || 'https://wa.me/233248904412'}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp Chat</span>
          </a>
          <a
            href={settings.telegram_url || 'https://t.me/cardnetpay_gh'}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2459E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B46C2]"
          >
            <Send className="h-4 w-4" />
            <span>Telegram Support</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Open a Support Ticket
          </h2>
          {error && (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              {success}
            </div>
          )}

          <form onSubmit={handleCreateTicket} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
              >
                <option value="Deposits & Withdrawals">Deposits &amp; Withdrawals</option>
                <option value="BPC Orders">BPC Orders</option>
                <option value="Utilities">Utilities</option>
                <option value="Reward Claims">Reward Claims</option>
                <option value="Account Security">Account Security</option>
                <option value="General">General Question</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your question or issue"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Transaction Reference (optional)
              </label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="e.g. CNP-WDR-20261127-..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-[#2459E9] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Message</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe how our team can assist you..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#2459E9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1B46C2] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Send Message</span>
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Previous Conversations
          </h2>

          {tickets.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-500">
              You have no support conversations yet.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {tickets.map((t) => (
                <div key={t.id} className="rounded-2xl border border-slate-200 bg-[#F5F7FB] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{t.subject}</p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono">{t.ticketNumber}</span> · {t.category}
                        {t.transactionRef ? ` · Ref: ${t.transactionRef}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-semibold capitalize text-[#2459E9]">
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {t.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl px-3.5 py-2.5 text-xs ${
                          m.senderRole === 'admin'
                            ? 'bg-[#2459E9] text-white'
                            : 'bg-white text-slate-800 border border-slate-200'
                        }`}
                      >
                        <p className="font-semibold text-[11px] opacity-80">
                          {m.senderRole === 'admin' ? 'CARDNET PAY Support' : 'You'} ·{' '}
                          {formatDateTime(m.createdAt)}
                        </p>
                        <p className="mt-1 leading-relaxed">{m.message}</p>
                      </div>
                    ))}
                  </div>

                  {t.status !== 'closed' && (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={replyText[t.id] || ''}
                        onChange={(e) =>
                          setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        placeholder="Write a follow-up reply..."
                        className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#2459E9] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleReply(t.id)}
                        className="rounded-xl bg-[#2459E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B46C2]"
                      >
                        Reply
                      </button>
                    </div>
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

export function FaqPage({ onNavigate }: { onNavigate: (view: AppView) => void }) {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  useEffect(() => {
    const qs = new URLSearchParams({ search, category });
    apiFetch<{ faqs: FaqItem[] }>(`/api/public/faqs?${qs.toString()}`)
      .then((res) => setFaqs(res.faqs))
      .catch(() => {});
  }, [search, category]);

  const categories = [
    'all',
    'Registration',
    'Login',
    'Welcome promotion',
    'BPC',
    'Deposits',
    'Withdrawals',
    'Utilities',
    'Reward claims',
    'Referral programme',
    'Account security',
  ];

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
          Frequently Asked Questions
        </h1>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search registration, BPC, withdrawals, 5-hour rewards..."
            className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-[#2459E9] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                category === cat
                  ? 'bg-[#2459E9] text-white'
                  : 'bg-[#F5F7FB] text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat === 'all' ? 'All Topics' : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {faqs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <HelpCircle className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">No FAQ entries match your search.</p>
          </div>
        ) : (
          faqs.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <p className="text-xs font-semibold text-[#2459E9]">{item.category}</p>
              <h3 className="mt-1 font-display text-base font-bold text-slate-900">
                {item.question}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.answer}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function WatchAndGroupPage({
  settings,
  onNavigate,
}: {
  settings: Record<string, string>;
  onNavigate: (view: AppView) => void;
}) {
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
          Guides &amp; Official Community
        </h1>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF3FE] text-[#2459E9]">
            <PlayCircle className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              How CARDNET PAY Works
            </h2>
            <p className="text-xs text-slate-500">
              Quick step-by-step walkthrough for Ghana Cedi wallets &amp; utilities
            </p>
          </div>
        </div>

        <ol className="mt-5 space-y-3 text-sm text-slate-700">
          <li className="rounded-xl bg-[#F5F7FB] p-3.5">
            <strong>1. Fund Available Balance:</strong> Deposit Ghana Cedis via the official GCB Bank or Mobile Money line listed under Deposit GHS.
          </li>
          <li className="rounded-xl bg-[#F5F7FB] p-3.5">
            <strong>2. Purchase Utilities or BPC:</strong> Use cleared Available Balance for MTN/Telecel/AT airtime &amp; data, ECG/NEDCo electricity, TV subscriptions, or ₵300.00 BPC codes.
          </li>
          <li className="rounded-xl bg-[#F5F7FB] p-3.5">
            <strong>3. Claim 5-Hour Rewards &amp; Withdraw:</strong> When the reward pool is funded, claim every 5 hours and withdraw eligible funds to your saved ATM Bank/MoMo card.
          </li>
        </ol>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <a
          href={settings.telegram_url || 'https://t.me/cardnetpay_gh'}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-2xl bg-[#2459E9] p-5 text-white hover:bg-[#1B46C2] transition-colors"
        >
          <div>
            <p className="text-xs text-blue-100">Official Community</p>
            <p className="mt-0.5 font-display text-lg font-bold">Join Telegram Group</p>
          </div>
          <Send className="h-6 w-6" />
        </a>
        <a
          href={settings.whatsapp_url || 'https://wa.me/233248904412'}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-2xl bg-emerald-600 p-5 text-white hover:bg-emerald-700 transition-colors"
        >
          <div>
            <p className="text-xs text-emerald-100">Direct Chat Support</p>
            <p className="mt-0.5 font-display text-lg font-bold">Message on WhatsApp</p>
          </div>
          <MessageCircle className="h-6 w-6" />
        </a>
      </div>
    </div>
  );
}
