import crypto from 'node:crypto';
import { Router } from 'express';
import { asc, count, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  adminAuditLogs,
  bpcInventory,
  bpcOrders,
  deposits,
  faqs,
  notifications,
  passwordResetTokens,
  platformSettings,
  referralRelationships,
  rewardClaims,
  rewardConfig,
  supportMessages,
  supportTickets,
  users,
  utilityPurchases,
  walletAccounts,
  walletLedger,
  withdrawals,
} from '../../db/schema.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../authMiddleware.ts';
import { generateReference, hashToken } from '../crypto.ts';
import { ensureDefaultsSeeded, getSettingsMap } from '../seed.ts';

const router = Router();
router.use(requireAuth, requireAdmin);

async function logAdminAction(
  adminUserId: number,
  action: string,
  targetType: string,
  targetId: string,
  details: string
) {
  await db.insert(adminAuditLogs).values({
    adminUserId,
    action,
    targetType,
    targetId,
    details,
  });
}

router.get('/overview', async (_req: AuthRequest, res) => {
  try {
    await ensureDefaultsSeeded();

    const [{ value: totalUsers }] = await db.select({ value: count() }).from(users);
    const [{ value: activeUsers }] = await db
      .select({ value: count() })
      .from(users)
      .where(eq(users.status, 'active'));
    const [{ value: pendingDeposits }] = await db
      .select({ value: count() })
      .from(deposits)
      .where(eq(deposits.status, 'pending'));
    const [{ value: pendingWithdrawals }] = await db
      .select({ value: count() })
      .from(withdrawals)
      .where(eq(withdrawals.status, 'pending'));
    const [{ value: availableBpc }] = await db
      .select({ value: count() })
      .from(bpcInventory)
      .where(eq(bpcInventory.status, 'available'));
    const [{ value: openTickets }] = await db
      .select({ value: count() })
      .from(supportTickets)
      .where(eq(supportTickets.status, 'open'));

    const walletTotals = await db
      .select({
        totalAvailablePesewas: sql<number>`COALESCE(SUM(${walletAccounts.availableBalancePesewas}), 0)`,
        totalPromoPesewas: sql<number>`COALESCE(SUM(${walletAccounts.promoCreditPesewas}), 0)`,
        totalPendingWithdrawalPesewas: sql<number>`COALESCE(SUM(${walletAccounts.pendingWithdrawalPesewas}), 0)`,
      })
      .from(walletAccounts);

    const [rewardCfg] = await db.select().from(rewardConfig).limit(1);
    const recentLedger = await db
      .select()
      .from(walletLedger)
      .orderBy(desc(walletLedger.createdAt))
      .limit(12);

    const auditLogs = await db
      .select()
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(20);

    res.json({
      stats: {
        totalUsers,
        activeUsers,
        pendingDeposits,
        pendingWithdrawals,
        availableBpc,
        openTickets,
        totalAvailablePesewas: Number(walletTotals[0]?.totalAvailablePesewas || 0),
        totalPromoPesewas: Number(walletTotals[0]?.totalPromoPesewas || 0),
        totalPendingWithdrawalPesewas: Number(
          walletTotals[0]?.totalPendingWithdrawalPesewas || 0
        ),
        rewardPoolPesewas: rewardCfg?.fundingPoolPesewas || 0,
      },
      recentLedger,
      auditLogs,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

// ---------------- USERS & WALLET LEDGER ----------------

router.get('/users', async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        accountId: users.accountId,
        firstName: users.firstName,
        lastName: users.lastName,
        fullName: users.fullName,
        username: users.username,
        email: users.email,
        phone: users.phone,
        country: users.country,
        role: users.role,
        status: users.status,
        referralCode: users.referralCode,
        createdAt: users.createdAt,
        availableBalancePesewas: walletAccounts.availableBalancePesewas,
        todayBalancePesewas: walletAccounts.todayBalancePesewas,
        promoCreditPesewas: walletAccounts.promoCreditPesewas,
        withdrawalLimitPesewas: walletAccounts.withdrawalLimitPesewas,
      })
      .from(users)
      .leftJoin(walletAccounts, eq(users.id, walletAccounts.userId))
      .orderBy(desc(users.createdAt));

    res.json({ users: rows });
  } catch (err) {
    console.error('Admin users fetch error:', err);
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

router.patch('/users/:id', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const targetId = Number(req.params.id);
    const { status, withdrawalLimitGhs, fullName, phone } = req.body as Record<string, unknown>;

    if (!Number.isInteger(targetId)) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (target.id === admin.id && status === 'suspended') {
      res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
      return;
    }

    const nextStatus =
      status === 'active' || status === 'suspended' ? status : target.status;

    await db
      .update(users)
      .set({
        status: nextStatus,
        fullName: fullName ? String(fullName).trim() : target.fullName,
        phone: phone ? String(phone).trim() : target.phone,
        updatedAt: new Date(),
      })
      .where(eq(users.id, targetId));

    if (withdrawalLimitGhs !== undefined) {
      const limitPesewas = Math.round(Number(withdrawalLimitGhs) * 100);
      if (Number.isFinite(limitPesewas) && limitPesewas >= 0) {
        await db
          .update(walletAccounts)
          .set({ withdrawalLimitPesewas: limitPesewas, updatedAt: new Date() })
          .where(eq(walletAccounts.userId, targetId));
      }
    }

    await logAdminAction(
      admin.id,
      'USER_UPDATED',
      'user',
      String(targetId),
      `Updated user ${target.username}: status=${nextStatus}`
    );

    res.json({ ok: true });
  } catch (err) {
    console.error('Admin update user error:', err);
    res.status(500).json({ error: 'Unable to update user.' });
  }
});

router.post('/users/:id/wallet-adjustment', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const targetId = Number(req.params.id);
    const { direction, amountGhs, reason } = req.body as Record<string, unknown>;
    const dir = String(direction || 'credit').trim();
    const amountNum = Number(amountGhs);
    const amountPesewas = Math.round(amountNum * 100);
    const cleanReason = String(reason || '').trim();

    if (!Number.isInteger(targetId) || !['credit', 'debit'].includes(dir)) {
      res.status(400).json({ error: 'Invalid adjustment parameters.' });
      return;
    }
    if (!Number.isFinite(amountNum) || amountPesewas <= 0) {
      res.status(400).json({ error: 'Enter a positive GHS amount.' });
      return;
    }
    if (!cleanReason) {
      res.status(400).json({ error: 'Audit reason is required for wallet adjustments.' });
      return;
    }

    const reference = generateReference('ADJ');
    await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(walletAccounts)
        .where(eq(walletAccounts.userId, targetId))
        .for('update');

      if (!wallet) throw new Error('WALLET_NOT_FOUND');

      if (dir === 'debit' && wallet.availableBalancePesewas < amountPesewas) {
        throw new Error('INSUFFICIENT_BALANCE');
      }

      const nextBalance =
        dir === 'credit'
          ? wallet.availableBalancePesewas + amountPesewas
          : wallet.availableBalancePesewas - amountPesewas;

      await tx
        .update(walletAccounts)
        .set({
          availableBalancePesewas: nextBalance,
          todayBalancePesewas:
            dir === 'credit'
              ? wallet.todayBalancePesewas + amountPesewas
              : wallet.todayBalancePesewas,
          updatedAt: new Date(),
        })
        .where(eq(walletAccounts.userId, targetId));

      await tx.insert(walletLedger).values({
        userId: targetId,
        reference,
        entryType: 'admin_adjustment',
        direction: dir,
        amountPesewas,
        balanceType: 'available',
        status: 'completed',
        description: `Admin ${dir}: ${cleanReason}`,
      });

      await tx.insert(adminAuditLogs).values({
        adminUserId: admin.id,
        action: 'WALLET_LEDGER_ADJUSTMENT',
        targetType: 'wallet',
        targetId: String(targetId),
        details: `${dir.toUpperCase()} ₵${(amountPesewas / 100).toFixed(2)} (${reference}) — ${cleanReason}`,
      });
    });

    res.json({ ok: true, reference });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'INSUFFICIENT_BALANCE') {
      res.status(400).json({ error: 'User does not have enough available balance for debit.' });
      return;
    }
    console.error('Admin wallet adjustment error:', err);
    res.status(500).json({ error: 'Failed to adjust wallet balance.' });
  }
});

