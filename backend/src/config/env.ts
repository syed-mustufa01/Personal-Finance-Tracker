import 'dotenv/config';
import { z } from 'zod';

const flag = z.enum(['true', 'false']).default('false').transform((v) => v === 'true');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_ACCESS_SECRET: z.string({ error: 'JWT_ACCESS_SECRET is required' }).min(32, 'JWT_ACCESS_SECRET needs at least 32 characters'),
    ACCESS_TOKEN_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
    REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    APP_URL: z.url().default('http://localhost:5173'),
    CORS_ORIGINS: z
      .string()
      .default('')
      .transform((v) => v.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean)),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    MAIL_FROM: z.string().default('Mizan <no-reply@example.com>'),
    SHOW_RESET_LINK: flag,
    SERVE_FRONTEND_DIR: z.string().optional(),
  })
  .refine((e) => !(e.NODE_ENV === 'production' && e.SHOW_RESET_LINK), {
    message: 'SHOW_RESET_LINK would let anyone reset any password. It must be false in production.',
    path: ['SHOW_RESET_LINK'],
  })
  .refine((e) => e.NODE_ENV !== 'production' || /^https:|^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(e.APP_URL), {
    message: 'APP_URL must start with https:// in production, because sessions must not travel unencrypted.',
    path: ['APP_URL'],
  });

// An empty line in .env means "not set", so that defaults still apply.
const present = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));
const parsed = schema.safeParse(present);

if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`The environment is not set up correctly:\n${lines.join('\n')}\nSee .env.example.`);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const appUrl = env.APP_URL.replace(/\/$/, '');
/** Only a production build tried out on localhost is served without encryption. */
export const isHttps = appUrl.startsWith('https:');
export const allowedOrigins = [new URL(env.APP_URL).origin, ...env.CORS_ORIGINS];
