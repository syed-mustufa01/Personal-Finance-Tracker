import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const claims = { issuer: 'mizan-api', audience: 'mizan-app' } as const;

export const randomToken = () => randomBytes(32).toString('base64url');
/** Tokens are long and random, so a fast hash is enough; it only has to be one-way. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const signAccessToken = (userId: string, sessionId: string) =>
  jwt.sign({ sid: sessionId }, env.JWT_ACCESS_SECRET, {
    ...claims,
    subject: userId,
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TOKEN_MINUTES * 60,
  });

export function verifyAccessToken(token: string): { userId: string; sessionId: string } | null {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { ...claims, algorithms: ['HS256'] });
    if (typeof payload === 'string' || !payload.sub || typeof payload.sid !== 'string') return null;
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    return null;
  }
}
