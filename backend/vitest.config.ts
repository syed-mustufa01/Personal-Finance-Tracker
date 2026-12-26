import 'dotenv/config';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './tests/globalSetup.ts',
    include: ['tests/**/*.test.ts'],
    testTimeout: 20_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://mizan:mizan@localhost:5432/mizan_test',
      JWT_ACCESS_SECRET: 'only-used-by-the-automated-tests-0123456789',
      APP_URL: 'http://localhost:5173',
      SHOW_RESET_LINK: 'true',
      SMTP_HOST: '',
      CORS_ORIGINS: '',
    },
  },
});
