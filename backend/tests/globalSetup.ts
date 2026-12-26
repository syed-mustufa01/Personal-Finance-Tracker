import { execSync } from 'node:child_process';

/** Tests run on a real PostgreSQL, through the real migrations. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://mizan:mizan@localhost:5432/mizan_test';
  if (!/test/.test(new URL(url).pathname)) throw new Error('The name of the test database must contain "test".');
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url }, stdio: 'pipe' });
}
