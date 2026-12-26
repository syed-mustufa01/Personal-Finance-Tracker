import { writeFileSync } from 'node:fs';
import { createApp } from '../src/app.js';
import { buildOpenApi } from '../src/docs/openapi.js';

// Creating the app registers every route.
createApp();
const target = process.argv[2] ?? 'openapi.json';
writeFileSync(target, `${JSON.stringify(buildOpenApi(), null, 2)}\n`);
console.log(`Wrote ${target}`);
process.exit(0);
