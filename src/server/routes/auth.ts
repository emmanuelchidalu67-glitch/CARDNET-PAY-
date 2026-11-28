import crypto from 'node:crypto';
import { Router } from 'express';
import { count, eq, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  adminAuditLogs,
  notifications,
  passwordResetTokens,
  referralRelationships,
  userRoles,
  users,
  walletAccounts,
  walletLedger,
} from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import { requireAuth, type AuthRequest } from '../authMiddleware.ts';
import {
  generateAccountId,
  generateReference,
  generateReferralCode,
  hashPassword,
  hashToken,
  signSessionToken,
  verifyPassword,
} from '../crypto.ts';
import { ensureDefaultsSeeded, getSettingsMap } from '../seed.ts';

const router = Router();

function normalizePhone(raw: string, country = 'Ghana'): string | null {
  let cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return null;
  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2)}`;
  }

  // Handle accidental leading 0 after Ghana country code (+233024... or 233024...)
  if (/^\+2330[0-9]{9}$/.test(cleaned)) {
    return `+233${cleaned.slice(5)}`;
  }
  if (/^2330[0-9]{9}$/.test(cleaned)) {
    return `+233${cleaned.slice(4)}`;
  }

  if (/^\+233[0-9]{9}$/.test(cleaned)) return cleaned;
  if (/^233[0-9]{9}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0[0-9]{9}$/.test(cleaned)) return `+233${cleaned.slice(1)}`;
  if (/^[235][0-9]{8}$/.test(cleaned)) return `+233${cleaned}`;

  if (country.toLowerCase() !== 'ghana') {
    if (/^\+[1-9][0-9]{6,14}$/.test(cleaned)) return cleaned;
    if (/^[1-9][0-9]{7,14}$/.test(cleaned)) return `+${cleaned}`;
  }

  return null;
}

function sanitizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
}

router.get('/platform-status', async (_req, res) => {
  try {
    await ensureDefaultsSeeded();
    const [{ value: userCount }] = await db.select({ value: count() }).from(users);
    const [{ value: adminCount }] = await db
      .select({ value: count() })
      .from(users)
      .where(eq(users.role, 'admin'));

    res.json({
      initialized: userCount > 0 && adminCount > 0,
      hasUsers: userCount > 0,
      adminCount,
      requiresInitKey: Boolean(process.env.ADMIN_INIT_KEY?.trim()),
    });
  } catch (err) {
    console.error('Platform status check error:', err);
    res.status(500).json({ error: 'Unable to check platform initialization status.' });
  }
});

router.post('/init-admin', async (req, res) => {
  try {
    await ensureDefaultsSeeded();
    const {
      firstName,
      lastName,
      fullName,
      username,
      email,
      phone,
      country,
      password,
      confirmPassword,
      initKey,
    } = req.body as Record<string, unknown>;

    const configuredInitKey = process.env.ADMIN_INIT_KEY?.trim();
    if (configuredInitKey && String(initKey || '') !== configuredInitKey) {
      res.status(403).json({ error: 'Invalid administrator initialization key.' });
      return;
    }

    const cleanFirst = String(firstName || '').trim();
    const cleanLast = String(lastName || '').trim();
    const cleanFull = String(fullName || `${cleanFirst} ${cleanLast}`).trim();
    const cleanUsername = sanitizeUsername(String(username || ''));
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanCountry = String(country || 'Ghana').trim() || 'Ghana';
    const cleanPhone = normalizePhone(String(phone || ''), cleanCountry);
    const rawPassword = String(password || '');
    const rawConfirm = String(confirmPassword || '');

    if (!cleanFirst || !cleanLast || !cleanFull) {
      res.status(400).json({ error: 'First name, last name, and full name are required.' });
      return;
    }
    if (cleanUsername.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 valid characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (!cleanPhone) {
      res.status(400).json({
        error: 'Enter a valid phone number (e.g. +233241234567 or 0241234567).',
      });
      return;
    }
    if (rawPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (rawPassword !== rawConfirm) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const passwordHash = await hashPassword(rawPassword);

    const createdUser = await db.transaction(async (tx) => {
      const [{ value: existingUsers }] = await tx.select({ value: count() }).from(users);
      if (existingUsers > 0) {
        throw new Error('ALREADY_INITIALIZED');
      }

      const uid = `cnp_${crypto.randomUUID()}`;
      const accountId = generateAccountId();
      const referralCode = generateReferralCode(cleanUsername);

      const [newUser] = await tx
        .insert(users)
        .values({
          uid,
          accountId,
          firstName: cleanFirst,
          lastName: cleanLast,
          fullName: cleanFull,
          username: cleanUsername,
          email: cleanEmail,
          phone: cleanPhone,
          country: cleanCountry,
          passwordHash,
          role: 'admin',
          status: 'active',
          referralCode,
          termsAccepted: true,
        })
        .returning();

      await tx.insert(userRoles).values({
        userId: newUser.id,
        role: 'admin',
        grantedByUserId: newUser.id,
      });

      await tx.insert(walletAccounts).values({
        userId: newUser.id,
        availableBalancePesewas: 0,
        todayBalancePesewas: 0,
        promoCreditPesewas: 100000,
        pendingWithdrawalPesewas: 0,
        withdrawalLimitPesewas: 1000000,
      });

      await tx.insert(walletLedger).values({
        userId: newUser.id,
        reference: generateReference('PRM'),
        entryType: 'promo_credit',
        direction: 'credit',
        amountPesewas: 100000,
        balanceType: 'promo',
        status: 'completed',
        description:
          '₵1,000.00 Welcome Promotional Credit (non-withdrawable; excluded from utilities and BPC)',
      });

      await tx.insert(adminAuditLogs).values({
        adminUserId: newUser.id,
        action: 'PLATFORM_ADMIN_INITIALIZED',
        targetType: 'user',
        targetId: String(newUser.id),
        details: `Initial platform administrator ${newUser.email} created during one-time initialization.`,
      });

      return newUser;
    });

    const token = signSessionToken({
      userId: createdUser.id,
      uid: createdUser.uid,
      role: 'admin',
    });

    res.status(201).json({
      token,
      user: {
        id: createdUser.id,
        uid: createdUser.uid,
        accountId: createdUser.accountId,
        firstName: createdUser.firstName,
        lastName: createdUser.lastName,
        fullName: createdUser.fullName,
        username: createdUser.username,
        email: createdUser.email,
        phone: createdUser.phone,
        country: createdUser.country,
        role: createdUser.role,
        status: createdUser.status,
        referralCode: createdUser.referralCode,
      },
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'ALREADY_INITIALIZED') {
      res.status(403).json({
        error: 'Platform administrator has already been initialized. Public accounts register as standard users.',
      });
      return;
    }
    console.error('Init admin error:', err);
    res.status(500).json({ error: 'Failed to initialize platform administrator.' });
  }
});

router.post('/register', async (req, res) => {
  try {
    await ensureDefaultsSeeded();
    const {
      firstName,
      lastName,
      fullName,
      username,
      email,
      phone,
      country,
      password,
      confirmPassword,
      referralCode,
      termsAccepted,
    } = req.body as Record<string, unknown>;

    const cleanFirst = String(firstName || '').trim();
    const cleanLast = String(lastName || '').trim();
    const cleanFull = String(fullName || `${cleanFirst} ${cleanLast}`).trim();
    const cleanUsername = sanitizeUsername(String(username || ''));
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanCountry = String(country || 'Ghana').trim() || 'Ghana';
    const cleanPhone = normalizePhone(String(phone || ''), cleanCountry);
    const rawPassword = String(password || '');
    const rawConfirm = String(confirmPassword || '');
    const cleanReferralInput = String(referralCode || '').trim().toUpperCase();

    if (!termsAccepted) {
      res.status(400).json({ error: 'You must accept the CARDNET PAY terms and conditions.' });
      return;
    }
    if (!cleanFirst || !cleanLast || !cleanFull) {
      res.status(400).json({ error: 'First name, last name, and full name are required.' });
      return;
    }
    if (cleanUsername.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 characters (letters, numbers, _, ., -).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (!cleanPhone) {
      res.status(400).json({
        error:
          cleanCountry.toLowerCase() === 'ghana'
            ? 'Enter a valid Ghana phone number (e.g. +233241234567 or 0241234567).'
            : 'Enter a valid international phone number including country code (e.g. +2348012345678).',
      });
      return;
    }
    if (rawPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (rawPassword !== rawConfirm) {
      res.status(400).json({ error: 'Password and confirmation do not match.' });
      return;
    }

    const passwordHash = await hashPassword(rawPassword);

    const createdUser = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: users.id, email: users.email, username: users.username })
        .from(users)
        .where(or(eq(users.email, cleanEmail), eq(users.username, cleanUsername)))
        .limit(1);

      if (existing.length > 0) {
        if (existing[0].email === cleanEmail) {
          throw new Error('EMAIL_EXISTS');
        }
        throw new Error('USERNAME_EXISTS');
      }

      let referrerId: number | null = null;
      if (cleanReferralInput) {
        const refRows = await tx
          .select({ id: users.id, email: users.email, username: users.username })
          .from(users)
          .where(eq(users.referralCode, cleanReferralInput))
          .limit(1);
        if (refRows.length === 0) {
          throw new Error('INVALID_REFERRAL');
        }
        if (refRows[0].email === cleanEmail || refRows[0].username === cleanUsername) {
          throw new Error('SELF_REFERRAL');
        }
        referrerId = refRows[0].id;
      }

      const uid = `cnp_${crypto.randomUUID()}`;
      const accountId = generateAccountId();
      const myReferralCode = generateReferralCode(cleanUsername);

      // Public registrations ALWAYS receive 'user' role.
      const [newUser] = await tx
        .insert(users)
        .values({
          uid,
          accountId,
          firstName: cleanFirst,
          lastName: cleanLast,
          fullName: cleanFull,
          username: cleanUsername,
          email: cleanEmail,
          phone: cleanPhone,
          country: cleanCountry,
          passwordHash,
          role: 'user',
          status: 'active',
          referralCode: myReferralCode,
          referredByUserId: referrerId,
          termsAccepted: true,
        })
        .returning();

      await tx.insert(userRoles).values({
        userId: newUser.id,
        role: 'user',
      });

      // Build 3-level referral hierarchy safely
      if (referrerId) {
        const ancestorsToInsert: Array<{ userId: number; ancestorUserId: number; level: number }> = [
          { userId: newUser.id, ancestorUserId: referrerId, level: 1 },
        ];

        const [level1User] = await tx
          .select({ referredByUserId: users.referredByUserId })
          .from(users)
          .where(eq(users.id, referrerId))
          .limit(1);

        if (level1User?.referredByUserId && level1User.referredByUserId !== newUser.id) {
          ancestorsToInsert.push({
            userId: newUser.id,
            ancestorUserId: level1User.referredByUserId,
            level: 2,
          });

          const [level2User] = await tx
            .select({ referredByUserId: users.referredByUserId })
            .from(users)
            .where(eq(users.id, level1User.referredByUserId))
            .limit(1);

          if (
            level2User?.referredByUserId &&
            level2User.referredByUserId !== newUser.id &&
            level2User.referredByUserId !== referrerId
          ) {
            ancestorsToInsert.push({
              userId: newUser.id,
              ancestorUserId: level2User.referredByUserId,
              level: 3,
            });
          }
        }

        await tx
          .insert(referralRelationships)
          .values(ancestorsToInsert)
          .onConflictDoNothing();

        await tx.insert(notifications).values({
          userId: referrerId,
          title: 'New Level 1 Team Member',
          body: `${newUser.fullName} (@${newUser.username}) joined your CARDNET PAY referral network.`,
          category: 'team',
        });
      }

      await tx.insert(walletAccounts).values({
        userId: newUser.id,
        availableBalancePesewas: 0,
        todayBalancePesewas: 0,
        promoCreditPesewas: 100000, // ₵1,000.00 promotional credit
        pendingWithdrawalPesewas: 0,
        withdrawalLimitPesewas: 1000000,
      });

      await tx.insert(walletLedger).values({
        userId: newUser.id,
        reference: generateReference('PRM'),
        entryType: 'promo_credit',
        direction: 'credit',
        amountPesewas: 100000,
        balanceType: 'promo',
        status: 'completed',
        description:
          '₵1,000.00 Welcome Promotional Credit (non-withdrawable; excluded from utilities and BPC)',
      });

      await tx.insert(notifications).values({
        userId: newUser.id,
        title: 'Welcome to CARDNET PAY',
        body: 'Your account is active with a ₵1,000.00 Welcome Promotional Credit. Deposit GHS to fund withdrawals, BPC codes, and utility payments.',
        category: 'system',
      });

      return newUser;
    });

    const token = signSessionToken({
      userId: createdUser.id,
      uid: createdUser.uid,
      role: createdUser.role,
    });

    res.status(201).json({
      token,
      user: {
        id: createdUser.id,
        uid: createdUser.uid,
        accountId: createdUser.accountId,
        firstName: createdUser.firstName,
        lastName: createdUser.lastName,
        fullName: createdUser.fullName,
        username: createdUser.username,
        email: createdUser.email,
        phone: createdUser.phone,
        country: createdUser.country,
        role: createdUser.role,
        status: createdUser.status,
        referralCode: createdUser.referralCode,
      },
    });
  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'An account with this email address already exists.' });
        return;
      }
      if (err.message === 'USERNAME_EXISTS') {
        res.status(409).json({ error: 'This username is already taken.' });
        return;
      }
      if (err.message === 'INVALID_REFERRAL') {
        res.status(400).json({ error: 'The referral code entered does not match any active member.' });
        return;
      }
      if (err.message === 'SELF_REFERRAL') {
        res.status(400).json({ error: 'Self-referrals are not permitted.' });
        return;
      }
    }
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    await ensureDefaultsSeeded();
    const { identifier, password, rememberMe } = req.body as Record<string, unknown>;
    const cleanIdent = String(identifier || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanIdent || !rawPassword) {
      res.status(400).json({ error: 'Email or username and password are required.' });
      return;
    }

    const sanitizedIdent = sanitizeUsername(cleanIdent);
    const rows = await db
      .select()
      .from(users)
      .where(
        or(
          eq(users.email, cleanIdent),
          eq(users.username, cleanIdent),
          ...(sanitizedIdent && sanitizedIdent !== cleanIdent
            ? [eq(users.username, sanitizedIdent)]
            : [])
        )
      )
      .limit(1);

    const user = rows[0];
    if (!user) {
      res.status(401).json({ error: 'Invalid email, username, or password.' });
      return;
    }
    if (!user.passwordHash) {
      res.status(401).json({
        error:
          "This account was registered with Google Sign-In. Click 'Continue with Google' or use 'Forgot password?' to set a password.",
      });
      return;
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const minsLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      res.status(429).json({
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${minsLeft} minute(s).`,
      });
      return;
    }

    if (user.status !== 'active') {
      res.status(403).json({
        error: 'This account is suspended. Please contact CARDNET PAY customer support.',
      });
      return;
    }

    const valid = await verifyPassword(rawPassword, user.passwordHash);
    if (!valid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= 5;
      await db
        .update(users)
        .set({
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

      res.status(401).json({
        error: shouldLock
          ? 'Too many failed attempts. Account locked for 15 minutes.'
          : 'Invalid credentials.',
      });
      return;
    }

    await db
      .update(users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const ttlHours = rememberMe ? 168 : 24;
    const token = signSessionToken(
      {
        userId: user.id,
        uid: user.uid,
        role: user.role,
      },
      ttlHours
    );

    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        accountId: user.accountId,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        phone: user.phone,
        country: user.country,
        role: user.role,
        status: user.status,
        referralCode: user.referralCode,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/firebase-session', async (req, res) => {
  try {
    await ensureDefaultsSeeded();
    const authHeader = req.headers.authorization;
    const bodyToken = (req.body as { idToken?: string })?.idToken;
    const idToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : bodyToken;

    if (!idToken) {
      res.status(400).json({ error: 'Missing Firebase ID token.' });
      return;
    }

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch (verifyErr) {
      console.error('Firebase ID token verification failed:', verifyErr);
      res.status(401).json({ error: 'Google sign-in token could not be verified. Please try again.' });
      return;
    }

    const email = (decoded.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Google account must provide an email address.' });
      return;
    }

    const referralInput = String((req.body as { referralCode?: string })?.referralCode || '')
      .trim()
      .toUpperCase();

    const resultUser = await db.transaction(async (tx) => {
      const byUid = await tx
        .select()
        .from(users)
        .where(eq(users.uid, decoded.uid))
        .limit(1);

      if (byUid.length > 0) {
        const u = byUid[0];
        if (decoded.picture && u.avatarUrl !== decoded.picture) {
          const [updated] = await tx
            .update(users)
            .set({ avatarUrl: decoded.picture, updatedAt: new Date() })
            .where(eq(users.id, u.id))
            .returning();
          return updated;
        }
        return u;
      }

      const byEmail = await tx
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (byEmail.length > 0) {
        const u = byEmail[0];
        const [updated] = await tx
          .update(users)
          .set({
            uid: decoded.uid,
            avatarUrl: decoded.picture || u.avatarUrl,
            updatedAt: new Date(),
          })
          .where(eq(users.id, u.id))
          .returning();
        return updated;
      }

      const displayName = (decoded.name || email.split('@')[0] || 'CARDNET User').trim();
      const parts = displayName.split(/\s+/);
      const firstName = parts[0] || 'CARDNET';
      const lastName = parts.slice(1).join(' ') || 'Member';
      const rawPrefix = sanitizeUsername(email.split('@')[0] || '');
      const baseUsername = rawPrefix.length >= 2 ? rawPrefix.slice(0, 18) : 'member';
      const uniqueUsername = `${baseUsername}${crypto.randomBytes(3).toString('hex')}`;

      let referrerId: number | null = null;
      if (referralInput) {
        const refRows = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.referralCode, referralInput))
          .limit(1);
        if (refRows.length > 0) {
          referrerId = refRows[0].id;
        }
      }

      // Public Google Sign-In always assigns 'user' role (admin must use one-time init)
      const [newUser] = await tx
        .insert(users)
        .values({
          uid: decoded.uid,
          accountId: generateAccountId(),
          firstName,
          lastName,
          fullName: displayName,
          username: uniqueUsername,
          email,
          phone: '+233000000000',
          country: 'Ghana',
          role: 'user',
          status: 'active',
          referralCode: generateReferralCode(uniqueUsername),
          referredByUserId: referrerId,
          avatarUrl: decoded.picture || null,
          termsAccepted: true,
        })
        .returning();

      await tx.insert(userRoles).values({
        userId: newUser.id,
        role: 'user',
      });

      if (referrerId) {
        await tx
          .insert(referralRelationships)
          .values([{ userId: newUser.id, ancestorUserId: referrerId, level: 1 }])
          .onConflictDoNothing();
      }

      await tx.insert(walletAccounts).values({
        userId: newUser.id,
        availableBalancePesewas: 0,
        todayBalancePesewas: 0,
        promoCreditPesewas: 100000,
        pendingWithdrawalPesewas: 0,
        withdrawalLimitPesewas: 1000000,
      });

      await tx.insert(walletLedger).values({
        userId: newUser.id,
        reference: generateReference('PRM'),
        entryType: 'promo_credit',
        direction: 'credit',
        amountPesewas: 100000,
        balanceType: 'promo',
        status: 'completed',
        description:
          '₵1,000.00 Welcome Promotional Credit (non-withdrawable; excluded from utilities and BPC)',
      });

      return newUser;
    });

    if (resultUser.status !== 'active') {
      res.status(403).json({ error: 'Account is suspended. Contact support.' });
      return;
    }

    const token = signSessionToken({
      userId: resultUser.id,
      uid: resultUser.uid,
      role: resultUser.role,
    });

    res.json({
      token,
      user: {
        id: resultUser.id,
        uid: resultUser.uid,
        accountId: resultUser.accountId,
        firstName: resultUser.firstName,
        lastName: resultUser.lastName,
        fullName: resultUser.fullName,
        username: resultUser.username,
        email: resultUser.email,
        phone: resultUser.phone,
        country: resultUser.country,
        role: resultUser.role,
        status: resultUser.status,
        referralCode: resultUser.referralCode,
        avatarUrl: resultUser.avatarUrl,
      },
    });
  } catch (err) {
    console.error('Firebase session database error:', err);
    res.status(500).json({ error: 'Unable to complete Google sign-in session. Please try again.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { emailOrUsername } = req.body as { emailOrUsername?: string };
    const ident = String(emailOrUsername || '').trim().toLowerCase();
    if (!ident) {
      res.status(400).json({ error: 'Enter your registered email or username.' });
      return;
    }

    const rows = await db
      .select()
      .from(users)
      .where(or(eq(users.email, ident), eq(users.username, ident)))
      .limit(1);

    if (rows.length > 0) {
      const user = rows[0];
      const rawResetCode = crypto.randomBytes(4).toString('hex').toUpperCase();
      const tokenHash = hashToken(rawResetCode);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      await db.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      // Notify administrators so support can assist users when email delivery isn't configured
      const admins = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, 'admin'));

      for (const admin of admins) {
        await db.insert(notifications).values({
          userId: admin.id,
          title: 'Password Reset Requested',
          body: `User ${user.fullName} (@${user.username}) requested a password reset. Verification code: ${rawResetCode} (valid 30 mins).`,
          category: 'security',
        });
      }
    }

    res.json({
      message:
        'If an account matches that email or username, a 30-minute reset verification code has been registered. Contact CARDNET PAY Support or your administrator if you need immediate verification assistance.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { emailOrUsername, resetCode, newPassword, confirmPassword } = req.body as Record<
      string,
      unknown
    >;
    const ident = String(emailOrUsername || '').trim().toLowerCase();
    const code = String(resetCode || '').trim().toUpperCase();
    const nextPass = String(newPassword || '');
    const confirmPass = String(confirmPassword || '');

    if (!ident || !code || nextPass.length < 8 || nextPass !== confirmPass) {
      res.status(400).json({
        error: 'Provide valid account identifier, reset code, and matching 8+ character password.',
      });
      return;
    }

    const userRows = await db
      .select()
      .from(users)
      .where(or(eq(users.email, ident), eq(users.username, ident)))
      .limit(1);

    if (userRows.length === 0) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }

    const user = userRows[0];
    const tokenHash = hashToken(code);
    const tokenRows = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .limit(1);

    const tokenRecord = tokenRows[0];
    if (
      !tokenRecord ||
      tokenRecord.userId !== user.id ||
      tokenRecord.usedAt !== null ||
      tokenRecord.expiresAt.getTime() < Date.now()
    ) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }

    const newHash = await hashPassword(nextPass);
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          passwordHash: newHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

      await tx
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(eq(passwordResetTokens.id, tokenRecord.id));
    });

    res.json({ message: 'Password updated successfully. You may now sign in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const [wallet] = await db
      .select()
      .from(walletAccounts)
      .where(eq(walletAccounts.userId, user.id))
      .limit(1);

    const settings = await getSettingsMap();

    res.json({
      user,
      wallet: wallet || {
        availableBalancePesewas: 0,
        todayBalancePesewas: 0,
        promoCreditPesewas: 100000,
        pendingWithdrawalPesewas: 0,
        withdrawalLimitPesewas: 1000000,
      },
      settings,
    });
  } catch (err) {
    console.error('Fetch me error:', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

export default router;
