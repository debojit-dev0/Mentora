/**
 * HTTP APP (Express)
 * ==================
 *
 * Builds the Express application that serves:
 *   - GET /healthz : a tiny JSON health check (also reports the models in use). Used by
 *                    Cloud Run and for quick debugging.
 *   - POST /api/visual : the report page's picture (study diagram from the image model), see visual/routes.js.
 *   - /api/admin/* : the admin panel API (login, list, read, delete, CSV export), see admin/routes.js.
 *   - the built React client (client/dist) as static files, with an index.html fallback so the
 *     single-page app loads on any path.
 *
 * If the client has not been built yet, "/" explains how to build it, which avoids a confusing
 * blank page during development.
 *
 * Use cases
 * ---------
 *  - Production / Cloud Run: one container serves both the React app and the WebSocket.
 *  - Development: run Vite (`npm run dev:client`) which proxies /ws to this server.
 */
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import config from '../config.js';
import { createAdminRouter } from '../admin/routes.js';
import { createVisualRouter } from '../visual/routes.js';
import { traced } from '../logger.js';

/**
 * Creates the Express app (health check + static React client).
 * @returns {import('express').Express} The configured Express app.
 */
export const createApp = traced('createApp', function createApp() {
  const app = express();
  // Trust only Cloud Run's proxy: req.ip is then the address it saw, not one the client put in X-Forwarded-For.
  app.set('trust proxy', config.server.trustProxyHops);
  app.use('/api/admin', createAdminRouter());
  app.use('/api/visual', createVisualRouter());
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.get('/healthz', (_req, res) => res.json({ ok: true, models: config.models }));

  // Keep the admin panel out of search results (it is served by the same index.html as the app).
  app.use('/admin', (_req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  const here = path.dirname(fileURLToPath(import.meta.url));
  const dist = path.resolve(here, config.server.clientDistRelative);
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    app.get('/', (_req, res) => res.send('Client not built yet. Run "npm run build" (or "npm run dev:client").'));
  }
  return app;
}, 'http');
