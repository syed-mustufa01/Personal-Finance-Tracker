import type { z } from 'zod';
import { appUrl, env } from '../../config/env.js';
import { AppError, conflict, invalidField } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { emailEnabled, sendPasswordReset } from '../../lib/mailer.js';
import { checkPassword, hashPassword } from '../../lib/passwords.js';
import { inTransaction, prisma } from '../../lib/prisma.js';
import { hashToken, randomToken } from '../../lib/tokens.js';
import { DEFAULT_CATEGORIES } from '../categories/defaults.js';
import type { loginBody, registerBody, resetBody } from './auth.schema.js';
import { revokeSessions } from './session.service.js';

const RESET_MINUTES = 60;

/** A new user starts with the default categories and a cash account, so the first entry needs no setup. */
export async function register(input: z.output<typeof registerBody>) {
  if (await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
    throw conflict('An account with this email already exists. Try signing in instead.');
  }
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      settings: { create: { currency: input.currency, timezone: input.timezone } },
      categories: { create: DEFAULT_CATEGORIES.map((c) => ({ ...c, isDefault: true })) },
      accounts: { create: { name: 'Cash', type: 'CASH', color: '#0f766e' } },
    },
  });
}

export async function verifyLogin(input: z.output<typeof loginBody>) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!(await checkPassword(input.password, user?.passwordHash)) || !user) {
    // The same answer for both cases, so it does not reveal who has an account.
    throw new AppError(401, 'INVALID_CREDENTIALS', 'The email or password is not correct.');
  }
  return user;
}

/** Always succeeds from the caller's point of view, whether or not the email is known. */
export async function requestPasswordReset(email: string): Promise<{ resetLink?: string }> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (!user) return {};
  const token = randomToken();
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) },
    }),
  ]);
  // The token sits after the #, which browsers never send to a server or in a Referer header.
  const resetLink = `${appUrl}/reset-password#token=${token}`;
  // Not awaited: a slower answer would reveal that the account exists.
  void sendPasswordReset(user.email, user.name, resetLink).catch((err) => logger.error({ err }, 'Password reset email failed'));
  return env.SHOW_RESET_LINK && !emailEnabled ? { resetLink } : {};
}

export async function resetPassword({ token, password }: z.output<typeof resetBody>) {
  const passwordHash = await hashPassword(password);
  await inTransaction(async (tx) => {
    const tokenHash = hashToken(token);
    // Claiming the token in one statement means two requests cannot both use it.
    const { count } = await tx.passwordResetToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (!count) throw new AppError(400, 'INVALID_TOKEN', 'This reset link has expired or was already used. Ask for a new one.');
    const { userId } = await tx.passwordResetToken.findUniqueOrThrow({ where: { tokenHash } });
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await revokeSessions(userId, {}, tx);
  });
}

/** Asks for the password again before a sensitive change. */
export async function confirmPassword(userId: string, password: string, field = 'currentPassword') {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await checkPassword(password, user.passwordHash))) throw invalidField(field, 'That is not your current password');
  return user;
}
