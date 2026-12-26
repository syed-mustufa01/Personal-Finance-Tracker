import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/** Runs the production build of the frontend on the real API and a real test database. */
const backend = path.resolve(import.meta.dirname, '../backend');
if (existsSync(`${backend}/.env`)) process.loadEnvFile(`${backend}/.env`);
const database = process.env.TEST_DATABASE_URL ?? 'postgresql://mizan:mizan@localhost:5432/mizan_test';
const port = 4100;
const baseURL = `http://localhost:${port}`;

const launchOptions = { executablePath: process.env.CHROMIUM_PATH || undefined };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, locale: 'en-US', timezoneId: 'UTC', trace: 'retain-on-failure', launchOptions },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 850 } } }],
  webServer: {
    command: 'npx prisma migrate deploy && npx tsx tests/e2e-server.ts',
    cwd: backend,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'development',
      PORT: String(port),
      DATABASE_URL: database,
      DIRECT_URL: database,
      APP_URL: baseURL,
      JWT_ACCESS_SECRET: 'only-used-by-the-automated-tests-0123456789',
      SHOW_RESET_LINK: 'true',
      SMTP_HOST: '',
      SERVE_FRONTEND_DIR: path.resolve(import.meta.dirname, 'dist'),
    },
  },
});
