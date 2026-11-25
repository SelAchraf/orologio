import { Router } from 'express';
import { buildRobots, buildSitemap } from './seo.service.js';

/**
 * Served at the site root, outside `/api/v1` (D-046): in production the web server forwards
 * `/robots.txt` and `/sitemap.xml` on the storefront origin to the API, as Vite does in development.
 */
export const seoRouter = Router();

seoRouter.get('/robots.txt', (_req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(buildRobots());
});

seoRouter.get('/sitemap.xml', async (_req, res, next) => {
  try {
    res
      .type('application/xml')
      .set('Cache-Control', 'public, max-age=3600')
      .send(await buildSitemap());
  } catch (err) {
    next(err);
  }
});
