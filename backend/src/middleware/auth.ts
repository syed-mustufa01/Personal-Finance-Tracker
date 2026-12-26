import type { NextFunction, Request, Response } from 'express';
import { ACCESS_COOKIE } from '../lib/cookies.js';
import { unauthorized } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import type { Auth } from '../lib/route.js';
import { verifyAccessToken } from '../lib/tokens.js';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: Auth;
  }
}

/**
 * Accepts a valid access token whose session is still open. The session check
 * is what makes signing out, or changing a password, take effect at once
 * instead of when the token runs out.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = verifyAccessToken(req.cookies?.[ACCESS_COOKIE] ?? '');
  if (!token) return next(unauthorized());
  const session = await prisma.session.findFirst({
    where: { id: token.sessionId, userId: token.userId, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  if (!session) return next(unauthorized('Your session has ended. Please sign in again.'));
  req.auth = token;
  next();
}
