import { Router } from 'express';
import { and, desc, eq, gte, ilike, isNull, or, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  deposits,
  notifications,
  userBankAccounts,
  walletAccounts,
  walletLedger,
  withdrawals,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../authMiddleware.ts';
import { generateReference } from '../crypto.ts';
import { initializePaystackTransaction, verifyPaystackTransaction } from '../providers.ts';
import { getSettingsMap } from '../seed.ts';

const router = Router();
router.use(requireAuth);

router.get('/overview', async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const [wallet] = await db
      .select()
      .from(walletAccounts)
      .where(eq(walletAccounts.userId, userId))
      .limit(1);

    const recentTransactions = await db
      .select()
      .from(walletLedger)
      .where(eq(walletLedger.userId, userId))
      .orderBy(desc(walletLedger.createdAt))
      .limit(8);

    const userNotifications = await db
      .select()
      .from(notifications)
      .where(or(eq(notifications.userId, userId), isNull(notifications.userId)))
      .orderBy(desc(notifications.createdAt))
      .limit(15);

    // Real 7-day ledger volume summary
    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const ledgerWeek = await db
      .select()
      .from(walletLedger)
      .where(and(eq(walletLedger.userId, userId), gte(walletLedger.createdAt, sevenDaysAgo)));

    const chartMap = new Map<string, { label: string; creditsPesewas: number; debitsPesewas: number }>();
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-GH', { weekday: 'short' });
      chartMap.set(key, { label, creditsPesewas: 0, debitsPesewas: 0 });
    }

    for (const item of ledgerWeek) {
      if (item.balanceType === 'promo') continue;
      const key = new Date(item.createdAt).toISOString().slice(0, 10);
      const bucket = chartMap.get(key);
      if (bucket) {
        if (item.direction === 'credit') {
          bucket.creditsPesewas += item.amountPesewas;
        } else {
          bucket.debitsPesewas += item.amountPesewas;
        }
      }
    }

    const settings = await getSettingsMap();

    res.json({
      wallet: wallet || {
        availableBalancePesewas: 0,
        todayBalancePesewas: 0,
        promoCreditPesewas: 100000,
        pendingWithdrawalPesewas: 0,
        withdrawalLimitPesewas: 1000000,
      },
      recentTransactions,
      notifications: userNotifications,
      chartSeries: Array.from(chartMap.entries()).map(([date, vals]) => ({
        date,
        ...vals,
      })),
      settings,
    });
  } catch (err) {
    console.error('Wallet overview error:', err);
    res.status(500).json({ error: 'Unable to load wallet overview.' });
  }
});

router.get('/transactions', async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const typeFilter = String(req.query.type || 'all').trim();
    const statusFilter = String(req.query.status || 'all').trim();
    const search = String(req.query.search || '').trim();

    const conditions = [eq(walletLedger.userId, userId)];
    if (typeFilter !== 'all') {
      conditions.push(eq(walletLedger.entryType, typeFilter));
    }
    if (statusFilter !== 'all') {
      conditions.push(eq(walletLedger.status, statusFilter));
    }
    if (search) {
      conditions.push(
        or(
          ilike(walletLedger.reference, `%${search}%`),
          ilike(walletLedger.description, `%${search}%`)
        )!
      );
    }

    const entries = await db
      .select()
      .from(walletLedger)
      .where(and(...conditions))
      .orderBy(desc(walletLedger.createdAt))
      .limit(100);

    res.json({ transactions: entries });
  } catch (err) {
    console.error('Transactions query error:', err);
    res.status(500).json({ error: 'Failed to load transaction history.' });
  }
});

router.get('/deposits', async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const rows = await db
      .select()
      .from(deposits)
      .where(eq(deposits.userId, userId))
      .orderBy(desc(deposits.createdAt))
      .limit(50);
    res.json({ deposits: rows });
  } catch (err) {
    console.error('Deposits fetch error:', err);
    res.status(500).json({ error: 'Failed to load deposits.' });
  }
});

