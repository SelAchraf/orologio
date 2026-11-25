import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { apiRouter } from './routes.js';
import { seoRouter } from './modules/seo/seo.router.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';

export const API_PREFIX = '/api/v1';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  // Never log credentials: the request cookie and the login response's Set-Cookie both carry the
  // raw session token.
  app.use(
    pinoHttp({
      logger,
      redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    }),
  );

  app.use(API_PREFIX, apiRouter);
  app.use(seoRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
