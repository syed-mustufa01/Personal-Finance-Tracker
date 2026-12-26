import { STATUS_CODES } from 'node:http';
import { z } from 'zod';
import { ACCESS_COOKIE } from '../lib/cookies.js';
import { type RouteDefinition, routeRegistry } from '../lib/route.js';

type Json = Record<string, unknown>;

const toSchema = (schema: unknown, io: 'input' | 'output'): Json => {
  const { $schema: _, ...json } = z.toJSONSchema(schema as z.ZodType, { io, unrepresentable: 'any' }) as Json;
  return json;
};

const errorBody = { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } };

function parameters(def: RouteDefinition, place: 'path' | 'query') {
  const source = place === 'path' ? def.params : def.query;
  if (!source) return [];
  const root = toSchema(source, 'input') as { properties?: Json; required?: string[]; allOf?: { properties?: Json; required?: string[] }[] };
  return [root, ...(root.allOf ?? [])].flatMap(({ properties = {}, required = [] }) =>
    Object.entries(properties).map(([name, schema]) => ({
      name,
      in: place,
      required: place === 'path' || required.includes(name),
      schema,
      ...((schema as Json).description ? { description: (schema as Json).description } : {}),
    })),
  );
}

function responses(def: RouteDefinition) {
  const failures: Partial<Record<number, string>> = {
    ...(!def.public && { 401: 'There is no valid session' }),
    ...(def.params ? { 404: 'Not found, or it belongs to someone else' } : {}),
    ...(def.body || def.query || def.params ? { 422: 'Some fields are not valid' } : {}),
    ...def.errors,
  };
  const success = def.produces
    ? { 200: { description: 'The file', content: Object.fromEntries(def.produces.map((t) => [t, { schema: { type: 'string', format: 'binary' } }])) } }
    : def.response
      ? {
          [def.status ?? 200]: {
            description: STATUS_CODES[def.status ?? 200],
            content: { 'application/json': { schema: toSchema(def.response, 'output') } },
          },
        }
      : { 204: { description: 'Done' } };
  return {
    ...success,
    ...Object.fromEntries(Object.entries(failures).map(([status, description]) => [status, { description, content: errorBody }])),
  };
}

function requestBody(def: RouteDefinition) {
  if (def.consumes) {
    return {
      required: true,
      content: { [def.consumes]: { schema: { type: 'object', required: ['avatar'], properties: { avatar: { type: 'string', format: 'binary' } } } } },
    };
  }
  return def.body ? { required: true, content: { 'application/json': { schema: toSchema(def.body, 'input') } } } : undefined;
}

/** Built from the same definitions that serve the requests. Call it after the routers exist. */
export function buildOpenApi() {
  const paths: Record<string, Json> = {};
  for (const def of routeRegistry.values()) {
    const path = def.path.replace(/:(\w+)/g, '{$1}');
    (paths[path] ??= {})[def.method] = {
      tags: [def.tag],
      summary: def.summary,
      ...(def.description && { description: def.description }),
      parameters: [...parameters(def, 'path'), ...parameters(def, 'query')],
      ...(requestBody(def) && { requestBody: requestBody(def) }),
      responses: responses(def),
      ...(def.public && { security: [] }),
    };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Mizan API',
      version: '1.0.0',
      description: [
        'REST API of the Mizan personal finance tracker.',
        '',
        '**Sign in first.** `POST /auth/login` sets HttpOnly cookies, and the browser sends them from then on.',
        '',
        '**Requests that change something** need the header `X-Requested-With: mizan`, which protects against cross-site requests. This page adds it for you.',
        '',
        '**Money** is text with two decimals, such as `"1250.50"`, so that no precision is lost. **Dates** are `YYYY-MM-DD`.',
      ].join('\n'),
    },
    servers: [{ url: '/api/v1' }],
    tags: [...new Set([...routeRegistry.values()].map((d) => d.tag))].map((name) => ({ name })),
    security: [{ session: [] }],
    paths,
    components: {
      securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: ACCESS_COOKIE } },
      schemas: {
        Error: toSchema(
          z.object({
            error: z.object({
              code: z.string(),
              message: z.string(),
              details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
            }),
          }),
          'output',
        ),
      },
    },
  };
}
