/**
 * FORMATTING AND REPORT HELPERS
 * =============================
 *
 * Small pure helpers shared by several components:
 *
 *  - `formatClock(seconds)`        -> "03:07" style timer text for the session screen.
 *  - `countByStatus(concepts)`     -> how many concepts are solid / shaky / wrong / missing
 *                                     (drives the report's tally and stacked bar).
 *  - `sortConcepts(concepts)`      -> problems first, solid last (CONFIG.statusOrder).
 *  - `studyPlanText(report)`       -> plain-text study plan for the "Copy study plan" button.
 *  - `copyText(text)`              -> copies text to the clipboard with a fallback for browsers that block the
 *                                     modern clipboard API (older Safari, embedded views, insecure frames).
 *
 * Use cases
 * ---------
 *  - Keeping components free of formatting logic and easy to read.
 */
import { CONFIG } from '../config.js';
import { traced } from './logger.js';

/**
 * Formats a number of seconds as MM:SS.
 * @param {number} seconds Elapsed seconds.
 * @returns {string} Zero padded clock text.
 */
export const formatClock = traced('formatClock', function formatClock(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}, 'format');

/**
 * Counts concepts per status.
 * @param {{status: string}[]} concepts Concepts from the report.
 * @returns {Record<string, number>} Counts keyed by status.
 */
export const countByStatus = traced('countByStatus', function countByStatus(concepts) {
  const counts = { solid: 0, shaky: 0, wrong: 0, missing: 0 };
  concepts.forEach((c) => { counts[c.status] = (counts[c.status] || 0) + 1; });
  return counts;
}, 'format');

/**
 * Returns concepts ordered by how urgently they need attention.
 * @param {{status: string}[]} concepts Concepts from the report.
 * @returns {{status: string}[]} A sorted copy.
 */
export const sortConcepts = traced('sortConcepts', function sortConcepts(concepts) {
  const rank = (s) => CONFIG.statusOrder.indexOf(s);
  return [...concepts].sort((a, b) => rank(a.status) - rank(b.status));
}, 'format');

/**
 * Builds a plain-text study plan from a report.
 * @param {object} report The knowledge-gap report.
 * @returns {string} Text ready to copy to the clipboard.
 */
export const studyPlanText = traced('studyPlanText', function studyPlanText(report) {
  const bullets = (a) => (a || []).map((s) => `- ${s}`).join('\n');
  return `Mentora report: ${report.headline} (${report.understanding_score}/100)\n\nStudy next:\n${bullets(report.study_next)}\n\nMisconceptions:\n${bullets(report.misconceptions)}\n\nPractice:\n${bullets(report.practice_questions)}`;
}, 'format');

/**
 * Copies text to the clipboard. Tries the modern async API first and falls back to a temporary
 * off-screen textarea with `document.execCommand('copy')`, which works in more browsers and webviews.
 * @param {string} text Text to copy.
 * @returns {Promise<boolean>} True when the text was copied.
 */
export const copyText = traced('copyText', async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
    document.body.appendChild(box);
    box.select();
    box.setSelectionRange(0, text.length);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(box);
    return ok;
  }
}, 'format');