router.post('/users/:id/issue-reset-code', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const targetId = Number(req.params.id);
    const rawCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const tokenHash = hashToken(rawCode);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await db.insert(passwordResetTokens).values({
      userId: targetId,
      tokenHash,
      expiresAt,
    });

    await logAdminAction(
      admin.id,
      'PASSWORD_RESET_ISSUED',
      'user',
      String(targetId),
      'Issued 30-minute password reset verification code.'
    );

    res.json({ resetCode: rawCode, expiresAt: expiresAt.toISOString() });
  } catch (err) {
    console.error('Issue reset code error:', err);
    res.status(500).json({ error: 'Unable to issue reset code.' });
  }
});

// ---------------- DEPOSITS ----------------

router.get('/deposits', async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: deposits.id,
        userId: deposits.userId,
        reference: deposits.reference,
        amountPesewas: deposits.amountPesewas,
        channel: deposits.channel,
        provider: deposits.provider,
        payerIdentifier: deposits.payerIdentifier,
        status: deposits.status,
        providerResponse: deposits.providerResponse,
        createdAt: deposits.createdAt,
        verifiedAt: deposits.verifiedAt,
        userFullName: users.fullName,
        userUsername: users.username,
      })
      .from(deposits)
      .innerJoin(users, eq(deposits.userId, users.id))
      .orderBy(desc(deposits.createdAt))
      .limit(100);

    res.json({ deposits: rows });
  } catch (err) {
    console.error('Admin deposits fetch error:', err);
    res.status(500).json({ error: 'Unable to load deposits.' });
  }
});

