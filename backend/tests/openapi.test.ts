import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { routeRegistry } from '../src/lib/route.js';
import { app } from './helpers.js';

describe('API documentation', () => {
  it('describes every endpoint', async () => {
    const { body } = await request(app).get('/api/openapi.json').expect(200);
    const documented = Object.values(body.paths as Record<string, object>).flatMap((p) => Object.keys(p)).length;
    expect(documented).toBe(routeRegistry.size);
    expect(body.paths['/transactions'].get.parameters.map((p: { name: string }) => p.name)).toContain('search');
    expect(body.paths['/reports/export'].get.parameters.map((p: { name: string }) => p.name).sort()).toEqual(['format', 'from', 'to']);
  });

  it('is served as a page', async () => {
    const res = await request(app).get('/api/docs/').expect(200);
    expect(res.text).toContain('swagger-ui');
  });

  it('sends security headers', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
