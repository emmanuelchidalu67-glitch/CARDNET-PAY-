import { useState } from 'react';
import { Eye, EyeOff, Trash2, Wifi } from 'lucide-react';
import type { BankAccountCard } from '../types';

interface AtmCardProps {
  holderName: string;
  provider: string;
  accountNumber: string;
  accountType: 'bank' | 'momo' | 'virtual';
  accountId?: string;
  isDefault?: boolean;
  onDelete?: () => void;
}

export function AtmCard({
  holderName,
  provider,
  accountNumber,
  accountType,
  accountId,
  isDefault,
  onDelete,
}: AtmCardProps) {
  const [revealNumber, setRevealNumber] = useState(false);

  const formattedNumber = (() => {
    const clean = accountNumber.replace(/\s+/g, '');
    if (revealNumber) {
      return clean.replace(/(.{4})/g, '$1 ').trim();
    }
    if (clean.length <= 4) return clean;
    const masked = `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
    return masked.replace(/(.{4})/g, '$1 ').trim();
  })();

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2459E9] via-[#1B46C2] to-[#0F2C7A] p-6 text-white shadow-lg shadow-blue-900/15">
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-14 left-12 h-36 w-36 rounded-full bg-white/5"
        aria-hidden="true"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-blue-100">
            {accountType === 'momo'
              ? 'Mobile Money Card'
              : accountType === 'bank'
                ? 'Ghana Bank Payout Card'
                : 'CARDNET PAY Virtual Card'}
          </p>
          <p className="mt-0.5 font-display text-base font-semibold tracking-tight text-white">
            {provider}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Wifi className="h-5 w-5 rotate-90 text-blue-200" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setRevealNumber((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors"
            aria-label={revealNumber ? 'Hide account number' : 'Show account number'}
          >
            {revealNumber ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-red-500/80 transition-colors"
              aria-label="Remove account"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="relative mt-6 flex items-center gap-3">
        <div className="h-7 w-10 rounded-md border border-amber-200/60 bg-gradient-to-br from-amber-200 to-amber-400/80" />
        <span className="font-mono text-lg font-medium tracking-wider tabular-nums text-white sm:text-xl">
          {formattedNumber}
        </span>
      </div>

      <div className="relative mt-6 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] text-blue-200">Account Holder</p>
          <p className="truncate font-display text-sm font-semibold text-white">
            {holderName}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] text-blue-200">
            {isDefault ? 'Primary Payout' : accountId ? 'Account ID' : 'Currency'}
          </p>
          <p className="font-mono text-xs font-medium text-white tabular-nums">
            {accountId || 'GHS · ₵'}
          </p>
        </div>
      </div>
    </div>
  );
}

export function SavedBankCardItem({
  card,
  onDelete,
}: {
  card: BankAccountCard;
  onDelete: (id: number) => void;
}) {
  return (
    <AtmCard
      holderName={card.accountHolderName}
      provider={card.provider}
      accountNumber={card.accountNumber}
      accountType={card.accountType}
      isDefault={card.isDefault}
      onDelete={() => onDelete(card.id)}
    />
  );
}
