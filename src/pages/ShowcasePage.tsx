import { useState } from 'react';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  Headphones,
  KeyRound,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Tv,
  Wifi,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import type { AppView } from '../types';

interface ShowcasePageProps {
  onNavigate: (view: AppView) => void;
  platformInitialized: boolean | null;
  settings: Record<string, string>;
}

export function ShowcasePage({
  onNavigate,
  platformInitialized,
  settings,
}: ShowcasePageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [secImgError, setSecImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900">
      {/* Top Bar Contract: Brand — 4 concise links — 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <BrandLogo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#services"
              className="whitespace-nowrap shrink-0 hover:text-[#2459E9] transition-colors"
            >
              Services
            </a>
            <a
              href="#utilities"
              className="whitespace-nowrap shrink-0 hover:text-[#2459E9] transition-colors"
            >
              Utilities
            </a>
            <a
              href="#security"
              className="whitespace-nowrap shrink-0 hover:text-[#2459E9] transition-colors"
            >
              Security
            </a>
            <a
              href="#support"
              className="whitespace-nowrap shrink-0 hover:text-[#2459E9] transition-colors"
            >
              Support
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="min-h-[42px] rounded-xl bg-[#2459E9] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1B46C2] transition-colors whitespace-nowrap shrink-0"
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {platformInitialized === false && (
          <div className="border-b border-blue-200 bg-[#EEF3FE]">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <p className="text-sm font-medium text-slate-800">
                First-time platform setup detected: initialize the single Administrator account before opening public registration.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('init-admin')}
                className="min-h-[40px] rounded-lg bg-[#2459E9] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1B46C2] whitespace-nowrap shrink-0"
              >
                Initialize Admin Account
              </button>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-6 lg:pt-16">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-semibold tracking-wide text-[#2459E9]">
                Ghanaian Cedi (GHS · ₵) Financial &amp; Utility Platform
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-bold leading-[1.1] tracking-tight text-slate-900 [text-wrap:balance]">
                Modern Cedi wallets, utility bills, and verified payouts in one place.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                CARDNET PAY brings Ghanaian Mobile Money and bank payouts, airtime, data, ECG electricity, TV subscriptions, BPC codes, and 3-level referrals together inside a transparent, server-verified ledger.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#2459E9] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1B46C2] transition-colors whitespace-nowrap"
                >
                  <span>Create Account</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:border-[#2459E9] hover:text-[#2459E9] transition-colors whitespace-nowrap"
                >
                  Login to Account
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                <span>Instant GHS Onboarding</span>
                <span aria-hidden="true">·</span>
                <span>₵1,000.00 Welcome Promo Credit</span>
                <span aria-hidden="true">·</span>
                <span>Ghana Banks &amp; MoMo Payouts</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_cardnet_fintech_1795842472996.jpg"
                    alt="CARDNET PAY royal blue payment card and smartphone"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[300px] flex-col justify-between bg-gradient-to-br from-[#2459E9] to-[#123084] p-8 text-white">
                    <BrandLogo inverted />
                    <div>
                      <p className="text-sm text-blue-100">Available GHS Wallet</p>
                      <p className="mt-1 font-display text-3xl font-bold tabular-nums">₵0.00</p>
                      <p className="mt-2 text-xs text-blue-100">
                        Protected server-side ledger · Instant utilities &amp; payouts
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-column summary strip below hero */}
          <div className="mt-10 grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4">
            <div>
              <p className="text-xs text-slate-500">Primary Currency</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                Ghana Cedi (₵)
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">BPC Unit Price</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                ₵300.00 / code
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Reward Cadence</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                Every 5 Hours
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Team Structure</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                3 Referral Levels
              </p>
            </div>
          </div>
        </section>

        {/* Financial Services Overview */}
        <section id="services" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              01. Financial Services Built for Ghana
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Every balance and transaction runs on an auditable PostgreSQL ledger that separates eligible cleared funds from promotional bonuses.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF3FE] text-[#2459E9]">
                <Banknote className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">
                GHS Deposits &amp; Payouts
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Fund your wallet via Ghanaian banks or Mobile Money and request withdrawals directly to saved bank accounts or MoMo wallets with real status tracking.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF3FE] text-[#2459E9]">
                <KeyRound className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">
                Verified BPC Code Issuance
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Order BPC codes at ₵300.00 each using verified funds. Codes are allocated atomically from server inventory only after payment confirmation.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF3FE] text-[#2459E9]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">
                5-Hour Funded Reward Pool
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                When the reward pool is funded and active, eligible accounts can claim configured GHS rewards under a strict server-side 5-hour cooldown.
              </p>
            </div>
          </div>
        </section>

        {/* Utility Services Overview */}
        <section id="utilities" className="border-y border-slate-200/80 bg-white py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                02. Everyday Ghanaian Digital Utilities
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                Settle mobile, power, and TV bills in Cedis from your eligible Available Balance with real provider response logging and transaction references.
              </p>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-[#F5F7FB] p-5">
                <Smartphone className="h-5 w-5 text-[#2459E9]" />
                <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
                  Airtime Top-Up
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  MTN Ghana · Telecel Ghana · AT Ghana instant mobile recharge.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F7FB] p-5">
                <Wifi className="h-5 w-5 text-[#2459E9]" />
                <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
                  Data Bundles
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Flexi, Monthly, and Mega data packages across all major networks.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F7FB] p-5">
                <Zap className="h-5 w-5 text-[#2459E9]" />
                <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
                  Electricity Meters
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  ECG Prepaid, ECG Postpaid, and NEDCo with meter number validation.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F7FB] p-5">
                <Tv className="h-5 w-5 text-[#2459E9]" />
                <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
                  TV Subscriptions
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  DStv Ghana, GOtv Ghana, and StarTimes bouquet renewals.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Security Section */}
        <section id="security" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="h-full min-h-[240px] overflow-hidden rounded-3xl border border-slate-200 bg-white">
                {!secImgError ? (
                  <img
                    src="/src/assets/images/security_vault_ghana_1795842473265.jpg"
                    alt="CARDNET PAY encrypted vault infrastructure"
                    referrerPolicy="no-referrer"
                    onError={() => setSecImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[#2459E9] p-8 text-white">
                    <ShieldCheck className="h-16 w-16" />
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-center lg:col-span-7">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                03. Server-Verified Financial Security
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Every financial state transition executes inside atomic database transactions with strict separation between promotional credits and withdrawable GHS funds.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                    <Lock className="h-4 w-4 text-[#2459E9]" />
                    <span>Salted Scrypt Password Protection</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Passwords are hashed server-side with automatic brute-force lockout protection and token-based reset controls.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                    <ShieldCheck className="h-4 w-4 text-[#2459E9]" />
                    <span>Strict Promotional Credit Rules</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    The ₵1,000.00 Welcome Promotional Credit is clearly separated and never permitted for withdrawals, BPC orders, or utilities.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Support & CTA */}
        <section id="support" className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
          <div className="rounded-3xl bg-[#2459E9] p-8 text-white sm:p-10">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-100">
                  <Headphones className="h-4 w-4" />
                  <span>CARDNET PAY Customer Support</span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Ready to open your CARDNET PAY account?
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-blue-100">
                  Register immediately without waiting for email or phone verification delays, or reach our Ghana support desk via Telegram, WhatsApp, or in-app tickets.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="min-h-[46px] rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#2459E9] hover:bg-blue-50 transition-colors whitespace-nowrap"
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="min-h-[46px] rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap"
                  >
                    Login
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 lg:col-span-5">
                <a
                  href={settings.whatsapp_url || 'https://wa.me/233248904412'}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[52px] items-center justify-between rounded-2xl bg-white/10 px-5 py-3.5 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                >
                  <span className="inline-flex items-center gap-3">
                    <MessageCircle className="h-5 w-5" />
                    <span>WhatsApp Support Desk</span>
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href={settings.telegram_url || 'https://t.me/cardnetpay_gh'}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[52px] items-center justify-between rounded-2xl bg-white/10 px-5 py-3.5 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                >
                  <span className="inline-flex items-center gap-3">
                    <Send className="h-5 w-5" />
                    <span>Official Telegram Channel</span>
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6">
          <p>CARDNET PAY · Ghana Cedi (GHS) Financial &amp; Digital Utility Services</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="hover:text-[#2459E9]"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="hover:text-[#2459E9]"
            >
              Create Account
            </button>
            {platformInitialized === false && (
              <button
                type="button"
                onClick={() => onNavigate('init-admin')}
                className="font-medium text-[#2459E9] hover:underline"
              >
                Admin Init
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