router.post('/deposits/:id/verify', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const depId = Number(req.params.id);

    await db.transaction(async (tx) => {
      const [dep] = await tx.select().from(deposits).where(eq(deposits.id, depId)).for('update');
      if (!dep) throw new Error('NOT_FOUND');
      if (dep.status === 'verified') throw new Error('ALREADY_VERIFIED');

      await tx
        .update(deposits)
        .set({
          status: 'verified',
          providerResponse: `Verified by Admin (${admin.username})`,
          reviewedByUserId: admin.id,
          verifiedAt: new Date(),
        })
        .where(eq(deposits.id, dep.id));

      await tx
        .update(walletAccounts)
        .set({
          availableBalancePesewas: sql`${walletAccounts.availableBalancePesewas} + ${dep.amountPesewas}`,
          todayBalancePesewas: sql`${walletAccounts.todayBalancePesewas} + ${dep.amountPesewas}`,
          updatedAt: new Date(),
        })
        .where(eq(walletAccounts.userId, dep.userId));

      await tx
        .update(walletLedger)
        .set({ status: 'completed' })
        .where(eq(walletLedger.reference, dep.reference));

      await tx.insert(notifications).values({
        userId: dep.userId,
        title: 'Deposit Verified',
        body: `₵${(dep.amountPesewas / 100).toFixed(2)} deposit (${dep.reference}) has been verified and credited to your Available Balance.`,
        category: 'deposit',
      });

      await tx.insert(adminAuditLogs).values({
        adminUserId: admin.id,
        action: 'DEPOSIT_VERIFIED',
        targetType: 'deposit',
        targetId: dep.reference,
        details: `Verified ₵${(dep.amountPesewas / 100).toFixed(2)} for user #${dep.userId}`,
      });
    });

    res.json({ ok: true });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'ALREADY_VERIFIED') {
      res.status(400).json({ error: 'Deposit is already verified.' });
      return;
    }
    console.error('Admin verify deposit error:', err);
    res.status(500).json({ error: 'Unable to verify deposit.' });
  }
});

router.post('/deposits/:id/reject', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const depId = Number(req.params.id);
    const reason = String((req.body as { reason?: string })?.reason || 'Payment proof not matched.');

    await db.transaction(async (tx) => {
      const [dep] = await tx.select().from(deposits).where(eq(deposits.id, depId)).for('update');
      if (!dep) throw new Error('NOT_FOUND');
      if (dep.status !== 'pending') throw new Error('NOT_PENDING');

      await tx
        .update(deposits)
        .set({
          status: 'rejected',
          providerResponse: reason,
          reviewedByUserId: admin.id,
        })
        .where(eq(deposits.id, dep.id));

      await tx
        .update(walletLedger)
        .set({ status: 'rejected' })
        .where(eq(walletLedger.reference, dep.reference));

      await tx.insert(adminAuditLogs).values({
        adminUserId: admin.id,
        action: 'DEPOSIT_REJECTED',
        targetType: 'deposit',
        targetId: dep.reference,
        details: `Rejected deposit ${dep.reference}: ${reason}`,
      });
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Admin reject deposit error:', err);
    res.status(500).json({ error: 'Unable to reject deposit.' });
  }
});

// ---------------- WITHDRAWALS ----------------

router.get('/withdrawals', async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: withdrawals.id,
        userId: withdrawals.userId,
        reference: withdrawals.reference,
        methodType: withdrawals.methodType,
        provider: withdrawals.provider,
        accountHolderName: withdrawals.accountHolderName,
        accountNumber: withdrawals.accountNumber,
        amountPesewas: withdrawals.amountPesewas,
        description: withdrawals.description,
        status: withdrawals.status,
        adminNote: withdrawals.adminNote,
        createdAt: withdrawals.createdAt,
        reviewedAt: withdrawals.reviewedAt,
        completedAt: withdrawals.completedAt,
        userFullName: users.fullName,
        userUsername: users.username,
      })
      .from(withdrawals)
      .innerJoin(users, eq(withdrawals.userId, users.id))
      .orderBy(desc(withdrawals.createdAt))
      .limit(100);

    res.json({ withdrawals: rows });
  } catch (err) {
    console.error('Admin withdrawals error:', err);
    res.status(500).json({ error: 'Unable to load withdrawals.' });
  }
});

