import { Router } from 'express';
import { and, asc, desc, eq, isNull, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  faqs,
  notifications,
  referralRelationships,
  supportMessages,
  supportTickets,
  users,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../authMiddleware.ts';
import { generateReference, hashPassword, verifyPassword } from '../crypto.ts';
import { ensureDefaultsSeeded, getSettingsMap } from '../seed.ts';

const router = Router();

// Public routes
router.get('/public/settings', async (_req, res) => {
  try {
    const settings = await getSettingsMap();
    res.json({ settings });
  } catch (err) {
    console.error('Public settings error:', err);
    res.status(500).json({ error: 'Unable to load platform settings.' });
  }
});

router.get('/public/faqs', async (req, res) => {
  try {
    await ensureDefaultsSeeded();
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || 'all').trim();

    const rows = await db
      .select()
      .from(faqs)
      .where(eq(faqs.isPublished, true))
      .orderBy(asc(faqs.sortOrder), asc(faqs.id));

    const filtered = rows.filter((item) => {
      const catMatch = category === 'all' || item.category.toLowerCase() === category.toLowerCase();
      const searchMatch =
        !search ||
        item.question.toLowerCase().includes(search) ||
        item.answer.toLowerCase().includes(search) ||
        item.category.toLowerCase().includes(search);
      return catMatch && searchMatch;
    });

    res.json({ faqs: filtered });
  } catch (err) {
    console.error('Public FAQs error:', err);
    res.status(500).json({ error: 'Unable to load FAQs.' });
  }
});

router.get('/public/app-package', (_req, res) => {
  const manifest = {
    name: 'CARDNET PAY',
    short_name: 'CARDNET PAY',
    description: 'CARDNET PAY Ghana Financial Services & Digital Utilities App',
    currency: 'GHS',
    installInstructions:
      'Open CARDNET PAY in Chrome or Safari on mobile and tap "Add to Home Screen" / "Install App" for instant native-style access.',
  };
  res.setHeader('Content-Disposition', 'attachment; filename="cardnet-pay-app-guide.json"');
  res.json(manifest);
});

// Authenticated community & profile routes
router.get('/team', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.authUser!;
    const rows = await db
      .select({
        relationshipId: referralRelationships.id,
        level: referralRelationships.level,
        joinedAt: referralRelationships.createdAt,
        memberId: users.id,
        fullName: users.fullName,
        username: users.username,
        status: users.status,
        registeredAt: users.createdAt,
      })
      .from(referralRelationships)
      .innerJoin(users, eq(referralRelationships.userId, users.id))
      .where(eq(referralRelationships.ancestorUserId, me.id))
      .orderBy(asc(referralRelationships.level), desc(referralRelationships.createdAt));

    const level1 = rows.filter((r) => r.level === 1);
    const level2 = rows.filter((r) => r.level === 2);
    const level3 = rows.filter((r) => r.level === 3);

    res.json({
      referralCode: me.referralCode,
      totalMembers: rows.length,
      stats: {
        level1Count: level1.length,
        level2Count: level2.length,
        level3Count: level3.length,
        activeCount: rows.filter((r) => r.status === 'active').length,
      },
      levels: {
        level1,
        level2,
        level3,
      },
    });
  } catch (err) {
    console.error('Team fetch error:', err);
    res.status(500).json({ error: 'Unable to load referral team.' });
  }
});

router.get('/support/tickets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const tickets = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, userId))
      .orderBy(desc(supportTickets.updatedAt));

    const ticketsWithMessages = await Promise.all(
      tickets.map(async (ticket) => {
        const msgs = await db
          .select()
          .from(supportMessages)
          .where(eq(supportMessages.ticketId, ticket.id))
          .orderBy(asc(supportMessages.createdAt));
        return { ...ticket, messages: msgs };
      })
    );

    res.json({ tickets: ticketsWithMessages });
  } catch (err) {
    console.error('Support tickets fetch error:', err);
    res.status(500).json({ error: 'Unable to load support tickets.' });
  }
});

