import { z } from 'zod';
import { Currency, Id, text, Timestamp } from '../../lib/schemas.js';
import { Settings, timezone } from '../settings/settings.schema.js';

export const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254));

/** bcrypt ignores everything after 72 bytes, so longer passwords are refused rather than cut. */
export const newPassword = z
  .string()
  .min(10, 'Use at least 10 characters')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Use at most 72 characters')
  .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), 'Use at least one letter and one number');

export const registerBody = z.object({
  name: text(80, 'Your name'),
  email,
  password: newPassword,
  currency: Currency.default('USD'),
  timezone: timezone.default('UTC'),
});

export const loginBody = z.object({
  email,
  password: z.string().min(1, 'Enter your password').max(200),
  remember: z.boolean().default(true).meta({ description: 'Stay signed in after the browser closes' }),
});

export const forgotBody = z.object({ email });
export const resetBody = z.object({ token: z.string().min(20).max(200), password: newPassword });

export const Profile = z.object({
  id: Id,
  name: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable(),
  createdAt: Timestamp,
  settings: Settings,
});

export const SessionInfo = z.object({
  id: Id,
  userAgent: z.string().nullable(),
  ipAddress: z.string().nullable(),
  createdAt: Timestamp,
  lastActiveAt: Timestamp,
  isCurrent: z.boolean(),
});
