import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { userRoles, users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from './crypto.ts';

export interface AuthUserRecord {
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
  avatarUrl: string | null;
  createdAt: Date;
}

export interface AuthRequest extends Request {
  authUser?: AuthUserRecord;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'Missing authentication token.' });
      return;
    }

    let userId: number | null = null;
    let uid: string | null = null;

    const session = verifySessionToken(token);
    if (session) {
      userId = session.userId;
      uid = session.uid;
    } else {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        uid = decoded.uid;
      } catch {
        res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
        return;
      }
    }

    const rows = userId
      ? await db.select().from(users).where(eq(users.id, userId)).limit(1)
      : await db.select().from(users).where(eq(users.uid, uid!)).limit(1);

    const user = rows[0];
    if (!user) {
      res.status(401).json({ error: 'Account not found. Please sign in again.' });
      return;
    }

    if (user.status !== 'active') {
      res.status(403).json({
        error: 'Your account is currently suspended. Contact customer support.',
      });
      return;
    }

    req.authUser = {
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
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    };
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Authentication check failed.' });
  }
}

export async function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const roleRows = await db
      .select()
      .from(userRoles)
      .where(eq(userRoles.userId, req.authUser.id))
      .limit(1);

    const verifiedRole = roleRows[0]?.role;
    if (req.authUser.role !== 'admin' || verifiedRole !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    next();
  } catch (err) {
    console.error('Admin verification error:', err);
    res.status(500).json({ error: 'Role verification failed.' });
  }
}
