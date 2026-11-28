import { Router } from 'express';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bpcInventory,
  bpcOrders,
  deposits,
  notifications,
  rewardClaims,
  rewardConfig,
  utilityPurchases,
  walletAccounts,
  walletLedger,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../authMiddleware.ts';
import { generateReference } from '../crypto.ts';
import {
  dispatchUtilityOrder,
  initializePaystackTransaction,
  verifyPaystackTransaction,
} from '../providers.ts';
import { ensureDefaultsSeeded, getSettingsMap } from '../seed.ts';

const router = Router();

const UTILITY_CATALOG = {
  airtime: [
    { id: 'mtn-gh', name: 'MTN Ghana', minGhs: 1, maxGhs: 1000 },
    { id: 'telecel-gh', name: 'Telecel Ghana', minGhs: 1, maxGhs: 1000 },
    { id: 'at-gh', name: 'AT Ghana', minGhs: 1, maxGhs: 1000 },
  ],
  data: [
    {
      provider: 'MTN Ghana',
      plans: [
        { code: 'MTN-1GB', name: 'MTN 1GB Flexi Data', priceGhs: 10 },
        { code: 'MTN-3GB', name: 'MTN 3GB Monthly Bundle', priceGhs: 25 },
        { code: 'MTN-10GB', name: 'MTN 10GB Mega Bundle', priceGhs: 65 },
        { code: 'MTN-25GB', name: 'MTN 25GB Pro Bundle', priceGhs: 140 },
      ],
    },
    {
      provider: 'Telecel Ghana',
      plans: [
        { code: 'TEL-2GB', name: 'Telecel 2GB Stream Bundle', priceGhs: 15 },
        { code: 'TEL-6GB', name: 'Telecel 6GB Monthly', priceGhs: 40 },
        { code: 'TEL-15GB', name: 'Telecel 15GB Home Pack', priceGhs: 95 },
      ],
    },
    {
      provider: 'AT Ghana',
      plans: [
        { code: 'AT-2GB', name: 'AT BigTime 2.5GB', priceGhs: 12 },
        { code: 'AT-8GB', name: 'AT BigTime 8GB', priceGhs: 38 },
        { code: 'AT-20GB', name: 'AT BigTime 20GB', priceGhs: 85 },
      ],
    },
  ],
  electricity: [
    { id: 'ecg-prepaid', name: 'ECG Prepaid', supportsPostpaid: false, minGhs: 10, maxGhs: 5000 },
    { id: 'ecg-postpaid', name: 'ECG Postpaid', supportsPostpaid: true, minGhs: 20, maxGhs: 10000 },
    { id: 'nedco-prepaid', name: 'NEDCo Prepaid', supportsPostpaid: false, minGhs: 10, maxGhs: 5000 },
  ],
  tv: [
    {
      provider: 'DStv Ghana',
      packages: [
        { code: 'DSTV-PADI', name: 'DStv Padi', priceGhs: 55 },
        { code: 'DSTV-YANGA', name: 'DStv Yanga', priceGhs: 95 },
        { code: 'DSTV-CONFAM', name: 'DStv Confam', priceGhs: 185 },
        { code: 'DSTV-COMPACT', name: 'DStv Compact', priceGhs: 295 },
        { code: 'DSTV-PREMIUM', name: 'DStv Premium', priceGhs: 725 },
      ],
    },
    {
      provider: 'GOtv Ghana',
      packages: [
        { code: 'GOTV-LITE', name: 'GOtv Lite', priceGhs: 30 },
        { code: 'GOTV-JINJA', name: 'GOtv Jinja', priceGhs: 60 },
        { code: 'GOTV-JOLI', name: 'GOtv Jolli', priceGhs: 95 },
        { code: 'GOTV-MAX', name: 'GOtv Max', priceGhs: 145 },
      ],
    },
    {
      provider: 'StarTimes Ghana',
      packages: [
        { code: 'STAR-NOVA', name: 'StarTimes Nova', priceGhs: 35 },
        { code: 'STAR-BASIC', name: 'StarTimes Basic', priceGhs: 65 },
        { code: 'STAR-SUPER', name: 'StarTimes Super', priceGhs: 120 },
      ],
    },
  ],
};

// ---------------- BPC PURCHASE ----------------

