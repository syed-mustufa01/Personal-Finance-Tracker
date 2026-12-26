import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { clearAuthCookies, setAuthCookies } from '../../lib/cookies.js';
import { notFound, unauthorized } from '../../lib/errors.js';
import { type Db, prisma } from '../../lib/prisma.js';
import { hashToken, randomToken, signAccessToken } from '../../lib/tokens.js';

const DAY = 86_400_000;
/** Two tabs can refresh at the same moment. For this long, the older token is a race and not a theft. */
const ROTATION_GRACE_MS = 30_000;
/** A session that should not outlive the browser is short, in case the browser restores its cookies. */
const SHORT_SESSION_DAYS = 1;

const lifetime = (remember: boolean) => (remember ? env.REFRESH_TOKEN_DAYS : SHORT_SESSION_DAYS) * DAY;

export async function openSession(req: Request, res: Response, userId: string, remember = true, db: Db = prisma) {
  const refreshToken = randomToken();
  const expiresAt = new Date(Date.now() + lifetime(remember));
  const session = await db.session.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      userAgent: req.get('user-agent')?.slice(0, 300) ?? null,
      ipAddress: req.ip?.slice(0, 64) ?? null,
      expiresAt,
    },
  });
  setAuthCookies(res, {
    accessToken: signAccessToken(userId, session.id),
    refreshToken,
    expires: remember ? expiresAt : undefined,
  });
  return session;
}

/** Swaps a refresh token for a new one. Each token works once. */
export async function refreshSession(res: Response, token: string | undefined): Promise<string> {
  const ended = () => {
    clearAuthCookies(res);
    return unauthorized('Your session has ended. Please sign in again.');
  };
  if (!token) throw ended();

  const tokenHash = hashToken(token);
  const session = await prisma.session.findFirst({ where: { OR: [{ tokenHash }, { previousTokenHash: tokenHash }] } });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) throw ended();

  const accessToken = signAccessToken(session.userId, session.id);

  if (session.tokenHash === tokenHash) {
    const refreshToken = randomToken();
    const { count } = await prisma.session.updateMany({
      where: { id: session.id, tokenHash, revokedAt: null },
      data: { tokenHash: hashToken(refreshToken), previousTokenHash: tokenHash, rotatedAt: new Date() },
    });
    // Another tab won the race; its response carries the new refresh token.
    const remembered = session.expiresAt.getTime() - session.createdAt.getTime() > SHORT_SESSION_DAYS * DAY + 60_000;
    setAuthCookies(res, count ? { accessToken, refreshToken, expires: remembered ? session.expiresAt : undefined } : { accessToken });
    return session.userId;
  }

  if (Date.now() - session.rotatedAt.getTime() <= ROTATION_GRACE_MS) {
    setAuthCookies(res, { accessToken });
    return session.userId;
  }

  // A used token came back: someone has a copy. End the session for both holders.
  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  throw ended();
}

export async function closeSessionByToken(token: string | undefined) {
  if (!token) return;
  const tokenHash = hashToken(token);
  await prisma.session.updateMany({
    where: { OR: [{ tokenHash }, { previousTokenHash: tokenHash }], revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export const revokeSessions = (userId: string, options: { except?: string } = {}, db: Db = prisma) =>
  db.session.updateMany({
    where: { userId, revokedAt: null, ...(options.except && { id: { not: options.except } }) },
    data: { revokedAt: new Date() },
  });

export async function revokeSession(userId: string, id: string) {
  const { count } = await prisma.session.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!count) throw notFound('The session');
}

export async function listSessions(userId: string, currentId: string) {
  const sessions = await prisma.session.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { rotatedAt: 'desc' },
  });
  return sessions.map((s) => ({
    id: s.id,
    userAgent: s.userAgent,
    ipAddress: s.ipAddress,
    createdAt: s.createdAt.toISOString(),
    lastActiveAt: s.rotatedAt.toISOString(),
    isCurrent: s.id === currentId,
  }));
}
