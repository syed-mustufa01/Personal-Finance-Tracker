import { Router } from 'express';
import multer from 'multer';
import { clearAuthCookies } from '../../lib/cookies.js';
import { route } from '../../lib/route.js';
import type { Limiters } from '../../middleware/rateLimit.js';
import { Profile } from '../auth/auth.schema.js';
import { exportUserData } from './export.service.js';
import { changePasswordBody, deleteAccountBody, updateProfileBody } from './users.schema.js';
import { changePassword, deleteUser, getProfile, readAvatar, removeAvatar, saveAvatar, updateProfile } from './users.service.js';

const tag = 'Users';
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0 } });

export function createUsersRouter(limiters: Limiters) {
  const router = Router();

  route(router, { method: 'get', path: '/users/me', tag, summary: 'Read your profile and preferences', response: Profile }, ({ auth }) =>
    getProfile(auth.userId),
  );

  route(
    router,
    {
      method: 'patch',
      path: '/users/me',
      tag,
      summary: 'Change your name or email',
      body: updateProfileBody,
      response: Profile,
      errors: { 409: 'Another account uses this email' },
      use: [limiters.passwordCheck],
    },
    ({ auth, body }) => updateProfile(auth.userId, body),
  );

  route(
    router,
    {
      method: 'delete',
      path: '/users/me',
      tag,
      summary: 'Delete your account and all of its data',
      body: deleteAccountBody,
      use: [limiters.passwordCheck],
    },
    async ({ auth, body, res }) => {
      await deleteUser(auth.userId, body.password);
      clearAuthCookies(res);
    },
  );

  route(
    router,
    {
      method: 'post',
      path: '/users/me/password',
      tag,
      summary: 'Change your password',
      description: 'Signs out every other device.',
      body: changePasswordBody,
      use: [limiters.passwordCheck],
    },
    ({ auth, body }) => changePassword(auth.userId, auth.sessionId, body),
  );

  route(
    router,
    { method: 'get', path: '/users/me/avatar', tag, summary: 'Your profile picture', produces: ['image/png', 'image/jpeg', 'image/webp'] },
    async ({ auth, res }) => {
      const avatar = await readAvatar(auth.userId);
      res.set({ 'Content-Type': avatar.mimeType, 'Cache-Control': 'private, max-age=86400' }).send(Buffer.from(avatar.data));
    },
  );

  route(
    router,
    {
      method: 'put',
      path: '/users/me/avatar',
      tag,
      summary: 'Upload a profile picture (PNG, JPEG or WebP, up to 2 MB)',
      consumes: 'multipart/form-data',
      response: Profile,
      errors: { 413: 'The file is too large' },
      use: [upload.single('avatar')],
    },
    ({ auth, req }) => saveAvatar(auth.userId, req.file?.buffer),
  );

  route(router, { method: 'delete', path: '/users/me/avatar', tag, summary: 'Remove your profile picture', response: Profile }, ({ auth }) =>
    removeAvatar(auth.userId),
  );

  route(
    router,
    { method: 'get', path: '/users/me/export', tag, summary: 'Download all of your data as JSON', produces: ['application/json'] },
    async ({ auth, res }) => {
      const data = await exportUserData(auth.userId);
      res.attachment('mizan-data.json').type('application/json').send(JSON.stringify(data, null, 2));
    },
  );

  return router;
}