router.get('/bpc/info', requireAuth, async (req: AuthRequest, res) => {
  try {
    const settings = await getSettingsMap();
    const unitPricePesewas = Number(settings.bpc_price_pesewas || 30000);
    const [{ value: availableStock }] = await db
      .select({ value: count() })
      .from(bpcInventory)
      .where(eq(bpcInventory.status, 'available'));

    const orders = await db
      .select()
      .from(bpcOrders)
      .where(eq(bpcOrders.userId, req.authUser!.id))
      .orderBy(desc(bpcOrders.createdAt))
      .limit(50);

    res.json({
      product: {
        name: 'BPC Code',
        unitPricePesewas,
        availableStock,
        rules:
          'Welcome promotional credits (₵1,000.00) cannot be used to purchase BPC codes. Codes are issued strictly after verified payment.',
      },
      orders,
    });
  } catch (err) {
    console.error('BPC info error:', err);
    res.status(500).json({ error: 'Unable to load BPC product information.' });
  }
});

router.post('/bpc/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const { quantity, paymentMethod, externalReference } = req.body as Record<string, unknown>;
    const qty = Number(quantity);
    const method = String(paymentMethod || 'wallet').trim();

    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      res.status(400).json({ error: 'Quantity must be between 1 and 20 BPC codes.' });
      return;
    }
    if (!['wallet', 'bank_transfer', 'paystack'].includes(method)) {
      res.status(400).json({ error: 'Select a valid payment method.' });
      return;
    }

    const settings = await getSettingsMap();
    const unitPricePesewas = Number(settings.bpc_price_pesewas || 30000);
    const totalAmountPesewas = qty * unitPricePesewas;
    const reference = generateReference('BPC');

    if (method === 'paystack') {
      const [{ value: stock }] = await db
        .select({ value: count() })
        .from(bpcInventory)
        .where(eq(bpcInventory.status, 'available'));

      if (stock < qty) {
        res.status(400).json({
          error: `Only ${stock} BPC code(s) currently in stock. Contact admin to replenish inventory.`,
        });
        return;
      }

      const init = await initializePaystackTransaction({
        email: user.email,
        amountPesewas: totalAmountPesewas,
        reference,
        metadata: { userId: user.id, purpose: 'bpc_order', quantity: qty },
      });

      if (!init.configured) {
        res.status(400).json({ error: init.message });
        return;
      }

      const [order] = await db
        .insert(bpcOrders)
        .values({
          userId: user.id,
          reference,
          quantity: qty,
          unitPricePesewas,
          totalAmountPesewas,
          paymentMethod: 'paystack',
          paymentStatus: 'pending',
          orderStatus: 'awaiting_payment',
        })
        .returning();

      res.status(201).json({ order, paystack: init });
      return;
    }

    if (method === 'bank_transfer') {
      const extRef = String(externalReference || '').trim();
      if (!extRef) {
        res.status(400).json({
          error: 'Enter your Mobile Money or Bank Transfer payment reference for verification.',
        });
        return;
      }

      const [order] = await db
        .insert(bpcOrders)
        .values({
          userId: user.id,
          reference,
          quantity: qty,
          unitPricePesewas,
          totalAmountPesewas,
          paymentMethod: 'bank_transfer',
          paymentStatus: 'pending',
          orderStatus: 'awaiting_payment',
          providerReference: extRef,
        })
        .returning();

      await db.insert(walletLedger).values({
        userId: user.id,
        reference,
        entryType: 'bpc',
        direction: 'debit',
        amountPesewas: totalAmountPesewas,
        balanceType: 'available',
        status: 'pending',
        description: `BPC Order (${qty}x) awaiting external payment verification (${extRef})`,
      });

      res.status(201).json({
        order,
        message: 'BPC order submitted. Codes will be issued once payment is verified.',
      });
      return;
    }

    // Wallet payment: strictly uses availableBalancePesewas (never promoCreditPesewas!)
    const fulfilledOrder = await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(walletAccounts)
        .where(eq(walletAccounts.userId, user.id))
        .for('update');

      if (!wallet || wallet.availableBalancePesewas < totalAmountPesewas) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      const stockRes = await tx.execute(
        sql`SELECT id, code FROM bpc_inventory WHERE status = 'available' ORDER BY id ASC LIMIT ${qty} FOR UPDATE SKIP LOCKED`
      );
      const pickedRows = stockRes.rows as Array<{ id: number; code: string }>;
      if (pickedRows.length < qty) {
        throw new Error(`LOW_STOCK:${pickedRows.length}`);
      }

      const issuedCodes = pickedRows.map((r) => r.code);

      await tx
        .update(walletAccounts)
        .set({
          availableBalancePesewas: wallet.availableBalancePesewas - totalAmountPesewas,
          updatedAt: new Date(),
        })
        .where(eq(walletAccounts.userId, user.id));

      const [order] = await tx
        .insert(bpcOrders)
        .values({
          userId: user.id,
          reference,
          quantity: qty,
          unitPricePesewas,
          totalAmountPesewas,
          paymentMethod: 'wallet',
          paymentStatus: 'paid',
          orderStatus: 'fulfilled',
          issuedCodesJson: JSON.stringify(issuedCodes),
          providerReference: reference,
          paidAt: new Date(),
        })
        .returning();

      for (const picked of pickedRows) {
        await tx
          .update(bpcInventory)
          .set({
            status: 'issued',
            assignedOrderId: order.id,
            assignedUserId: user.id,
            issuedAt: new Date(),
          })
          .where(eq(bpcInventory.id, picked.id));
      }

      await tx.insert(walletLedger).values({
        userId: user.id,
        reference,
        entryType: 'bpc',
        direction: 'debit',
        amountPesewas: totalAmountPesewas,
        balanceType: 'available',
        status: 'completed',
        description: `Purchased ${qty} BPC Code(s) (${reference})`,
      });

      await tx.insert(notifications).values({
        userId: user.id,
        title: 'BPC Order Fulfilled',
        body: `Your order ${reference} for ${qty} BPC code(s) is complete.`,
        category: 'bpc',
      });

      return order;
    });

    res.status(201).json({
      order: fulfilledOrder,
      message: 'BPC payment confirmed and codes issued.',
    });
  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.message === 'INSUFFICIENT_FUNDS') {
        res.status(400).json({
          error:
            'Insufficient eligible GHS balance. Promotional credits cannot be used to purchase BPC codes.',
        });
        return;
      }
      if (err.message.startsWith('LOW_STOCK:')) {
        const countStr = err.message.split(':')[1] || '0';
        res.status(400).json({
          error: `Insufficient BPC inventory (${countStr} available). Please contact support or reduce quantity.`,
        });
        return;
      }
    }
    console.error('BPC order error:', err);
    res.status(500).json({ error: 'Unable to process BPC order.' });
  }
});

