/**
 * VISUAL STUDY AID: ROUTES
 * ========================
 *
 * HTTP endpoint used by the report page's "Create picture" button.
 *
 *   POST /api/visual   {topic, language, points: string[]}  ->  {mimeType, data (base64), model}
 *
 * Protection: JSON bodies are size limited, and each IP may request only a few pictures per minute
 * (`config.visual.ratePerMinute`) because every call spends image-model quota. Errors are returned as
 * {error} with a friendly message and never include stack traces.
 *
 * Use cases
 * ---------
 *  - Mounted at /api/visual by http/app.js.
 */
import express from 'express';
import config from '../config.js';
import { info, traced } from '../logger.js';
import { generateVisual } from './service.js';

const hits = new Map(); // ip -> timestamps (ms) of recent requests

/**
 * Per-IP rate limit (sliding one minute window).
 * @param {string} ip Client address.
 * @returns {boolean} True when the request may proceed.
 */
function allowed(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= config.visual.ratePerMinute) { hits.set(ip, recent); return false; }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

/**
 * Creates the router for /api/visual.
 * @returns {import('express').Router} The router.
 */
export const createVisualRouter = traced('createVisualRouter', function createVisualRouter() {
  const router = express.Router();
  router.use(express.json({ limit: config.visual.maxBodyBytes }));
  router.post('/', async (req, res) => {
    if (!allowed(req.ip)) return res.status(429).json({ error: 'Too many pictures requested. Please wait a minute.' });
    try {
      const out = await Promise.race([
        generateVisual(req.body),
        new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('The picture took too long. Please try again.'), { status: 504 })), config.visual.timeoutMs)),
      ]);
      res.set('Cache-Control', 'no-store').json(out);
    } catch (e) {
      info('visual', 'failed', { message: e?.message, status: e?.status });
      const status = [400, 502, 504].includes(e?.status) ? e.status : 500;
      res.status(status).json({ error: status === 500 ? 'Could not create the picture right now. Please try again.' : e.message });
    }
  });
  return router;
}, 'visual');
