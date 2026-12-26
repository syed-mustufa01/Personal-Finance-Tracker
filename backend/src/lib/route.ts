import type { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import type { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { unauthorized } from './errors.js';
import { parseOrThrow } from './validate.js';

type Schema = z.ZodType;
type Out<S> = S extends Schema ? z.output<S> : undefined;

export interface Auth {
  userId: string;
  sessionId: string;
}

interface Context<P, Q, B> {
  params: Out<P>;
  query: Out<Q>;
  body: Out<B>;
  /** Reading this in a public route without a session answers 401. */
  auth: Auth;
  req: Request;
  res: Response;
}

export interface RouteDefinition<P = unknown, Q = unknown, B = unknown, R = unknown> {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  /** Express style, relative to /api/v1: '/goals/:id'. */
  path: string;
  tag: string;
  summary: string;
  description?: string;
  /** Every route needs a session unless it says otherwise. */
  public?: boolean;
  params?: P;
  query?: Q;
  body?: B;
  response?: R;
  status?: 200 | 201 | 204;
  /** For downloads: the handler writes the response itself. */
  produces?: string[];
  consumes?: 'multipart/form-data';
  /** Other documented outcomes, by status code. */
  errors?: Record<number, string>;
  use?: RequestHandler[];
}

/** Filled as routes are defined; the OpenAPI document is generated from it. */
export const routeRegistry = new Map<string, RouteDefinition>();

/**
 * Defines an endpoint once: the same schemas validate the request, type the
 * handler and produce the API documentation, so the three cannot disagree.
 */
export function route<P extends Schema | undefined, Q extends Schema | undefined, B extends Schema | undefined, R extends Schema | undefined>(
  router: Router,
  def: RouteDefinition<P, Q, B, R>,
  handler: (ctx: Context<P, Q, B>) => Promise<R extends Schema ? z.input<R> : void>,
) {
  routeRegistry.set(`${def.method} ${def.path}`, def as RouteDefinition);

  const run = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await handler({
        params: parseOrThrow(def.params, req.params) as Out<P>,
        query: parseOrThrow(def.query, req.query) as Out<Q>,
        body: parseOrThrow(def.body, req.body) as Out<B>,
        get auth() {
          if (!req.auth) throw unauthorized();
          return req.auth;
        },
        req,
        res,
      });
      if (res.headersSent || def.produces) return;
      if (!def.response) return void res.status(204).end();
      // Parsing keeps answers true to their documentation and drops every column it does not name.
      res.status(def.status ?? 200).json(def.response.parse(result));
    } catch (error) {
      next(error);
    }
  };

  router[def.method](def.path, ...(def.public ? [] : [requireAuth]), ...(def.use ?? []), run);
}
