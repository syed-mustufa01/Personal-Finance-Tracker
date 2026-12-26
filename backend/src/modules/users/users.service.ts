import type { z } from 'zod';
import { badRequest, conflict, invalidField, notFound } from '../../lib/errors.js';
import { hashPassword } from '../../lib/passwords.js';
import { inTransaction, prisma } from '../../lib/prisma.js';
import { confirmPassword } from '../auth/auth.service.js';
import { revokeSessions } from '../auth/session.service.js';
import type { changePasswordBody, updateProfileBody } from './users.schema.js';

export async function getProfile(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { settings: true, avatar: { select: { updatedAt: true } } },
  });
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    // The version makes browsers fetch a new picture after it changes.
    avatarUrl: user.avatar ? `/api/v1/users/me/avatar?v=${user.avatar.updatedAt.getTime()}` : null,
    createdAt: user.createdAt.toISOString(),
    settings: user.settings!,
  };
}

export async function updateProfile(userId: string, { currentPassword, ...data }: z.output<typeof updateProfileBody>) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (data.email && data.email !== user.email) {
    // Whoever controls the email can reset the password, so changing it needs proof.
    if (!currentPassword) throw invalidField('currentPassword', 'Enter your current password to change your email');
    await confirmPassword(userId, currentPassword);
    if (await prisma.user.findUnique({ where: { email: data.email } })) throw conflict('Another account already uses this email.');
  }
  await prisma.user.update({ where: { id: userId }, data });
  return getProfile(userId);
}

export async function changePassword(userId: string, sessionId: string, input: z.output<typeof changePasswordBody>) {
  await confirmPassword(userId, input.currentPassword);
  if (input.newPassword === input.currentPassword) throw invalidField('newPassword', 'Choose a password you are not using now');
  const passwordHash = await hashPassword(input.newPassword);
  await inTransaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.passwordResetToken.deleteMany({ where: { userId } });
    await revokeSessions(userId, { except: sessionId }, tx);
  });
}

/**
 * Removes a user with everything they entered. Accounts and categories refuse
 * to be deleted while records still point at them, so those records go first;
 * the rest follows the user through cascading foreign keys.
 */
export const eraseUser = (userId: string) =>
  inTransaction(async (tx) => {
    const where = { userId };
    await tx.transaction.deleteMany({ where });
    await tx.recurringTransaction.deleteMany({ where });
    await tx.accountTransfer.deleteMany({ where });
    await tx.savingsGoal.deleteMany({ where });
    await tx.budget.deleteMany({ where });
    await tx.user.delete({ where: { id: userId } });
  });

export async function deleteUser(userId: string, password: string) {
  await confirmPassword(userId, password, 'password');
  await eraseUser(userId);
}

/** Judged by the file's first bytes. The name and declared type come from the sender and prove nothing. */
function imageType(data: Buffer): string | null {
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function saveAvatar(userId: string, file: Buffer | undefined) {
  if (!file?.length) throw badRequest('Choose a picture to upload.');
  const mimeType = imageType(file);
  if (!mimeType) throw badRequest('Use a PNG, JPEG or WebP picture.');
  const data = new Uint8Array(file);
  await prisma.userAvatar.upsert({ where: { userId }, create: { userId, mimeType, data }, update: { mimeType, data } });
  return getProfile(userId);
}

export async function readAvatar(userId: string) {
  const avatar = await prisma.userAvatar.findUnique({ where: { userId } });
  if (!avatar) throw notFound('The picture');
  return avatar;
}

export async function removeAvatar(userId: string) {
  await prisma.userAvatar.deleteMany({ where: { userId } });
  return getProfile(userId);
}
