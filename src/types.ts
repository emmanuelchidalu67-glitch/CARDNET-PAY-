export type AppView =
  | 'showcase'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'init-admin'
  | 'home'
  | 'history'
  | 'team'
  | 'support'
  | 'profile'
  | 'deposit'
  | 'withdraw'
  | 'bpc'
  | 'utilities'
  | 'claim'
  | 'faq'
  | 'watch'
  | 'admin';

export interface UserProfile {
  id: number;
  uid: string;
  accountId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  country: string;
  role: string;
  status: string;
  referralCode: string;
  avatarUrl?: string | null;
  createdAt?: string;
}

export interface WalletAccount {
  availableBalancePesewas: number;
  todayBalancePesewas: number;
  promoCreditPesewas: number;
  pendingWithdrawalPesewas: number;
  withdrawalLimitPesewas: number;
}

export interface LedgerEntry {
  id: number;
  reference: string;
  entryType: string;
  direction: string;
  amountPesewas: number;
  balanceType: string;
  status: string;
  description: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  body: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChartPoint {
  date: string;
  label: string;
  creditsPesewas: number;
  debitsPesewas: number;
}

export interface BankAccountCard {
  id: number;
  accountType: 'bank' | 'momo';
  provider: string;
  accountHolderName: string;
  accountNumber: string;
  isDefault: boolean;
}

export interface WithdrawalRecord {
  id: number;
  reference: string;
  methodType: string;
  provider: string;
  accountHolderName: string;
  accountNumber: string;
  amountPesewas: number;
  description: string;
  status: string;
  adminNote?: string | null;
  createdAt: string;
}

export interface DepositRecord {
  id: number;
  reference: string;
  amountPesewas: number;
  channel: string;
  provider: string;
  payerIdentifier: string;
  status: string;
  providerResponse?: string | null;
  createdAt: string;
}

export interface BpcOrderRecord {
  id: number;
  reference: string;
  quantity: number;
  unitPricePesewas: number;
  totalAmountPesewas: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  issuedCodesJson?: string | null;
  providerReference?: string | null;
  createdAt: string;
}

export interface UtilityPurchaseRecord {
  id: number;
  reference: string;
  category: string;
  provider: string;
  customerNumber: string;
  packageName: string;
  amountPesewas: number;
  status: string;
  providerResponse: string;
  tokenOrPin?: string | null;
  createdAt: string;
}

export interface RewardConfigData {
  id: number;
  isEnabled: boolean;
  isFunded: boolean;
  fundingPoolPesewas: number;
  rewardAmountPesewas: number;
  intervalHours: number;
  requireVerifiedDeposit: boolean;
  eligibilityNote: string;
}

export interface RewardClaimRecord {
  id: number;
  reference: string;
  amountPesewas: number;
  status: string;
  nextEligibleAt: string;
  createdAt: string;
}

export interface SupportMessageItem {
  id: number;
  senderRole: string;
  message: string;
  createdAt: string;
}

export interface SupportTicketItem {
  id: number;
  ticketNumber: string;
  subject: string;
  category: string;
  transactionRef?: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  messages: SupportMessageItem[];
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  category: string;
  isPublished: boolean;
}

export function formatGhs(pesewas: number | undefined | null): string {
  const safe = Number(pesewas || 0);
  return `₵${(safe / 100).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string | undefined | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
