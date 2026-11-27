/**
 * ADMIN FORMATTING AND FILTER HELPERS
 * ===================================
 *
 * Pure helpers for the admin dashboard, kept out of the components so they are easy to read and test:
 *
 *  - `formatDate(iso)`             -> "27 Nov 2026, 12:45" in the viewer's locale.
 *  - `formatDuration(seconds)`     -> "3 min 07 s".
 *  - `STATUS_LABELS`               -> words for the stored statuses (completed / no_report / incomplete).
 *  - `computeStats(sessions)`      -> totals shown in the stat cards (sessions, learners, average score ...).
 *  - `filterSessions(list, f)`     -> applies the search text, status and language filters.
 *  - `sortSessions(list, mode)`    -> newest, oldest, highest/lowest score, name.
 *
 * Use cases
 * ---------
 *  - AdminDashboard uses these to turn the raw list from the server into stats and a filtered table.
 */
import { traced } from '../lib/logger.js';

/** Human labels for session statuses. */
export const STATUS_LABELS = { completed: 'Completed', no_report: 'No report', incomplete: 'Left early' };

/**
 * Formats an ISO date for display.
 * @param {string} iso ISO-8601 date string.
 * @returns {string} Localised date and time.
 */
export const formatDate = traced('formatDate', function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}, 'admin');

/**
 * Formats a duration in seconds.
 * @param {number} seconds Duration.
 * @returns {string} For example "3 min 07 s".
 */
export const formatDuration = traced('formatDuration', function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '';
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return m ? `${m} min ${s} s` : `${seconds} s`;
}, 'admin');

/**
 * Computes the dashboard statistics.
 * @param {object[]} sessions Session summaries.
 * @returns {{total: number, completed: number, learners: number, avgScore: number|null}} Totals.
 */
export const computeStats = traced('computeStats', function computeStats(sessions) {
  const scored = sessions.filter((s) => typeof s.score === 'number');
  return {
    total: sessions.length,
    completed: sessions.filter((s) => s.status === 'completed').length,
    learners: new Set(sessions.map((s) => (s.learnerName || '').trim().toLowerCase())).size,
    avgScore: scored.length ? Math.round(scored.reduce((a, s) => a + s.score, 0) / scored.length) : null,
  };
}, 'admin');

/**
 * Applies the dashboard filters.
 * @param {object[]} sessions Session summaries.
 * @param {{text: string, status: string, language: string}} f Search text (name or topic), status and language ("" = all).
 * @returns {object[]} Matching sessions.
 */
export const filterSessions = traced('filterSessions', function filterSessions(sessions, f) {
  const q = f.text.trim().toLowerCase();
  return sessions.filter((s) => (!q || `${s.learnerName} ${s.topic}`.toLowerCase().includes(q))
    && (!f.status || s.status === f.status)
    && (!f.language || s.language === f.language));
}, 'admin');

/**
 * Sorts a copy of the sessions.
 * @param {object[]} sessions Session summaries.
 * @param {'newest'|'oldest'|'high'|'low'|'name'} mode Sort mode.
 * @returns {object[]} Sorted copy.
 */
export const sortSessions = traced('sortSessions', function sortSessions(sessions, mode) {
  const by = {
    newest: (a, b) => b.createdAtMs - a.createdAtMs,
    oldest: (a, b) => a.createdAtMs - b.createdAtMs,
    high: (a, b) => (b.score ?? -1) - (a.score ?? -1),
    low: (a, b) => (a.score ?? 101) - (b.score ?? 101),
    name: (a, b) => (a.learnerName || '').localeCompare(b.learnerName || ''),
  };
  return [...sessions].sort(by[mode] || by.newest);
}, 'admin');