router.post('/withdrawals/:id/status', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const withdrawalId = Number(req.params.id);
    const { status, adminNote } = req.body as { status?: string; adminNote?: string };
    const nextStatus = String(status || '').trim();

    if (!['approved', 'rejected', 'completed'].includes(nextStatus)) {
      res.status(400).json({ error: 'Status must be approved, completed, or rejected.' });
      return;
    }

    await db.transaction(async (tx) => {
      const [w] = await tx
        .select()
        .from(withdrawals)
        .where(eq(withdrawals.id, withdrawalId))
        .for('update');

      if (!w) throw new Error('NOT_FOUND');
      if (w.status === 'completed' || w.status === 'rejected') {
        throw new Error('FINAL_STATUS');
      }

      if (nextStatus === 'approved') {
        await tx
          .update(withdrawals)
          .set({
            status: 'approved',
            adminNote: adminNote || 'Approved for payout disbursement.',
            reviewedByUserId: admin.id,
            reviewedAt: new Date(),
          })
          .where(eq(withdrawals.id, w.id));

        await tx
          .update(walletLedger)
          .set({ status: 'approved' })
          .where(eq(walletLedger.reference, w.reference));
      } else if (nextStatus === 'completed') {
        await tx
          .update(withdrawals)
          .set({
            status: 'completed',
            adminNote: adminNote || 'Payout confirmed and disbursed.',
            reviewedByUserId: admin.id,
            reviewedAt: w.reviewedAt || new Date(),
            completedAt: new Date(),
          })
          .where(eq(withdrawals.id, w.id));

        await tx
          .update(walletAccounts)
          .set({
            pendingWithdrawalPesewas: sql`GREATEST(0, ${walletAccounts.pendingWithdrawalPesewas} - ${w.amountPesewas})`,
            updatedAt: new Date(),
          })
          .where(eq(walletAccounts.userId, w.userId));

        await tx
          .update(walletLedger)
          .set({ status: 'completed' })
          .where(eq(walletLedger.reference, w.reference));

        await tx.insert(notifications).values({
          userId: w.userId,
          title: 'Withdrawal Completed',
          body: `Your withdrawal of ₵${(w.amountPesewas / 100).toFixed(2)} (${w.reference}) to ${w.provider} has been completed.`,
          category: 'withdrawal',
        });
      } else if (nextStatus === 'rejected') {
        await tx
          .update(withdrawals)
          .set({
            status: 'rejected',
            adminNote: adminNote || 'Withdrawal rejected; funds returned to Available Balance.',
            reviewedByUserId: admin.id,
            reviewedAt: new Date(),
          })
          .where(eq(withdrawals.id, w.id));

        await tx
          .update(walletAccounts)
          .set({
            availableBalancePesewas: sql`${walletAccounts.availableBalancePesewas} + ${w.amountPesewas}`,
            pendingWithdrawalPesewas: sql`GREATEST(0, ${walletAccounts.pendingWithdrawalPesewas} - ${w.amountPesewas})`,
            updatedAt: new Date(),
          })
          .where(eq(walletAccounts.userId, w.userId));

        await tx
          .update(walletLedger)
          .set({ status: 'rejected' })
          .where(eq(walletLedger.reference, w.reference));

        await tx.insert(walletLedger).values({
          userId: w.userId,
          reference: `${w.reference}-RFD`,
          entryType: 'refund',
          direction: 'credit',
          amountPesewas: w.amountPesewas,
          balanceType: 'available',
          status: 'completed',
          description: `Refund for rejected withdrawal ${w.reference}`,
        });

        await tx.insert(notifications).values({
          userId: w.userId,
          title: 'Withdrawal Rejected',
          body: `Withdrawal ${w.reference} was rejected and ₵${(w.amountPesewas / 100).toFixed(2)} was returned to your Available Balance.`,
          category: 'withdrawal',
        });
      }

      await tx.insert(adminAuditLogs).values({
        adminUserId: admin.id,
        action: `WITHDRAWAL_${nextStatus.toUpperCase()}`,
        targetType: 'withdrawal',
        targetId: w.reference,
        details: `Set withdrawal ${w.reference} (₵${(w.amountPesewas / 100).toFixed(2)}) to ${nextStatus}`,
      });
    });

    res.json({ ok: true });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'FINAL_STATUS') {
      res.status(400).json({ error: 'Withdrawal has already reached a final status.' });
      return;
    }
    console.error('Admin withdrawal update error:', err);
    res.status(500).json({ error: 'Unable to update withdrawal.' });
  }
});

// ---------------- BPC INVENTORY & ORDERS ----------------

router.get('/bpc', async (_req: AuthRequest, res) => {
  try {
    const inventory = await db
      .select()
      .from(bpcInventory)
      .orderBy(desc(bpcInventory.id))
      .limit(100);

    const orders = await db
      .select({
        id: bpcOrders.id,
        userId: bpcOrders.userId,
        reference: bpcOrders.reference,
        quantity: bpcOrders.quantity,
        totalAmountPesewas: bpcOrders.totalAmountPesewas,
        paymentMethod: bpcOrders.paymentMethod,
        paymentStatus: bpcOrders.paymentStatus,
        orderStatus: bpcOrders.orderStatus,
        providerReference: bpcOrders.providerReference,
        issuedCodesJson: bpcOrders.issuedCodesJson,
        createdAt: bpcOrders.createdAt,
        userFullName: users.fullName,
        userUsername: users.username,
      })
      .from(bpcOrders)
      .innerJoin(users, eq(bpcOrders.userId, users.id))
      .orderBy(desc(bpcOrders.createdAt))
      .limit(100);

    res.json({ inventory, orders });
  } catch (err) {
    console.error('Admin BPC fetch error:', err);
    res.status(500).json({ error: 'Unable to load BPC management data.' });
  }
});