router.post('/bpc/orders/:reference/verify-paystack', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const reference = String(req.params.reference || '').trim();
    const [order] = await db
      .select()
      .from(bpcOrders)
      .where(and(eq(bpcOrders.reference, reference), eq(bpcOrders.userId, user.id)))
      .limit(1);

    if (!order) {
      res.status(404).json({ error: 'BPC order not found.' });
      return;
    }
    if (order.orderStatus === 'fulfilled') {
      res.json({ order, message: 'Order already fulfilled.' });
      return;
    }

    const verify = await verifyPaystackTransaction(reference, order.totalAmountPesewas);
    if (!verify.verified) {
      res.status(400).json({ error: verify.gatewayResponse });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      const stockRes = await tx.execute(
        sql`SELECT id, code FROM bpc_inventory WHERE status = 'available' ORDER BY id ASC LIMIT ${order.quantity} FOR UPDATE SKIP LOCKED`
      );
      const pickedRows = stockRes.rows as Array<{ id: number; code: string }>;
      if (pickedRows.length < order.quantity) {
        throw new Error('LOW_STOCK');
      }

      const issuedCodes = pickedRows.map((r) => r.code);
      const [uOrder] = await tx
        .update(bpcOrders)
        .set({
          paymentStatus: 'paid',
          orderStatus: 'fulfilled',
          issuedCodesJson: JSON.stringify(issuedCodes),
          providerReference: verify.gatewayResponse,
          paidAt: new Date(),
        })
        .where(eq(bpcOrders.id, order.id))
        .returning();

      for (const picked of pickedRows) {
        await tx
          .update(bpcInventory)
          .set({
            status: 'issued',
            assignedOrderId: order.id,
            assignedUserId: user.id,
            issuedAt: new Date(),
          })
          .where(eq(bpcInventory.id, picked.id));
      }

      await tx.insert(walletLedger).values({
        userId: user.id,
        reference,
        entryType: 'bpc',
        direction: 'debit',
        amountPesewas: order.totalAmountPesewas,
        balanceType: 'available',
        status: 'completed',
        description: `Paystack BPC Purchase (${order.quantity}x)`,
      });

      return uOrder;
    });

    res.json({ order: updated, message: 'Paystack payment verified and BPC codes issued.' });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'LOW_STOCK') {
      res.status(409).json({
        error: 'Payment verified, awaiting BPC inventory replenishment by admin.',
      });
      return;
    }
    console.error('Verify BPC Paystack error:', err);
    res.status(500).json({ error: 'Failed to verify BPC payment.' });
  }
});

