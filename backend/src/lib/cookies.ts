import type { CookieOptions, Response } from 'express';
import { env, isHttps } from '../config/env.js';

export const ACCESS_COOKIE = 'mizan_access';
export const REFRESH_COOKIE = 'mizan_refresh';

const base: CookieOptions = { httpOnly: true, secure: isHttps, sameSite: 'lax' };
const access: CookieOptions = { ...base, path: '/api' };
/** The refresh token is only ever sent to the endpoints that need it. */
const refresh: CookieOptions = { ...base, path: '/api/v1/auth' };

/** Without `expires`, the browser forgets the refresh cookie when it closes. */
export function setAuthCookies(res: Response, tokens: { accessToken: string; refreshToken?: string; expires?: Date }) {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, { ...access, maxAge: env.ACCESS_TOKEN_MINUTES * 60_000 });
  if (tokens.refreshToken) res.cookie(REFRESH_COOKIE, tokens.refreshToken, { ...refresh, expires: tokens.expires });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, access);
  res.clearCookie(REFRESH_COOKIE, refresh);
}