router.post('/bpc/inventory', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const { codesText, generateCount, batchLabel } = req.body as Record<string, unknown>;
    const label = String(batchLabel || 'Admin Batch').trim();
    const codes: string[] = [];

    if (codesText && String(codesText).trim()) {
      const lines = String(codesText)
        .split(/[\n,]+/)
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
      codes.push(...lines);
    } else if (generateCount) {
      const countNum = Number(generateCount);
      if (!Number.isInteger(countNum) || countNum < 1 || countNum > 100) {
        res.status(400).json({ error: 'Generate between 1 and 100 BPC codes at once.' });
        return;
      }
      for (let i = 0; i < countNum; i++) {
        codes.push(`BPC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`);
      }
    }

    if (codes.length === 0) {
      res.status(400).json({ error: 'Provide BPC codes or choose a batch count to add.' });
      return;
    }

    await db
      .insert(bpcInventory)
      .values(codes.map((code) => ({ code, batchLabel: label, status: 'available' })))
      .onConflictDoNothing({ target: bpcInventory.code });

    await logAdminAction(
      admin.id,
      'BPC_INVENTORY_ADDED',
      'bpc_inventory',
      label,
      `Added ${codes.length} BPC code(s) to batch "${label}".`
    );

    res.status(201).json({ added: codes.length });
  } catch (err) {
    console.error('Admin add BPC inventory error:', err);
    res.status(500).json({ error: 'Failed to add BPC inventory.' });
  }
});

router.post('/bpc/orders/:id/fulfill', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const orderId = Number(req.params.id);

    await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(bpcOrders)
        .where(eq(bpcOrders.id, orderId))
        .for('update');

      if (!order) throw new Error('NOT_FOUND');
      if (order.orderStatus === 'fulfilled') throw new Error('ALREADY_FULFILLED');

      const stockRes = await tx.execute(
        sql`SELECT id, code FROM bpc_inventory WHERE status = 'available' ORDER BY id ASC LIMIT ${order.quantity} FOR UPDATE SKIP LOCKED`
      );
      const pickedRows = stockRes.rows as Array<{ id: number; code: string }>;
      if (pickedRows.length < order.quantity) {
        throw new Error('LOW_STOCK');
      }

      const issuedCodes = pickedRows.map((r) => r.code);

      await tx
        .update(bpcOrders)
        .set({
          paymentStatus: 'paid',
          orderStatus: 'fulfilled',
          issuedCodesJson: JSON.stringify(issuedCodes),
          paidAt: new Date(),
        })
        .where(eq(bpcOrders.id, order.id));

      for (const picked of pickedRows) {
        await tx
          .update(bpcInventory)
          .set({
            status: 'issued',
            assignedOrderId: order.id,
            assignedUserId: order.userId,
            issuedAt: new Date(),
          })
          .where(eq(bpcInventory.id, picked.id));
      }

      await tx
        .update(walletLedger)
        .set({ status: 'completed' })
        .where(eq(walletLedger.reference, order.reference));

      await tx.insert(notifications).values({
        userId: order.userId,
        title: 'BPC Order Fulfilled',
        body: `Your BPC order ${order.reference} is verified and ${order.quantity} code(s) are ready.`,
        category: 'bpc',
      });

      await tx.insert(adminAuditLogs).values({
        adminUserId: admin.id,
        action: 'BPC_ORDER_FULFILLED',
        targetType: 'bpc_order',
        targetId: order.reference,
        details: `Confirmed payment and issued ${order.quantity} BPC code(s).`,
      });
    });

    res.json({ ok: true });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'LOW_STOCK') {
      res.status(400).json({ error: 'Not enough available BPC codes in inventory.' });
      return;
    }
    console.error('Admin fulfill BPC error:', err);
    res.status(500).json({ error: 'Unable to fulfill BPC order.' });
  }
});

// ---------------- UTILITIES ----------------