// ---------------- UTILITIES ----------------

router.get('/utilities/catalog', requireAuth, async (req: AuthRequest, res) => {
  try {
    const history = await db
      .select()
      .from(utilityPurchases)
      .where(eq(utilityPurchases.userId, req.authUser!.id))
      .orderBy(desc(utilityPurchases.createdAt))
      .limit(50);

    res.json({
      catalog: UTILITY_CATALOG,
      history,
      liveGatewayConfigured: Boolean(
        process.env.UTILITY_PROVIDER_API_KEY?.trim() && process.env.UTILITY_PROVIDER_API_URL?.trim()
      ),
    });
  } catch (err) {
    console.error('Utility catalog error:', err);
    res.status(500).json({ error: 'Unable to load utility catalog.' });
  }
});

router.post('/utilities/validate-meter', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { provider, meterNumber } = req.body as { provider?: string; meterNumber?: string };
    const cleanProv = String(provider || '').trim();
    const cleanMeter = String(meterNumber || '').replace(/\s+/g, '');

    if (!cleanProv || !/^[A-Za-z0-9]{8,16}$/.test(cleanMeter)) {
      res.status(400).json({
        valid: false,
        error: 'Enter a valid Ghana electricity meter number (8 to 16 alphanumeric characters).',
      });
      return;
    }

    res.json({
      valid: true,
      provider: cleanProv,
      meterNumber: cleanMeter,
      validationMessage: `Meter format verified for ${cleanProv}.`,
    });
  } catch (err) {
    console.error('Validate meter error:', err);
    res.status(500).json({ error: 'Meter validation failed.' });
  }
});

router.post('/utilities/purchase', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const {
      category,
      provider,
      customerNumber,
      packageCode,
      packageName,
      amountGhs,
    } = req.body as Record<string, unknown>;

    const cat = String(category || '').trim();
    const prov = String(provider || '').trim();
    const cust = String(customerNumber || '').trim();
    const pkgCode = packageCode ? String(packageCode).trim() : null;
    const pkgName = String(packageName || prov).trim();
    const amountNum = Number(amountGhs);
    const amountPesewas = Math.round(amountNum * 100);

    if (!['airtime', 'data', 'electricity', 'tv'].includes(cat)) {
      res.status(400).json({ error: 'Select a valid utility service category.' });
      return;
    }
    if (!prov || !cust || cust.length < 7) {
      res.status(400).json({ error: 'Provider and valid customer/meter/smartcard number are required.' });
      return;
    }
    if (!Number.isFinite(amountNum) || amountPesewas < 100 || amountPesewas > 1000000) {
      res.status(400).json({ error: 'Amount must be between ₵1.00 and ₵10,000.00.' });
      return;
    }

    const reference = generateReference('UTL');

    // Step 1: Atomically debit ONLY eligible availableBalancePesewas (NEVER promo credit!)
    const heldOrder = await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(walletAccounts)
        .where(eq(walletAccounts.userId, user.id))
        .for('update');

      if (!wallet || wallet.availableBalancePesewas < amountPesewas) {
        throw new Error('INSUFFICIENT_ELIGIBLE_BALANCE');
      }

      await tx
        .update(walletAccounts)
        .set({
          availableBalancePesewas: wallet.availableBalancePesewas - amountPesewas,
          updatedAt: new Date(),
        })
        .where(eq(walletAccounts.userId, user.id));

      const [purchase] = await tx
        .insert(utilityPurchases)
        .values({
          userId: user.id,
          reference,
          category: cat,
          provider: prov,
          customerNumber: cust,
          packageCode: pkgCode,
          packageName: pkgName,
          amountPesewas,
          paymentSource: 'wallet',
          status: 'pending',
          providerResponse: 'Dispatching request to utility provider...',
        })
        .returning();

      await tx.insert(walletLedger).values({
        userId: user.id,
        reference,
        entryType: 'utility',
        direction: 'debit',
        amountPesewas,
        balanceType: 'available',
        status: 'pending',
        description: `${prov} ${cat} (${cust}) - ${pkgName}`,
      });

      return purchase;
    });

    // Step 2: Dispatch to real provider gateway if configured; never fabricate success
    const dispatch = await dispatchUtilityOrder({
      reference,
      category: cat,
      provider: prov,
      customerNumber: cust,
      packageCode: pkgCode || undefined,
      amountPesewas,
    });

    const finalized = await db.transaction(async (tx) => {
      if (dispatch.status === 'failed') {
        await tx
          .update(walletAccounts)
          .set({
            availableBalancePesewas: sql`${walletAccounts.availableBalancePesewas} + ${amountPesewas}`,
            updatedAt: new Date(),
          })
          .where(eq(walletAccounts.userId, user.id));

        await tx
          .update(walletLedger)
          .set({ status: 'failed' })
          .where(eq(walletLedger.reference, reference));

        await tx.insert(walletLedger).values({
          userId: user.id,
          reference: `${reference}-RFD`,
          entryType: 'refund',
          direction: 'credit',
          amountPesewas,
          balanceType: 'available',
          status: 'completed',
          description: `Refund for failed utility order ${reference}`,
        });
      } else if (dispatch.status === 'successful') {
        await tx
          .update(walletLedger)
          .set({ status: 'completed' })
          .where(eq(walletLedger.reference, reference));
      }

      const [updatedPurchase] = await tx
        .update(utilityPurchases)
        .set({
          status: dispatch.status,
          providerResponse: dispatch.providerResponse,
          tokenOrPin: dispatch.tokenOrPin || null,
        })
        .where(eq(utilityPurchases.id, heldOrder.id))
        .returning();

      return updatedPurchase;
    });

    res.status(201).json({
      purchase: finalized,
      message:
        finalized.status === 'successful'
          ? 'Utility purchase confirmed by provider.'
          : finalized.status === 'failed'
            ? 'Utility provider rejected order; funds refunded to Available Balance.'
            : 'Utility order recorded as pending provider confirmation.',
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'INSUFFICIENT_ELIGIBLE_BALANCE') {
      res.status(400).json({
        error:
          'Insufficient eligible GHS Available Balance. The ₵1,000.00 welcome promotion cannot be used for utilities.',
      });
      return;
    }
    console.error('Utility purchase error:', err);
    res.status(500).json({ error: 'Unable to process utility purchase.' });
  }
});

