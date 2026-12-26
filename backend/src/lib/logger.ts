import { pino } from 'pino';
import { env, isProduction } from '../config/env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
  // Tokens and passwords must never reach a log file.
  redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
  transport: env.NODE_ENV === 'development' && !isProduction ? { target: 'pino-pretty', options: { ignore: 'pid,hostname' } } : undefined,
});