router.get('/utilities', async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: utilityPurchases.id,
        userId: utilityPurchases.userId,
        reference: utilityPurchases.reference,
        category: utilityPurchases.category,
        provider: utilityPurchases.provider,
        customerNumber: utilityPurchases.customerNumber,
        packageName: utilityPurchases.packageName,
        amountPesewas: utilityPurchases.amountPesewas,
        status: utilityPurchases.status,
        providerResponse: utilityPurchases.providerResponse,
        tokenOrPin: utilityPurchases.tokenOrPin,
        createdAt: utilityPurchases.createdAt,
        userFullName: users.fullName,
        userUsername: users.username,
      })
      .from(utilityPurchases)
      .innerJoin(users, eq(utilityPurchases.userId, users.id))
      .orderBy(desc(utilityPurchases.createdAt))
      .limit(100);

    res.json({ utilities: rows });
  } catch (err) {
    console.error('Admin utilities error:', err);
    res.status(500).json({ error: 'Unable to load utility transactions.' });
  }
});

router.post('/utilities/:id/process', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const utilId = Number(req.params.id);
    const { status, providerResponse, tokenOrPin } = req.body as {
      status?: string;
      providerResponse?: string;
      tokenOrPin?: string;
    };

    if (!['successful', 'failed'].includes(String(status))) {
      res.status(400).json({ error: 'Status must be successful or failed.' });
      return;
    }

    await db.transaction(async (tx) => {
      const [u] = await tx
        .select()
        .from(utilityPurchases)
        .where(eq(utilityPurchases.id, utilId))
        .for('update');
      if (!u) throw new Error('NOT_FOUND');
      if (u.status !== 'pending') throw new Error('ALREADY_PROCESSED');

      if (status === 'failed') {
        await tx
          .update(walletAccounts)
          .set({
            availableBalancePesewas: sql`${walletAccounts.availableBalancePesewas} + ${u.amountPesewas}`,
            updatedAt: new Date(),
          })
          .where(eq(walletAccounts.userId, u.userId));

        await tx
          .update(walletLedger)
          .set({ status: 'failed' })
          .where(eq(walletLedger.reference, u.reference));

        await tx.insert(walletLedger).values({
          userId: u.userId,
          reference: `${u.reference}-RFD`,
          entryType: 'refund',
          direction: 'credit',
          amountPesewas: u.amountPesewas,
          balanceType: 'available',
          status: 'completed',
          description: `Refund for failed utility ${u.reference}`,
        });
      } else {
        await tx
          .update(walletLedger)
          .set({ status: 'completed' })
          .where(eq(walletLedger.reference, u.reference));
      }

      await tx
        .update(utilityPurchases)
        .set({
          status: String(status),
          providerResponse:
            providerResponse ||
            (status === 'successful'
              ? 'Confirmed and settled by administrator.'
              : 'Failed at utility provider; refunded to Available Balance.'),
          tokenOrPin: tokenOrPin || null,
        })
        .where(eq(utilityPurchases.id, u.id));

      await tx.insert(adminAuditLogs).values({
        adminUserId: admin.id,
        action: `UTILITY_${String(status).toUpperCase()}`,
        targetType: 'utility',
        targetId: u.reference,
        details: `Marked utility ${u.reference} as ${status}`,
      });
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Admin process utility error:', err);
    res.status(500).json({ error: 'Unable to process utility transaction.' });
  }
});

// ---------------- REWARDS & REFERRALS ----------------

router.get('/rewards', async (_req: AuthRequest, res) => {
  try {
    await ensureDefaultsSeeded();
    const [config] = await db.select().from(rewardConfig).limit(1);
    const claims = await db
      .select({
        id: rewardClaims.id,
        reference: rewardClaims.reference,
        amountPesewas: rewardClaims.amountPesewas,
        status: rewardClaims.status,
        nextEligibleAt: rewardClaims.nextEligibleAt,
        createdAt: rewardClaims.createdAt,
        userFullName: users.fullName,
        userUsername: users.username,
      })
      .from(rewardClaims)
      .innerJoin(users, eq(rewardClaims.userId, users.id))
      .orderBy(desc(rewardClaims.createdAt))
      .limit(100);

    res.json({ config, claims });
  } catch (err) {
    console.error('Admin rewards fetch error:', err);
    res.status(500).json({ error: 'Unable to load reward records.' });
  }
});