// ---------------- FIVE-HOUR REWARD CLAIM SYSTEM ----------------

router.get('/rewards/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureDefaultsSeeded();
    const userId = req.authUser!.id;
    const [config] = await db.select().from(rewardConfig).limit(1);
    const claims = await db
      .select()
      .from(rewardClaims)
      .where(eq(rewardClaims.userId, userId))
      .orderBy(desc(rewardClaims.createdAt))
      .limit(20);

    const [{ value: verifiedDepositCount }] = await db
      .select({ value: count() })
      .from(deposits)
      .where(and(eq(deposits.userId, userId), eq(deposits.status, 'verified')));

    const serverNowMs = Date.now();
    const latestClaim = claims[0] || null;
    const nextEligibleMs = latestClaim ? latestClaim.nextEligibleAt.getTime() : 0;
    const secondsRemaining =
      latestClaim && nextEligibleMs > serverNowMs
        ? Math.ceil((nextEligibleMs - serverNowMs) / 1000)
        : 0;

    let eligible = true;
    let eligibilityMessage = 'You are eligible to claim your reward now.';

    if (!config || !config.isEnabled) {
      eligible = false;
      eligibilityMessage = 'Reward claims are currently paused by the platform administrator.';
    } else if (!config.isFunded || config.fundingPoolPesewas < config.rewardAmountPesewas) {
      eligible = false;
      eligibilityMessage =
        'The promotional reward pool is currently awaiting replenishment and is not funded for payouts.';
    } else if (config.requireVerifiedDeposit && verifiedDepositCount === 0) {
      eligible = false;
      eligibilityMessage =
        'At least one verified GHS deposit is required before claiming from this programme.';
    } else if (secondsRemaining > 0) {
      eligible = false;
      eligibilityMessage = 'Cooldown active. Wait for the server timer to reach 00:00:00.';
    }

    res.json({
      serverTimeIso: new Date(serverNowMs).toISOString(),
      config: config || {
        isEnabled: false,
        isFunded: false,
        fundingPoolPesewas: 0,
        rewardAmountPesewas: 20000,
        intervalHours: 5,
        requireVerifiedDeposit: false,
        eligibilityNote: 'Reward programme unavailable.',
      },
      eligible,
      eligibilityMessage,
      secondsRemaining,
      nextEligibleAt: latestClaim ? latestClaim.nextEligibleAt.toISOString() : null,
      claims,
    });
  } catch (err) {
    console.error('Reward status error:', err);
    res.status(500).json({ error: 'Unable to load reward status.' });
  }
});