router.post('/deposits', async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const { amountGhs, channel, provider, payerIdentifier } = req.body as Record<string, unknown>;
    const amountNum = Number(amountGhs);
    const amountPesewas = Math.round(amountNum * 100);
    const cleanChannel = String(channel || 'momo').trim();
    const cleanProvider = String(provider || 'MTN Mobile Money').trim();
    const cleanPayer = String(payerIdentifier || '').trim();

    if (!Number.isFinite(amountNum) || amountPesewas < 1000 || amountPesewas > 50000000) {
      res.status(400).json({ error: 'Deposit amount must be between ₵10.00 and ₵500,000.00.' });
      return;
    }
    if (!['momo', 'bank', 'paystack'].includes(cleanChannel)) {
      res.status(400).json({ error: 'Invalid deposit channel.' });
      return;
    }
    if (!cleanPayer && cleanChannel !== 'paystack') {
      res.status(400).json({
        error: 'Enter the sender phone number, account name, or transfer reference.',
      });
      return;
    }

    const reference = generateReference('DEP');

    if (cleanChannel === 'paystack') {
      const initResult = await initializePaystackTransaction({
        email: user.email,
        amountPesewas,
        reference,
        metadata: { userId: user.id, purpose: 'wallet_deposit' },
      });

      if (!initResult.configured) {
        res.status(400).json({ error: initResult.message });
        return;
      }

      const [created] = await db
        .insert(deposits)
        .values({
          userId: user.id,
          reference,
          amountPesewas,
          channel: 'paystack',
          provider: 'Paystack Ghana',
          payerIdentifier: user.email,
          status: 'pending',
          providerResponse: 'Paystack checkout initialized',
        })
        .returning();

      res.status(201).json({
        deposit: created,
        paystack: initResult,
      });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [dep] = await tx
        .insert(deposits)
        .values({
          userId: user.id,
          reference,
          amountPesewas,
          channel: cleanChannel,
          provider: cleanProvider,
          payerIdentifier: cleanPayer,
          status: 'pending',
          providerResponse: 'Submitted by user; awaiting administrator verification.',
        })
        .returning();

      await tx.insert(walletLedger).values({
        userId: user.id,
        reference,
        entryType: 'deposit',
        direction: 'credit',
        amountPesewas,
        balanceType: 'available',
        status: 'pending',
        description: `${cleanProvider} deposit request (${cleanPayer})`,
      });

      return dep;
    });

    res.status(201).json({ deposit: result });
  } catch (err) {
    console.error('Create deposit error:', err);
    res.status(500).json({ error: 'Unable to submit deposit request.' });
  }
});

router.post('/deposits/verify-paystack', async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const { reference } = req.body as { reference?: string };
    const cleanRef = String(reference || '').trim();
    if (!cleanRef) {
      res.status(400).json({ error: 'Payment reference is required.' });
      return;
    }

    const [dep] = await db
      .select()
      .from(deposits)
      .where(and(eq(deposits.reference, cleanRef), eq(deposits.userId, user.id)))
      .limit(1);

    if (!dep) {
      res.status(404).json({ error: 'Deposit record not found.' });
      return;
    }
    if (dep.status === 'verified') {
      res.json({ deposit: dep, message: 'Deposit already verified.' });
      return;
    }

    const verification = await verifyPaystackTransaction(cleanRef, dep.amountPesewas);
    if (!verification.verified) {
      res.status(400).json({ error: verification.gatewayResponse });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      const [freshDep] = await tx
        .select()
        .from(deposits)
        .where(eq(deposits.id, dep.id))
        .limit(1);

      if (!freshDep || freshDep.status === 'verified') {
        return freshDep;
      }

      const [uDep] = await tx
        .update(deposits)
        .set({
          status: 'verified',
          providerResponse: verification.gatewayResponse,
          verifiedAt: new Date(),
        })
        .where(eq(deposits.id, dep.id))
        .returning();

      await tx
        .update(walletAccounts)
        .set({
          availableBalancePesewas: sql`${walletAccounts.availableBalancePesewas} + ${dep.amountPesewas}`,
          todayBalancePesewas: sql`${walletAccounts.todayBalancePesewas} + ${dep.amountPesewas}`,
          updatedAt: new Date(),
        })
        .where(eq(walletAccounts.userId, user.id));

      await tx.insert(walletLedger).values({
        userId: user.id,
        reference: cleanRef,
        entryType: 'deposit',
        direction: 'credit',
        amountPesewas: dep.amountPesewas,
        balanceType: 'available',
        status: 'completed',
        description: `Verified Paystack GHS deposit (${cleanRef})`,
      });

      return uDep;
    });

    res.json({ deposit: updated, message: 'Deposit verified and credited to Available Balance.' });
  } catch (err) {
    console.error('Paystack deposit verify error:', err);
    res.status(500).json({ error: 'Failed to verify Paystack deposit.' });
  }
});

