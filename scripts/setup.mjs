/* Writes the .env files with fresh random secrets. It never changes a file that exists. */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { backend, root } from './shared.mjs';

const fill = (text, values) => Object.entries(values).reduce((out, [key, value]) => out.replace(new RegExp(`^${key}=.*$`, 'm'), () => `${key}=${value}`), text);

function write(file, example, values) {
  const name = path.relative(root, file);
  if (existsSync(file)) return console.log(`Kept     ${name} (it already exists)`);
  writeFileSync(file, fill(readFileSync(example, 'utf8'), values), { mode: 0o600 });
  console.log(`Created  ${name}`);
}

const compose = path.join(root, '.env');
write(compose, path.join(root, '.env.example'), {
  POSTGRES_PASSWORD: randomBytes(18).toString('hex'),
  JWT_ACCESS_SECRET: randomBytes(48).toString('base64url'),
  SEED_DEMO_PASSWORD: `demo-${randomBytes(4).toString('hex')}-1`,
});

// Local development uses the same database container, so both files must agree on its password.
const read = (key) => readFileSync(compose, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1] ?? '';
const database = (name) => `postgresql://mizan:${read('POSTGRES_PASSWORD')}@localhost:${read('POSTGRES_PORT') || 5432}/${name}`;
write(path.join(backend, '.env'), path.join(backend, '.env.example'), {
  DATABASE_URL: database('mizan'),
  TEST_DATABASE_URL: database('mizan_test'),
  JWT_ACCESS_SECRET: randomBytes(48).toString('base64url'),
  SEED_DEMO_PASSWORD: read('SEED_DEMO_PASSWORD'),
});

console.log(`
The demo user is demo@mizan.example with the password in SEED_DEMO_PASSWORD.
Using your own PostgreSQL? Change DATABASE_URL and TEST_DATABASE_URL in backend/.env.`);
