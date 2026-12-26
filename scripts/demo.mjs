/*
 * Runs the whole app with made-up data and nothing to set up: it brings its own
 * PostgreSQL, which keeps its files in .demo-data. For trying Mizan out only.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import { backend, bin, frontend, installMissing, npm, root, runNode, startNode } from './shared.mjs';

const folder = path.join(root, '.demo-data');
const secretsFile = path.join(root, '.demo-secrets.json');
const url = (port) => `http://localhost:${port}`;

const freePort = (wanted) =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () => (wanted ? resolve(freePort(0)) : reject(new Error('No free port was found.'))));
    server.listen(wanted, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

async function loadPostgres() {
  try {
    return (await import('embedded-postgres')).default;
  } catch {
    console.log('Installing the bundled PostgreSQL ...');
    await npm(['install', '--no-audit', '--no-fund', '--no-save'], { cwd: root });
    try {
      return (await import('embedded-postgres')).default;
    } catch {
      throw new Error('There is no bundled PostgreSQL for this computer. Use Docker or your own PostgreSQL instead, as the README explains.');
    }
  }
}

const EmbeddedPostgres = await loadPostgres();
await installMissing();
console.log('Building the app ...');
await npm(['run', 'build'], { cwd: frontend, stdio: ['ignore', 'ignore', 'inherit'] });

const isNew = !existsSync(path.join(folder, 'PG_VERSION')) || !existsSync(secretsFile);
if (isNew) rmSync(folder, { recursive: true, force: true });
const secrets = isNew
  ? { database: randomBytes(18).toString('hex'), jwt: randomBytes(48).toString('base64url'), demo: `demo-${randomBytes(4).toString('hex')}-1` }
  : JSON.parse(readFileSync(secretsFile, 'utf8'));
if (isNew) writeFileSync(secretsFile, JSON.stringify(secrets), { mode: 0o600 });

const databasePort = await freePort(54329);
const appPort = await freePort(4000);
const postgres = new EmbeddedPostgres({
  databaseDir: folder,
  user: 'mizan',
  password: secrets.database,
  port: databasePort,
  persistent: true,
  // PostgreSQL refuses to run as root, which is common in containers.
  createPostgresUser: process.getuid?.() === 0,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: () => {},
  onError: (message) => message instanceof Error && console.error(message.message),
});

console.log('Starting the database ...');
if (isNew) await postgres.initialise();
await postgres.start();

let app;
let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  app?.kill();
  await postgres.stop().catch(() => {});
  process.exit(code);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());

try {
  if (isNew) await postgres.createDatabase('mizan');
  const database = `postgresql://mizan:${secrets.database}@localhost:${databasePort}/mizan`;
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    PORT: String(appPort),
    DATABASE_URL: database,
    DIRECT_URL: database,
    JWT_ACCESS_SECRET: secrets.jwt,
    APP_URL: url(appPort),
    CORS_ORIGINS: '',
    TRUST_PROXY: '0',
    SMTP_HOST: '',
    SHOW_RESET_LINK: 'true',
    SEED_DEMO_PASSWORD: secrets.demo,
    SERVE_FRONTEND_DIR: path.join(frontend, 'dist'),
  };
  const options = { cwd: backend, env, stdio: ['ignore', 'ignore', 'inherit'] };
  await runNode([bin(backend, 'prisma/build/index.js'), 'migrate', 'deploy'], options);
  if (isNew) {
    console.log('Adding a year of sample data ...');
    await runNode([bin(backend, 'tsx/dist/cli.mjs'), 'prisma/seed.ts'], options);
  }
  app = startNode([bin(backend, 'tsx/dist/cli.mjs'), 'src/server.ts'], options);
  app.on('exit', (code) => void stop(code ?? 0));
  for (let i = 0; ; i++) {
    if (await fetch(`${url(appPort)}/api/health`).then((r) => r.ok, () => false)) break;
    if (i > 100) throw new Error('The server did not start.');
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  console.log(`
  Mizan is running at ${url(appPort)}

    Email      demo@mizan.example
    Password   ${secrets.demo}

  API docs: ${url(appPort)}/api/docs
  Press Ctrl+C to stop. Your changes are kept in .demo-data; delete that folder to start again.
`);
} catch (error) {
  console.error(`\n${error.message}`);
  await stop(1);
}
