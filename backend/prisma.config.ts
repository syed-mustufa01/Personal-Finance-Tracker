import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  // Read directly so that `prisma generate` also works where no database is configured.
  // DIRECT_URL is for hosts such as Neon, where migrations must skip the connection pooler.
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL || '' },
});
