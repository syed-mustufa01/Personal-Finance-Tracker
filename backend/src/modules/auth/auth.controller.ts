import { Router } from 'express';
import { z } from 'zod';
import { clearAuthCookies, REFRESH_COOKIE } from '../../lib/cookies.js';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import { runUserJobs } from '../../jobs/userJobs.js';
import type { Limiters } from '../../middleware/rateLimit.js';
import { getProfile } from '../users/users.service.js';
import { forgotBody, loginBody, Profile, registerBody, resetBody, SessionInfo } from './auth.schema.js';
import { register, requestPasswordReset, resetPassword, verifyLogin } from './auth.service.js';
import { closeSessionByToken, listSessions, openSession, refreshSession, revokeSession, revokeSessions } from './session.service.js';

const tag = 'Authentication';

export function createAuthRouter(limiters: Limiters) {
  const router = Router();

  route(
    router,
    {
      method: 'post',
      path: '/auth/register',
      tag,
      summary: 'Create an account and sign in',
      public: true,
      body: registerBody,
      response: Profile,
      status: 201,
      errors: { 409: 'The email is already registered' },
      use: [limiters.register],
    },
    async ({ body, req, res }) => {
      const user = await register(body);
      await openSession(req, res, user.id);
      return getProfile(user.id);
    },
  );

  route(
    router,
    {
      method: 'post',
      path: '/auth/login',
      tag,
      summary: 'Sign in',
      description: 'Sets the access and refresh tokens as HttpOnly cookies.',
      public: true,
      body: loginBody,
      response: Profile,
      errors: { 401: 'The email or password is wrong' },
      use: [limiters.loginByAddress, limiters.login],
    },
    async ({ body, req, res }) => {
      const user = await verifyLogin(body);
      await openSession(req, res, user.id, body.remember);
      await runUserJobs(user.id);
      return getProfile(user.id);
    },
  );

  route(
    router,
    {
      method: 'post',
      path: '/auth/refresh',
      tag,
      summary: 'Get a new access token',
      description: 'Uses and replaces the refresh cookie. A refresh token that was already used ends its session.',
      public: true,
      response: Profile,
      errors: { 401: 'The session has ended' },
    },
    async ({ req, res }) => {
      const userId = await refreshSession(res, req.cookies?.[REFRESH_COOKIE]);
      await runUserJobs(userId);
      return getProfile(userId);
    },
  );

  route(router, { method: 'post', path: '/auth/logout', tag, summary: 'Sign out of this device', public: true }, async ({ req, res }) => {
    await closeSessionByToken(req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res);
  });

  route(
    router,
    {
      method: 'post',
      path: '/auth/forgot-password',
      tag,
      summary: 'Ask for a password reset link',
      description:
        'Answers the same way whether or not the email is registered. `resetLink` appears only on local setups without email, where SHOW_RESET_LINK is on.',
      public: true,
      body: forgotBody,
      response: z.object({ message: z.string(), resetLink: z.string().optional() }),
      use: [limiters.passwordReset],
    },
    async ({ body }) => ({
      message: 'If an account uses this email, a reset link is on its way.',
      ...(await requestPasswordReset(body.email)),
    }),
  );

  route(
    router,
    {
      method: 'post',
      path: '/auth/reset-password',
      tag,
      summary: 'Choose a new password with a reset link',
      description: 'Signs the user out on every device.',
      public: true,
      body: resetBody,
      errors: { 400: 'The link has expired or was used' },
      use: [limiters.passwordReset],
    },
    async ({ body, res }) => {
      await resetPassword(body);
      clearAuthCookies(res);
    },
  );

  route(router, { method: 'get', path: '/auth/sessions', tag, summary: 'List signed-in devices', response: z.array(SessionInfo) }, ({ auth }) =>
    listSessions(auth.userId, auth.sessionId),
  );

  route(router, { method: 'delete', path: '/auth/sessions', tag, summary: 'Sign out of every other device' }, async ({ auth }) => {
    await revokeSessions(auth.userId, { except: auth.sessionId });
  });

  route(router, { method: 'delete', path: '/auth/sessions/:id', tag, summary: 'Sign out of one device', params: idParams }, ({ auth, params }) =>
    revokeSession(auth.userId, params.id),
  );

  return router;
}
