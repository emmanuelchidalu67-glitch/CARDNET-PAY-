import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  accountId: text('account_id').notNull().unique(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  fullName: text('full_name').notNull(),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull(),
  country: text('country').notNull().default('Ghana'),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  status: text('status').notNull().default('active'), // 'active' | 'suspended'
  referralCode: text('referral_code').notNull().unique(),
  referredByUserId: integer('referred_by_user_id'),
  avatarUrl: text('avatar_url'),
  termsAccepted: boolean('terms_accepted').notNull().default(true),
  failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
  lockedUntil: timestamp('locked_until'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userRoles = pgTable(
  'user_roles',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull().default('user'),
    grantedByUserId: integer('granted_by_user_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('user_roles_user_id_idx').on(table.userId)]
);

export const walletAccounts = pgTable('wallet_accounts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  availableBalancePesewas: integer('available_balance_pesewas').notNull().default(0),
  todayBalancePesewas: integer('today_balance_pesewas').notNull().default(0),
  promoCreditPesewas: integer('promo_credit_pesewas').notNull().default(100000), // ₵1,000.00 promotional credit
  pendingWithdrawalPesewas: integer('pending_withdrawal_pesewas').notNull().default(0),
  withdrawalLimitPesewas: integer('withdrawal_limit_pesewas').notNull().default(1000000), // ₵10,000.00 daily limit
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const walletLedger = pgTable('wallet_ledger', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reference: text('reference').notNull().unique(),
  entryType: text('entry_type').notNull(), // 'deposit' | 'withdrawal' | 'utility' | 'bpc' | 'reward' | 'promo_credit' | 'admin_adjustment' | 'refund'
  direction: text('direction').notNull(), // 'credit' | 'debit'
  amountPesewas: integer('amount_pesewas').notNull(),
  balanceType: text('balance_type').notNull().default('available'), // 'available' | 'promo'
  status: text('status').notNull().default('completed'), // 'pending' | 'approved' | 'completed' | 'rejected' | 'failed'
  description: text('description').notNull(),
  metadataJson: text('metadata_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const deposits = pgTable('deposits', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reference: text('reference').notNull().unique(),
  amountPesewas: integer('amount_pesewas').notNull(),
  channel: text('channel').notNull(), // 'momo' | 'bank' | 'paystack' | 'admin_credit'
  provider: text('provider').notNull(),
  payerIdentifier: text('payer_identifier').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'verified' | 'rejected'
  providerResponse: text('provider_response'),
  reviewedByUserId: integer('reviewed_by_user_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  verifiedAt: timestamp('verified_at'),
});

export const userBankAccounts = pgTable('user_bank_accounts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  accountType: text('account_type').notNull(), // 'bank' | 'momo'
  provider: text('provider').notNull(),
  accountHolderName: text('account_holder_name').notNull(),
  accountNumber: text('account_number').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const withdrawals = pgTable('withdrawals', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reference: text('reference').notNull().unique(),
  methodType: text('method_type').notNull(), // 'bank' | 'momo'
  provider: text('provider').notNull(),
  accountHolderName: text('account_holder_name').notNull(),
  accountNumber: text('account_number').notNull(),
  amountPesewas: integer('amount_pesewas').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected' | 'completed'
  adminNote: text('admin_note'),
  reviewedByUserId: integer('reviewed_by_user_id'),
  reviewedAt: timestamp('reviewed_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bpcInventory = pgTable('bpc_inventory', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  batchLabel: text('batch_label').notNull().default('Standard Batch'),
  status: text('status').notNull().default('available'), // 'available' | 'issued' | 'disabled'
  assignedOrderId: integer('assigned_order_id'),
  assignedUserId: integer('assigned_user_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  issuedAt: timestamp('issued_at'),
});

export const bpcOrders = pgTable('bpc_orders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reference: text('reference').notNull().unique(),
  quantity: integer('quantity').notNull(),
  unitPricePesewas: integer('unit_price_pesewas').notNull().default(30000), // ₵300.00
  totalAmountPesewas: integer('total_amount_pesewas').notNull(),
  paymentMethod: text('payment_method').notNull(), // 'wallet' | 'paystack' | 'bank_transfer'
  paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'paid' | 'failed'
  orderStatus: text('order_status').notNull().default('awaiting_payment'), // 'awaiting_payment' | 'fulfilled' | 'cancelled'
  issuedCodesJson: text('issued_codes_json'),
  providerReference: text('provider_reference'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  paidAt: timestamp('paid_at'),
});

export const utilityPurchases = pgTable('utility_purchases', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reference: text('reference').notNull().unique(),
  category: text('category').notNull(), // 'airtime' | 'data' | 'electricity' | 'tv'
  provider: text('provider').notNull(),
  customerNumber: text('customer_number').notNull(),
  packageCode: text('package_code'),
  packageName: text('package_name').notNull(),
  amountPesewas: integer('amount_pesewas').notNull(),
  paymentSource: text('payment_source').notNull().default('wallet'), // 'wallet' | 'external'
  status: text('status').notNull().default('pending'), // 'pending' | 'successful' | 'failed'
  providerResponse: text('provider_response').notNull(),
  tokenOrPin: text('token_or_pin'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rewardConfig = pgTable('reward_config', {
  id: serial('id').primaryKey(),
  isEnabled: boolean('is_enabled').notNull().default(true),
  isFunded: boolean('is_funded').notNull().default(true),
  fundingPoolPesewas: integer('funding_pool_pesewas').notNull().default(5000000), // ₵50,000.00 pool
  rewardAmountPesewas: integer('reward_amount_pesewas').notNull().default(20000), // ₵200.00
  intervalHours: integer('interval_hours').notNull().default(5),
  requireVerifiedDeposit: boolean('require_verified_deposit').notNull().default(false),
  eligibilityNote: text('eligibility_note')
    .notNull()
    .default(
      'Active registered accounts may claim once every 5 hours while the promotional reward pool remains funded. Rewards are subject to platform verification before withdrawal.'
    ),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const rewardClaims = pgTable('reward_claims', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reference: text('reference').notNull().unique(),
  amountPesewas: integer('amount_pesewas').notNull(),
  status: text('status').notNull().default('credited'), // 'credited' | 'rejected'
  nextEligibleAt: timestamp('next_eligible_at').notNull(),
  deviceFingerprint: text('device_fingerprint'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const referralRelationships = pgTable(
  'referral_relationships',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    ancestorUserId: integer('ancestor_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    level: integer('level').notNull(), // 1 | 2 | 3
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('referral_user_ancestor_idx').on(table.userId, table.ancestorUserId)]
);

export const supportTickets = pgTable('support_tickets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ticketNumber: text('ticket_number').notNull().unique(),
  subject: text('subject').notNull(),
  category: text('category').notNull().default('General'),
  transactionRef: text('transaction_ref'),
  status: text('status').notNull().default('open'), // 'open' | 'in_progress' | 'resolved' | 'closed'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const supportMessages = pgTable('support_messages', {
  id: serial('id').primaryKey(),
  ticketId: integer('ticket_id')
    .references(() => supportTickets.id, { onDelete: 'cascade' })
    .notNull(),
  senderUserId: integer('sender_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  senderRole: text('sender_role').notNull(), // 'user' | 'admin'
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const faqs = pgTable('faqs', {
  id: serial('id').primaryKey(),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  category: text('category').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body').notNull(),
  category: text('category').notNull().default('system'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: serial('id').primaryKey(),
  adminUserId: integer('admin_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  wallet: one(walletAccounts, {
    fields: [users.id],
    references: [walletAccounts.userId],
  }),
  ledgerEntries: many(walletLedger),
  withdrawals: many(withdrawals),
  bpcOrders: many(bpcOrders),
  utilityPurchases: many(utilityPurchases),
  rewardClaims: many(rewardClaims),
  bankAccounts: many(userBankAccounts),
  supportTickets: many(supportTickets),
}));

export const supportTicketsRelations = relations(supportTickets, ({ one, many }) => ({
  user: one(users, {
    fields: [supportTickets.userId],
    references: [users.id],
  }),
  messages: many(supportMessages),
}));

export const supportMessagesRelations = relations(supportMessages, ({ one }) => ({
  ticket: one(supportTickets, {
    fields: [supportMessages.ticketId],
    references: [supportTickets.id],
  }),
}));
