import { z } from 'zod';
import { text } from '../../lib/schemas.js';
import { email, newPassword } from '../auth/auth.schema.js';

export const updateProfileBody = z.object({
  name: text(80, 'Your name').optional(),
  email: email.optional(),
  currentPassword: z.string().max(200).optional().meta({ description: 'Needed only to change the email' }),
});

export const changePasswordBody = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword,
});

export const deleteAccountBody = z.object({ password: z.string().min(1, 'Enter your password').max(200) });
