import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';

/**
 * The app as the browser tests see it. The tests create many users from one address,
 * so the rate limits are off here. `tests/auth.test.ts` checks the limits themselves.
 */
if (!/test/.test(new URL(env.DATABASE_URL).pathname)) throw new Error('The browser tests must run on a test database.');
createApp({ rateLimits: false }).listen(env.PORT);
