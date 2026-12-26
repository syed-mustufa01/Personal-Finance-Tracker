import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';

const limiter = (options: Partial<Options>) =>
  rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please wait a little and try again.' } });
    },
    ...options,
  });

const minutes = (n: number) => n * 60_000;

export const createLimiters = () => ({
  api: limiter({ windowMs: minutes(1), limit: 300 }),
  /** Failed sign-ins, counted per address and account together. */
  login: limiter({
    windowMs: minutes(15),
    limit: 8,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 254)}`,
  }),
  /** Failed sign-ins from one address over all accounts, against password spraying. */
  loginByAddress: limiter({ windowMs: minutes(15), limit: 40, skipSuccessfulRequests: true }),
  register: limiter({ windowMs: minutes(60), limit: 20 }),
  passwordReset: limiter({ windowMs: minutes(60), limit: 8 }),
  /** Endpoints that ask for the current password again. */
  passwordCheck: limiter({ windowMs: minutes(15), limit: 10, skipSuccessfulRequests: true }),
});

export type Limiters = ReturnType<typeof createLimiters>;