router.patch('/rewards/config', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const {
      isEnabled,
      isFunded,
      fundingPoolGhs,
      rewardAmountGhs,
      intervalHours,
      requireVerifiedDeposit,
      eligibilityNote,
    } = req.body as Record<string, unknown>;

    const [existing] = await db.select().from(rewardConfig).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Reward config missing.' });
      return;
    }

    const poolPesewas =
      fundingPoolGhs !== undefined
        ? Math.max(0, Math.round(Number(fundingPoolGhs) * 100))
        : existing.fundingPoolPesewas;
    const rewardPesewas =
      rewardAmountGhs !== undefined
        ? Math.max(100, Math.round(Number(rewardAmountGhs) * 100))
        : existing.rewardAmountPesewas;
    const hours =
      intervalHours !== undefined
        ? Math.max(1, Math.min(48, Math.round(Number(intervalHours))))
        : existing.intervalHours;

    const [updated] = await db
      .update(rewardConfig)
      .set({
        isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : existing.isEnabled,
        isFunded: isFunded !== undefined ? Boolean(isFunded) : existing.isFunded,
        fundingPoolPesewas: poolPesewas,
        rewardAmountPesewas: rewardPesewas,
        intervalHours: hours,
        requireVerifiedDeposit:
          requireVerifiedDeposit !== undefined
            ? Boolean(requireVerifiedDeposit)
            : existing.requireVerifiedDeposit,
        eligibilityNote: eligibilityNote
          ? String(eligibilityNote).trim()
          : existing.eligibilityNote,
        updatedAt: new Date(),
      })
      .where(eq(rewardConfig.id, existing.id))
      .returning();

    await logAdminAction(
      admin.id,
      'REWARD_CONFIG_UPDATED',
      'reward_config',
      String(existing.id),
      `Enabled=${updated.isEnabled}, Funded=${updated.isFunded}, Pool=₵${(updated.fundingPoolPesewas / 100).toFixed(2)}, Reward=₵${(updated.rewardAmountPesewas / 100).toFixed(2)}`
    );

    res.json({ config: updated });
  } catch (err) {
    console.error('Admin update reward config error:', err);
    res.status(500).json({ error: 'Unable to update reward configuration.' });
  }
});

router.get('/referrals', async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: referralRelationships.id,
        level: referralRelationships.level,
        createdAt: referralRelationships.createdAt,
        memberName: users.fullName,
        memberUsername: users.username,
        ancestorUserId: referralRelationships.ancestorUserId,
      })
      .from(referralRelationships)
      .innerJoin(users, eq(referralRelationships.userId, users.id))
      .orderBy(desc(referralRelationships.createdAt))
      .limit(100);

    res.json({ referrals: rows });
  } catch (err) {
    console.error('Admin referrals error:', err);
    res.status(500).json({ error: 'Unable to load referral tree.' });
  }
});

// ---------------- SUPPORT, FAQS, NOTIFICATIONS & SETTINGS ----------------

router.get('/support', async (_req: AuthRequest, res) => {
  try {
    const tickets = await db
      .select({
        id: supportTickets.id,
        ticketNumber: supportTickets.ticketNumber,
        subject: supportTickets.subject,
        category: supportTickets.category,
        transactionRef: supportTickets.transactionRef,
        status: supportTickets.status,
        createdAt: supportTickets.createdAt,
        updatedAt: supportTickets.updatedAt,
        userFullName: users.fullName,
        userUsername: users.username,
        userEmail: users.email,
      })
      .from(supportTickets)
      .innerJoin(users, eq(supportTickets.userId, users.id))
      .orderBy(desc(supportTickets.updatedAt));

    const enriched = await Promise.all(
      tickets.map(async (t) => {
        const msgs = await db
          .select()
          .from(supportMessages)
          .where(eq(supportMessages.ticketId, t.id))
          .orderBy(asc(supportMessages.createdAt));
        return { ...t, messages: msgs };
      })
    );

    res.json({ tickets: enriched });
  } catch (err) {
    console.error('Admin support error:', err);
    res.status(500).json({ error: 'Unable to load support tickets.' });
  }
});

router.post('/support/:id/reply', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const ticketId = Number(req.params.id);
    const { message, status } = req.body as { message?: string; status?: string };
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) {
      res.status(400).json({ error: 'Reply message is required.' });
      return;
    }

    const [ticket] = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.id, ticketId))
      .limit(1);

    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }

    const [msg] = await db
      .insert(supportMessages)
      .values({
        ticketId: ticket.id,
        senderUserId: admin.id,
        senderRole: 'admin',
        message: cleanMsg,
      })
      .returning();

    const nextStatus =
      status && ['open', 'in_progress', 'resolved', 'closed'].includes(status)
        ? status
        : 'in_progress';

    await db
      .update(supportTickets)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(supportTickets.id, ticket.id));

    await db.insert(notifications).values({
      userId: ticket.userId,
      title: `Support Reply (${ticket.ticketNumber})`,
      body: `An agent replied to your support ticket: "${ticket.subject}".`,
      category: 'support',
    });

    res.status(201).json({ message: msg });
  } catch (err) {
    console.error('Admin support reply error:', err);
    res.status(500).json({ error: 'Unable to send support reply.' });
  }
});

router.post('/faqs', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const { question, answer, category, sortOrder } = req.body as Record<string, unknown>;
    const q = String(question || '').trim();
    const a = String(answer || '').trim();
    const c = String(category || 'General').trim();
    if (!q || !a) {
      res.status(400).json({ error: 'Question and answer are required.' });
      return;
    }
    const [created] = await db
      .insert(faqs)
      .values({
        question: q,
        answer: a,
        category: c,
        sortOrder: Number(sortOrder || 0),
        isPublished: true,
      })
      .returning();

    await logAdminAction(admin.id, 'FAQ_CREATED', 'faq', String(created.id), `Created FAQ "${q}"`);
    res.status(201).json({ faq: created });
  } catch (err) {
    console.error('Admin create FAQ error:', err);
    res.status(500).json({ error: 'Unable to create FAQ.' });
  }
});