router.post('/rewards/claim', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const deviceHint = String(req.headers['user-agent'] || '').slice(0, 120);

    const claimResult = await db.transaction(async (tx) => {
      // Lock wallet row to prevent concurrent multi-device claims
      const [wallet] = await tx
        .select()
        .from(walletAccounts)
        .where(eq(walletAccounts.userId, user.id))
        .for('update');

      if (!wallet) {
        throw new Error('WALLET_MISSING');
      }

      const [config] = await tx.select().from(rewardConfig).for('update').limit(1);
      if (!config || !config.isEnabled) {
        throw new Error('REWARDS_DISABLED');
      }
      if (!config.isFunded || config.fundingPoolPesewas < config.rewardAmountPesewas) {
        throw new Error('POOL_UNFUNDED');
      }

      if (config.requireVerifiedDeposit) {
        const [{ value: depCount }] = await tx
          .select({ value: count() })
          .from(deposits)
          .where(and(eq(deposits.userId, user.id), eq(deposits.status, 'verified')));
        if (depCount === 0) {
          throw new Error('DEPOSIT_REQUIRED');
        }
      }

      const [lastClaim] = await tx
        .select()
        .from(rewardClaims)
        .where(eq(rewardClaims.userId, user.id))
        .orderBy(desc(rewardClaims.createdAt))
        .limit(1);

      const now = new Date();
      if (lastClaim && lastClaim.nextEligibleAt.getTime() > now.getTime()) {
        const secs = Math.ceil((lastClaim.nextEligibleAt.getTime() - now.getTime()) / 1000);
        throw new Error(`COOLDOWN:${secs}`);
      }

      const nextEligibleAt = new Date(now.getTime() + config.intervalHours * 60 * 60 * 1000);
      const reference = generateReference('RWD');

      await tx
        .update(rewardConfig)
        .set({
          fundingPoolPesewas: config.fundingPoolPesewas - config.rewardAmountPesewas,
          updatedAt: now,
        })
        .where(eq(rewardConfig.id, config.id));

      await tx
        .update(walletAccounts)
        .set({
          availableBalancePesewas: wallet.availableBalancePesewas + config.rewardAmountPesewas,
          todayBalancePesewas: wallet.todayBalancePesewas + config.rewardAmountPesewas,
          updatedAt: now,
        })
        .where(eq(walletAccounts.userId, user.id));

      const [claim] = await tx
        .insert(rewardClaims)
        .values({
          userId: user.id,
          reference,
          amountPesewas: config.rewardAmountPesewas,
          status: 'credited',
          nextEligibleAt,
          deviceFingerprint: deviceHint,
        })
        .returning();

      await tx.insert(walletLedger).values({
        userId: user.id,
        reference,
        entryType: 'reward',
        direction: 'credit',
        amountPesewas: config.rewardAmountPesewas,
        balanceType: 'available',
        status: 'completed',
        description: `${config.intervalHours}-Hour Funded Reward Claim (${reference})`,
      });

      await tx.insert(notifications).values({
        userId: user.id,
        title: 'Reward Credited',
        body: `₵${(config.rewardAmountPesewas / 100).toFixed(2)} was credited from the funded reward pool (${reference}).`,
        category: 'reward',
      });

      return claim;
    });

    res.status(201).json({
      claim: claimResult,
      message: `₵${(claimResult.amountPesewas / 100).toFixed(2)} credited to your wallet.`,
    });
  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.message === 'REWARDS_DISABLED') {
        res.status(400).json({ error: 'Reward claims are currently disabled by administrator.' });
        return;
      }
      if (err.message === 'POOL_UNFUNDED') {
        res.status(400).json({
          error: 'Reward programme pool is currently exhausted or unfunded.',
        });
        return;
      }
      if (err.message === 'DEPOSIT_REQUIRED') {
        res.status(403).json({
          error: 'A verified GHS deposit is required to qualify for reward claims.',
        });
        return;
      }
      if (err.message.startsWith('COOLDOWN:')) {
        res.status(429).json({
          error: 'You have already claimed during this 5-hour server window.',
        });
        return;
      }
    }
    console.error('Claim reward error:', err);
    res.status(500).json({ error: 'Unable to process reward claim.' });
  }
});

export default router;