router.post('/support/tickets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const { subject, category, transactionRef, message } = req.body as Record<string, unknown>;
    const cleanSubject = String(subject || '').trim();
    const cleanCat = String(category || 'General').trim();
    const cleanRef = transactionRef ? String(transactionRef).trim() : null;
    const cleanMsg = String(message || '').trim();

    if (!cleanSubject || !cleanMsg) {
      res.status(400).json({ error: 'Subject and message are required.' });
      return;
    }

    const created = await db.transaction(async (tx) => {
      const [ticket] = await tx
        .insert(supportTickets)
        .values({
          userId: user.id,
          ticketNumber: generateReference('SUP'),
          subject: cleanSubject,
          category: cleanCat,
          transactionRef: cleanRef,
          status: 'open',
        })
        .returning();

      const [firstMsg] = await tx
        .insert(supportMessages)
        .values({
          ticketId: ticket.id,
          senderUserId: user.id,
          senderRole: 'user',
          message: cleanMsg,
        })
        .returning();

      return { ...ticket, messages: [firstMsg] };
    });

    res.status(201).json({ ticket: created });
  } catch (err) {
    console.error('Create support ticket error:', err);
    res.status(500).json({ error: 'Failed to submit support ticket.' });
  }
});

router.post('/support/tickets/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const ticketId = Number(req.params.id);
    const cleanMsg = String((req.body as { message?: string })?.message || '').trim();

    if (!Number.isInteger(ticketId) || !cleanMsg) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const [ticket] = await db
      .select()
      .from(supportTickets)
      .where(and(eq(supportTickets.id, ticketId), eq(supportTickets.userId, user.id)))
      .limit(1);

    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }

    const [msg] = await db
      .insert(supportMessages)
      .values({
        ticketId: ticket.id,
        senderUserId: user.id,
        senderRole: 'user',
        message: cleanMsg,
      })
      .returning();

    await db
      .update(supportTickets)
      .set({ status: 'open', updatedAt: new Date() })
      .where(eq(supportTickets.id, ticket.id));

    res.status(201).json({ message: msg });
  } catch (err) {
    console.error('Reply ticket error:', err);
    res.status(500).json({ error: 'Unable to send message.' });
  }
});

router.patch('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const { firstName, lastName, phone, country } = req.body as Record<string, unknown>;
    const cleanFirst = String(firstName || user.firstName).trim();
    const cleanLast = String(lastName || user.lastName).trim();
    const cleanFull = `${cleanFirst} ${cleanLast}`.trim();
    const cleanPhone = String(phone || user.phone).trim();
    const cleanCountry = String(country || user.country).trim();

    if (!cleanFirst || !cleanLast || !cleanPhone) {
      res.status(400).json({ error: 'First name, last name, and phone are required.' });
      return;
    }

    const [updated] = await db
      .update(users)
      .set({
        firstName: cleanFirst,
        lastName: cleanLast,
        fullName: cleanFull,
        phone: cleanPhone,
        country: cleanCountry,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    res.json({
      user: {
        id: updated.id,
        uid: updated.uid,
        accountId: updated.accountId,
        firstName: updated.firstName,
        lastName: updated.lastName,
        fullName: updated.fullName,
        username: updated.username,
        email: updated.email,
        phone: updated.phone,
        country: updated.country,
        role: updated.role,
        status: updated.status,
        referralCode: updated.referralCode,
        createdAt: updated.createdAt,
      },
      message: 'Profile updated.',
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

router.post('/profile/change-password', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const { currentPassword, newPassword, confirmPassword } = req.body as Record<string, unknown>;
    const curr = String(currentPassword || '');
    const next = String(newPassword || '');
    const conf = String(confirmPassword || '');

    if (next.length < 8 || next !== conf) {
      res.status(400).json({ error: 'New passwords must match and be at least 8 characters.' });
      return;
    }

    const [dbUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!dbUser) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (dbUser.passwordHash) {
      const ok = await verifyPassword(curr, dbUser.passwordHash);
      if (!ok) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
    }

    const nextHash = await hashPassword(next);
    await db
      .update(users)
      .set({ passwordHash: nextHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Unable to change password.' });
  }
});

router.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(or(eq(notifications.userId, userId), isNull(notifications.userId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Mark notifications read error:', err);
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});

export default router;