router.patch('/faqs/:id', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const id = Number(req.params.id);
    const { question, answer, category, isPublished } = req.body as Record<string, unknown>;

    const [existing] = await db.select().from(faqs).where(eq(faqs.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'FAQ not found.' });
      return;
    }

    const [updated] = await db
      .update(faqs)
      .set({
        question: question ? String(question).trim() : existing.question,
        answer: answer ? String(answer).trim() : existing.answer,
        category: category ? String(category).trim() : existing.category,
        isPublished: isPublished !== undefined ? Boolean(isPublished) : existing.isPublished,
        updatedAt: new Date(),
      })
      .where(eq(faqs.id, id))
      .returning();

    await logAdminAction(admin.id, 'FAQ_UPDATED', 'faq', String(id), `Updated FAQ #${id}`);
    res.json({ faq: updated });
  } catch (err) {
    console.error('Admin update FAQ error:', err);
    res.status(500).json({ error: 'Unable to update FAQ.' });
  }
});

router.delete('/faqs/:id', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const id = Number(req.params.id);
    await db.delete(faqs).where(eq(faqs.id, id));
    await logAdminAction(admin.id, 'FAQ_DELETED', 'faq', String(id), `Deleted FAQ #${id}`);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Admin delete FAQ error:', err);
    res.status(500).json({ error: 'Unable to delete FAQ.' });
  }
});

router.post('/notifications', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const { userId, title, body, category } = req.body as Record<string, unknown>;
    const cleanTitle = String(title || '').trim();
    const cleanBody = String(body || '').trim();
    if (!cleanTitle || !cleanBody) {
      res.status(400).json({ error: 'Notification title and message are required.' });
      return;
    }

    const [created] = await db
      .insert(notifications)
      .values({
        userId: userId ? Number(userId) : null,
        title: cleanTitle,
        body: cleanBody,
        category: String(category || 'announcement'),
      })
      .returning();

    await logAdminAction(
      admin.id,
      'NOTIFICATION_SENT',
      'notification',
      String(created.id),
      `Sent notification "${cleanTitle}"`
    );

    res.status(201).json({ notification: created });
  } catch (err) {
    console.error('Admin notification error:', err);
    res.status(500).json({ error: 'Failed to send notification.' });
  }
});

router.get('/settings', async (_req: AuthRequest, res) => {
  try {
    const settings = await getSettingsMap();
    res.json({ settings });
  } catch (err) {
    console.error('Admin get settings error:', err);
    res.status(500).json({ error: 'Unable to load settings.' });
  }
});

router.put('/settings', async (req: AuthRequest, res) => {
  try {
    const admin = req.authUser!;
    const updates = (req.body as { settings?: Record<string, string> })?.settings;
    if (!updates || typeof updates !== 'object') {
      res.status(400).json({ error: 'Provide a settings map.' });
      return;
    }

    const allowedKeys = new Set([
      'bank_name',
      'bank_account_name',
      'bank_account_number',
      'momo_provider',
      'momo_merchant_name',
      'momo_number',
      'telegram_url',
      'whatsapp_url',
      'apk_download_url',
      'min_withdrawal_pesewas',
      'max_withdrawal_pesewas',
      'bpc_price_pesewas',
      'promo_conditions',
      'support_email',
      'support_phone',
    ]);

    for (const [key, rawVal] of Object.entries(updates)) {
      if (!allowedKeys.has(key)) continue;
      const val = String(rawVal ?? '').trim();
      await db
        .insert(platformSettings)
        .values({ key, value: val, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: platformSettings.key,
          set: { value: val, updatedAt: new Date() },
        });
    }

    await logAdminAction(
      admin.id,
      'SETTINGS_UPDATED',
      'platform_settings',
      'global',
      `Updated platform settings (${Object.keys(updates).join(', ')})`
    );

    const settings = await getSettingsMap();
    res.json({ settings });
  } catch (err) {
    console.error('Admin update settings error:', err);
    res.status(500).json({ error: 'Unable to save platform settings.' });
  }
});

router.get('/audit-logs', async (_req: AuthRequest, res) => {
  try {
    const logs = await db
      .select({
        id: adminAuditLogs.id,
        action: adminAuditLogs.action,
        targetType: adminAuditLogs.targetType,
        targetId: adminAuditLogs.targetId,
        details: adminAuditLogs.details,
        createdAt: adminAuditLogs.createdAt,
        adminUsername: users.username,
      })
      .from(adminAuditLogs)
      .innerJoin(users, eq(adminAuditLogs.adminUserId, users.id))
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(100);

    res.json({ logs });
  } catch (err) {
    console.error('Admin audit logs error:', err);
    res.status(500).json({ error: 'Unable to load audit logs.' });
  }
});

export default router;
