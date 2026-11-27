/**
 * ADMIN API ROUTES (/api/admin)
 * =============================
 *
 * The HTTP API behind the admin panel, used by the React page at /admin.
 *
 * Endpoints
 * ---------
 *   POST   /api/admin/login          {password} -> {token, expiresAt}        (rate limited, no auth)
 *   GET    /api/admin/sessions       -> {sessions: [summary...]}             newest first, no transcripts
 *   GET    /api/admin/sessions/:id   -> the full record: transcript + report
 *   DELETE /api/admin/sessions/:id   -> {ok: true}                           removes one learner's data
 *   GET    /api/admin/export.csv     -> CSV of all session summaries         (for spreadsheets)
 *
 * Every endpoint except login requires `Authorization: Bearer <token>` (admin/auth.js). When no admin
 * password is configured, everything answers 503 so the panel can never be reached by accident.
 *
 * Security details
 * ----------------
 *  - Login attempts are rate limited per IP; passwords are compared in constant time.
 *  - Session ids are validated by the store before use (no path traversal).
 *  - The CSV export neutralises spreadsheet formula injection: any cell starting with = + - @ gets a
 *    leading apostrophe, because learner-typed text (name, topic) ends up in the file.
 *  - Responses are sent with `Cache-Control: no-store` so student data is not cached by browsers/proxies.
 *
 * Use cases
 * ---------
 *  - Faculty review each student's reports, filter by name or topic, export to a spreadsheet, and delete
 *    a student's data on request.
 */
import express from 'express';
import config from '../config.js';
import { error, info } from '../logger.js';
import { toSummary } from '../session/record.js';
import { sessionStore } from '../storage/index.js';
import { clearFailures, isAdminEnabled, issueToken, loginAllowed, passwordMatches, recordFailure, requireAdmin } from './auth.js';

/**
 * Neutralises spreadsheet formulas and quotes a value for CSV.
 * @param {*} value Cell value.
 * @returns {string} Safe CSV cell.
 */
export function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Builds the CSV text for a list of session summaries.
 * @param {object[]} summaries Session summaries.
 * @returns {string} CSV with a header row.
 */
export function toCsv(summaries) {
  const cols = ['createdAt', 'learnerName', 'topic', 'personaName', 'language', 'status', 'score', 'scoreConfidence', 'solid', 'shaky', 'wrong', 'missing', 'durationSec', 'studentWords', 'model', 'headline', 'id'];
  const rows = summaries.map((s) => cols.map((c) => csvCell(['solid', 'shaky', 'wrong', 'missing'].includes(c) ? s.counts?.[c] : s[c])).join(','));
  return [cols.join(','), ...rows].join('\n');
}

/**
 * Creates the admin router.
 * @returns {import('express').Router} Router to mount at /api/admin.
 */
export function createAdminRouter() {
  const router = express.Router();
  router.use(express.json({ limit: '10kb' }));
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!isAdminEnabled()) return res.status(503).json({ error: 'Admin panel is not configured on this server' });
    return next();
  });

  // Login handler is intentionally not wrapped by traced(): its input is a password.
  router.post('/login', (req, res) => {
    const ip = req.ip;
    if (!loginAllowed(ip)) return res.status(429).json({ error: 'Too many attempts. Try again in a minute.' });
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || !passwordMatches(password)) {
      recordFailure(ip);
      return res.status(401).json({ error: 'Wrong password' });
    }
    clearFailures(ip);
    info('admin', 'admin login ok', { ip });
    return res.json(issueToken());
  });

  router.use(requireAdmin);

  router.get('/sessions', async (_req, res) => {
    try {
      info('admin', 'CALL listSessions');
      const docs = await sessionStore.list(config.admin.maxSessionsListed);
      res.json({ sessions: docs.map(toSummary) });
    } catch (e) {
      error('admin', 'list failed', { message: e?.message });
      res.status(500).json({ error: 'Could not load sessions' });
    }
  });

  router.get('/sessions/:id', async (req, res) => {
    try {
      info('admin', 'CALL getSession', { id: req.params.id });
      const doc = await sessionStore.get(req.params.id);
      if (!doc) return res.status(404).json({ error: 'Session not found' });
      return res.json(doc);
    } catch (e) {
      error('admin', 'get failed', { message: e?.message });
      return res.status(500).json({ error: 'Could not load the session' });
    }
  });

  router.delete('/sessions/:id', async (req, res) => {
    try {
      info('admin', 'CALL deleteSession', { id: req.params.id });
      await sessionStore.remove(req.params.id);
      res.json({ ok: true });
    } catch (e) {
      error('admin', 'delete failed', { message: e?.message });
      res.status(500).json({ error: 'Could not delete the session' });
    }
  });

  router.get('/export.csv', async (_req, res) => {
    try {
      info('admin', 'CALL exportCsv');
      const docs = await sessionStore.list(config.admin.maxSessionsListed);
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', 'attachment; filename="mentora-sessions.csv"');
      res.send(toCsv(docs.map(toSummary)));
    } catch (e) {
      error('admin', 'export failed', { message: e?.message });
      res.status(500).json({ error: 'Could not export' });
    }
  });

  return router;
}
