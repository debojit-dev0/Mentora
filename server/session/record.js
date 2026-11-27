/**
 * SESSION RECORD
 * ==============
 *
 * Turns one finished (or abandoned) teaching session into the document that is saved to the cloud
 * and shown in the admin panel.
 *
 * What a record contains
 * ----------------------
 *  - who and what:  learnerName, topic, persona (+ the student's display name), language.
 *  - when:          createdAt (ISO), createdAtMs (for sorting), durationSec.
 *  - outcome:       status = "completed" (report generated), "no_report" (finished but too short or
 *                   off topic), or "incomplete" (the learner closed the tab before finishing).
 *  - content:       the full transcript and the knowledge-gap report (or null).
 *  - summary:       small precomputed fields used by the admin list (score, headline, concept counts,
 *                   score confidence, model used) so the list does not need to parse whole reports.
 *
 * Use cases
 * ---------
 *  - live/handler.js builds a record when a session ends and passes it to the session store.
 *  - admin/routes.js uses `toSummary` to list sessions without sending every transcript.
 */
import config from '../config.js';
import { traced } from '../logger.js';
import { countUserWords } from './transcript.js';

/**
 * Counts report concepts per status.
 * @param {{status: string}[]} concepts Concepts from a report.
 * @returns {{solid: number, shaky: number, wrong: number, missing: number}} Counts per status.
 */
function countConcepts(concepts = []) {
  const counts = { solid: 0, shaky: 0, wrong: 0, missing: 0 };
  concepts.forEach((c) => { counts[c.status] = (counts[c.status] || 0) + 1; });
  return counts;
}

/**
 * Builds the document to save for a session.
 * @param {object} input Session facts.
 * @param {string} input.learnerName Name the learner typed.
 * @param {string} input.topic Topic taught.
 * @param {string} input.persona Persona id (kid | peer | skeptic).
 * @param {string} input.language Language of the session.
 * @param {number} input.startedAtMs When the session started (ms since epoch).
 * @param {{role: string, text: string}[]} input.transcript Conversation lines.
 * @param {object|null} input.report The knowledge-gap report, or null.
 * @param {'completed'|'no_report'|'incomplete'} input.status How the session ended.
 * @param {string} [input.message] Why there is no report, if there is none.
 * @returns {object} The record to store.
 */
export const buildRecord = traced('buildRecord', function buildRecord({ learnerName, topic, persona, language, startedAtMs, transcript, report, status, message }) {
  const now = Date.now();
  return {
    learnerName,
    topic,
    persona,
    personaName: config.names[persona] || persona,
    language,
    status,
    createdAt: new Date(now).toISOString(),
    createdAtMs: now,
    durationSec: Math.round((now - startedAtMs) / 1000),
    studentWords: countUserWords(transcript),
    transcript,
    report: report || null,
    note: message || null,
    summary: {
      score: report ? report.understanding_score : null,
      headline: report ? report.headline : null,
      counts: countConcepts(report?.concepts),
      scoreConfidence: report?.meta?.scoreConfidence ?? null,
      model: report?.meta?.model ?? null,
    },
  };
}, 'record');

/**
 * Reduces a stored record to the small fields shown in the admin list.
 * @param {object} doc A stored session document.
 * @returns {object} Summary without transcript or full report.
 */
export function toSummary(doc) {
  return {
    id: doc.id,
    learnerName: doc.learnerName,
    topic: doc.topic,
    persona: doc.persona,
    personaName: doc.personaName,
    language: doc.language,
    status: doc.status,
    createdAt: doc.createdAt,
    createdAtMs: doc.createdAtMs,
    durationSec: doc.durationSec,
    studentWords: doc.studentWords,
    ...doc.summary,
  };
}