router.get('/bank-accounts', async (req: AuthRequest, res) => {
  try {
    const accounts = await db
      .select()
      .from(userBankAccounts)
      .where(eq(userBankAccounts.userId, req.authUser!.id))
      .orderBy(desc(userBankAccounts.isDefault), desc(userBankAccounts.createdAt));

    res.json({ accounts });
  } catch (err) {
    console.error('Bank accounts fetch error:', err);
    res.status(500).json({ error: 'Unable to load payout accounts.' });
  }
});

router.post('/bank-accounts', async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const { accountType, provider, accountHolderName, accountNumber, isDefault } = req.body as Record<
      string,
      unknown
    >;

    const type = String(accountType || 'bank').trim();
    const prov = String(provider || '').trim();
    const holder = String(accountHolderName || '').trim();
    const num = String(accountNumber || '').trim();

    if (!['bank', 'momo'].includes(type)) {
      res.status(400).json({ error: 'Invalid account type.' });
      return;
    }
    if (!prov || !holder || num.length < 8) {
      res.status(400).json({
        error: 'Provide provider, account holder name, and valid account or MoMo number.',
      });
      return;
    }

    const created = await db.transaction(async (tx) => {
      if (isDefault) {
        await tx
          .update(userBankAccounts)
          .set({ isDefault: false })
          .where(eq(userBankAccounts.userId, userId));
      }
      const [row] = await tx
        .insert(userBankAccounts)
        .values({
          userId,
          accountType: type,
          provider: prov,
          accountHolderName: holder,
          accountNumber: num,
          isDefault: Boolean(isDefault),
        })
        .returning();
      return row;
    });

    res.status(201).json({ account: created });
  } catch (err) {
    console.error('Add bank account error:', err);
    res.status(500).json({ error: 'Failed to save payout account.' });
  }
});

router.delete('/bank-accounts/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid account ID.' });
      return;
    }
    await db
      .delete(userBankAccounts)
      .where(and(eq(userBankAccounts.id, id), eq(userBankAccounts.userId, req.authUser!.id)));
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete bank account error:', err);
    res.status(500).json({ error: 'Unable to remove payout account.' });
  }
});

router.get('/withdrawals', async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(withdrawals)
      .where(eq(withdrawals.userId, req.authUser!.id))
      .orderBy(desc(withdrawals.createdAt))
      .limit(50);

    res.json({ withdrawals: rows });
  } catch (err) {
    console.error('Fetch withdrawals error:', err);
    res.status(500).json({ error: 'Failed to fetch withdrawal history.' });
  }
});

