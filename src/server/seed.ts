import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { faqs, platformSettings, rewardConfig } from '../db/schema.ts';

let seedPromise: Promise<void> | null = null;

const DEFAULT_SETTINGS: Array<{ key: string; value: string }> = [
  { key: 'bank_name', value: 'GCB Bank PLC' },
  { key: 'bank_account_name', value: 'CARDNET PAY GHANA LTD' },
  { key: 'bank_account_number', value: '1041180045921' },
  { key: 'momo_provider', value: 'MTN Mobile Money' },
  { key: 'momo_merchant_name', value: 'CARDNET PAY SERVICES' },
  { key: 'momo_number', value: '+233 24 890 4412' },
  { key: 'telegram_url', value: 'https://t.me/cardnetpay_gh' },
  { key: 'whatsapp_url', value: 'https://wa.me/233248904412' },
  { key: 'apk_download_url', value: '/api/public/app-package' },
  { key: 'min_withdrawal_pesewas', value: '5000' },
  { key: 'max_withdrawal_pesewas', value: '1000000' },
  { key: 'bpc_price_pesewas', value: '30000' },
  { key: 'promo_amount_pesewas', value: '100000' },
  {
    key: 'promo_conditions',
    value:
      'The ₵1,000.00 Welcome Promotional Credit is an introductory platform credit for newly registered accounts. It cannot be withdrawn, transferred, or used to pay for utilities or BPC codes.',
  },
  { key: 'support_email', value: 'support@cardnetpay.com.gh' },
  { key: 'support_phone', value: '+233 30 290 4412' },
];

const DEFAULT_FAQS: Array<{
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
}> = [
  {
    category: 'Registration',
    question: 'How do I create a CARDNET PAY account?',
    answer:
      'Click Create Account on the home showcase, fill in your full name, username, email, and Ghana phone number (+233), set a strong password, and submit. Your account opens immediately without waiting for SMS or email delays.',
    sortOrder: 1,
  },
  {
    category: 'Login',
    question: 'Can I sign in with either my email or username?',
    answer:
      'Yes. Enter either your registered email address or your CARDNET PAY username along with your password. You can also connect with Google Sign-In.',
    sortOrder: 2,
  },
  {
    category: 'Welcome promotion',
    question: 'How does the ₵1,000.00 Welcome Promotional Credit work?',
    answer:
      'Every new CARDNET PAY wallet starts with ₵1,000.00 clearly marked as Promotional Credit. Under platform rules, promotional credit is non-withdrawable and cannot be used to purchase utilities or BPC codes.',
    sortOrder: 3,
  },
  {
    category: 'BPC',
    question: 'What is a BPC Code and how much does it cost?',
    answer:
      'A BPC Code costs ₵300.00 per code. You can purchase codes using your eligible Available Balance or verified external GHS payment. Welcome promotional credit cannot be used for BPC orders.',
    sortOrder: 4,
  },
  {
    category: 'Deposits',
    question: 'How do I fund my CARDNET PAY Available Balance in Ghana Cedis (₵)?',
    answer:
      'Open Deposit from your dashboard, send your GHS transfer to the official CARDNET PAY bank account or Mobile Money merchant line shown, and submit your payment reference for verification—or use instant Paystack checkout when enabled.',
    sortOrder: 5,
  },
  {
    category: 'Withdrawals',
    question: 'How long do bank and Mobile Money withdrawals take?',
    answer:
      'You can withdraw eligible cleared funds to supported Ghanaian banks (GCB, Ecobank, Fidelity, Stanbic, Absa, CalBank) or Mobile Money (MTN MoMo, Telecel Cash, AT Money). Requests move from Pending to Approved and Completed once payout is confirmed.',
    sortOrder: 6,
  },
  {
    category: 'Utilities',
    question: 'Which utility services are supported in Ghana?',
    answer:
      'CARDNET PAY supports MTN Ghana, Telecel Ghana, and AT Ghana airtime and data bundles, ECG Prepaid/Postpaid and NEDCo electricity meters, and DStv, GOtv, and StarTimes TV subscriptions—all billed in GHS from eligible deposited funds.',
    sortOrder: 7,
  },
  {
    category: 'Reward claims',
    question: 'How does the 5-hour ₵200.00 reward claim work?',
    answer:
      'When the reward programme is active and funded by the platform administrator, eligible accounts may submit one claim every 5 hours controlled strictly by the server clock. Duplicate or multi-device claims within the cooldown window are automatically blocked.',
    sortOrder: 8,
  },
  {
    category: 'Referral programme',
    question: 'How are my 3-level team referrals tracked?',
    answer:
      'Share your unique referral link from the Team tab. Anyone who registers with your code joins Level 1; people they invite join Level 2; and their invites form Level 3. Self-referrals and duplicate links are blocked automatically.',
    sortOrder: 9,
  },
  {
    category: 'Account security',
    question: 'How does CARDNET PAY protect my account and wallet ledger?',
    answer:
      'Passwords are hashed with scrypt and unique salts, login attempts are rate-protected, and every Cedi movement is recorded in an immutable server-side wallet ledger with role-verified administration.',
    sortOrder: 10,
  },
];

async function runSeed(): Promise<void> {
  try {
    const [{ value: settingsCount }] = await db.select({ value: count() }).from(platformSettings);
    if (settingsCount === 0) {
      await db
        .insert(platformSettings)
        .values(DEFAULT_SETTINGS)
        .onConflictDoNothing({ target: platformSettings.key });
    } else {
      for (const item of DEFAULT_SETTINGS) {
        await db
          .insert(platformSettings)
          .values(item)
          .onConflictDoNothing({ target: platformSettings.key });
      }
    }

    const [{ value: rewardCount }] = await db.select({ value: count() }).from(rewardConfig);
    if (rewardCount === 0) {
      await db.insert(rewardConfig).values({
        isEnabled: true,
        isFunded: true,
        fundingPoolPesewas: 5000000,
        rewardAmountPesewas: 20000,
        intervalHours: 5,
        requireVerifiedDeposit: false,
      });
    }

    const [{ value: faqCount }] = await db.select({ value: count() }).from(faqs);
    if (faqCount === 0) {
      await db.insert(faqs).values(DEFAULT_FAQS);
    }
  } catch (err) {
    console.error('Seed check error:', err);
    seedPromise = null;
  }
}

export function ensureDefaultsSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed();
  }
  return seedPromise;
}

export async function getSettingsMap(): Promise<Record<string, string>> {
  await ensureDefaultsSeeded();
  const rows = await db.select().from(platformSettings);
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}