router.post('/withdrawals', async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const {
      methodType,
      provider,
      accountHolderName,
      accountNumber,
      amountGhs,
      description,
    } = req.body as Record<string, unknown>;

    const cleanMethod = String(methodType || 'momo').trim();
    const cleanProvider = String(provider || '').trim();
    const cleanHolder = String(accountHolderName || '').trim();
    const cleanNumber = String(accountNumber || '').trim();
    const cleanDesc = String(description || 'CARDNET PAY Withdrawal').trim();
    const amountNum = Number(amountGhs);
    const amountPesewas = Math.round(amountNum * 100);

    if (!['bank', 'momo'].includes(cleanMethod)) {
      res.status(400).json({ error: 'Select a Ghanaian bank or mobile money method.' });
      return;
    }
    if (!cleanProvider || !cleanHolder || cleanNumber.length < 8) {
      res.status(400).json({
        error: 'Account holder name, provider, and account or MoMo number are required.',
      });
      return;
    }
    if (!Number.isFinite(amountNum) || amountPesewas <= 0) {
      res.status(400).json({ error: 'Enter a valid withdrawal amount in GHS.' });
      return;
    }

    const settings = await getSettingsMap();
    const minPesewas = Number(settings.min_withdrawal_pesewas || 5000);
    const maxPesewas = Number(settings.max_withdrawal_pesewas || 1000000);

    if (amountPesewas < minPesewas || amountPesewas > maxPesewas) {
      res.status(400).json({
        error: `Withdrawal amount must be between ₵${(minPesewas / 100).toFixed(2)} and ₵${(maxPesewas / 100).toFixed(2)}.`,
      });
      return;
    }

    const reference = generateReference('WDR');

    const withdrawal = await db.transaction(async (tx) => {
      const lockedRows = await tx
        .select()
        .from(walletAccounts)
        .where(eq(walletAccounts.userId, user.id))
        .for('update');

      const wallet = lockedRows[0];
      if (!wallet) {
        throw new Error('WALLET_NOT_FOUND');
      }

      if (amountPesewas > wallet.withdrawalLimitPesewas) {
        throw new Error('LIMIT_EXCEEDED');
      }

      // Strictly check ONLY availableBalancePesewas (never promoCreditPesewas!)
      if (wallet.availableBalancePesewas < amountPesewas) {
        throw new Error('INSUFFICIENT_ELIGIBLE_BALANCE');
      }

      await tx
        .update(walletAccounts)
        .set({
          availableBalancePesewas: wallet.availableBalancePesewas - amountPesewas,
          pendingWithdrawalPesewas: wallet.pendingWithdrawalPesewas + amountPesewas,
          updatedAt: new Date(),
        })
        .where(eq(walletAccounts.userId, user.id));

      const [created] = await tx
        .insert(withdrawals)
        .values({
          userId: user.id,
          reference,
          methodType: cleanMethod,
          provider: cleanProvider,
          accountHolderName: cleanHolder,
          accountNumber: cleanNumber,
          amountPesewas,
          description: cleanDesc,
          status: 'pending',
        })
        .returning();

      await tx.insert(walletLedger).values({
        userId: user.id,
        reference,
        entryType: 'withdrawal',
        direction: 'debit',
        amountPesewas,
        balanceType: 'available',
        status: 'pending',
        description: `Withdrawal to ${cleanProvider} (${cleanNumber})`,
      });

      return created;
    });

    res.status(201).json({
      withdrawal,
      message: 'Withdrawal request submitted and pending verification.',
    });
  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.message === 'INSUFFICIENT_ELIGIBLE_BALANCE') {
        res.status(400).json({
          error:
            'Insufficient eligible withdrawable balance. Welcome promotional credit (₵1,000.00) cannot be withdrawn.',
        });
        return;
      }
      if (err.message === 'LIMIT_EXCEEDED') {
        res.status(400).json({ error: 'Amount exceeds your account withdrawal limit.' });
        return;
      }
    }
    console.error('Withdrawal submit error:', err);
    res.status(500).json({ error: 'Failed to submit withdrawal request.' });
  }
});

export default router;
