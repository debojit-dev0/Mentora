/**
 * REPORT SERVICE
 * ==============
 *
 * Orchestrates the end-of-session knowledge-gap report. It is the multi-model loop from the
 * Gemini 4 hackathon guide, in four steps:
 *
 *   1. Cheap guard   : fewer than config.report.minStudentWords words -> no model is called.
 *   2. Decision 1    : gate (on topic? enough substance?) + calibrated understanding score
 *                      + routing choice (see report/gate.js).
 *   3. Gemini 4      : Hydrogen (fast, default), Neon (when Decision 1 is unsure) or Carbon (only
 *                      when Decision 1 asks for deep analysis) writes the structured report via the
 *                      Interactions API.
 *   4. Merge         : the calibrated Decision 1 score replaces the model's own score, and a
 *                      `meta` block records which models ran, why, and the confidence, so the UI
 *                      can be transparent and a human stays in control of how to read the result.
 *
 * Use cases
 * ---------
 *  - live/handler.js calls `buildReport` when the student clicks "Finish & get report".
 */
import config from '../config.js';
import { generateStructured } from '../genai/interactions.js';
import { traced } from '../logger.js';
import { countUserWords } from '../session/transcript.js';
import { assessSession, chooseReportModel } from './gate.js';
import { buildReportPrompt } from './prompt.js';
import { reportSchema } from './schema.js';

/**
 * Builds the knowledge-gap report for a finished session.
 * @param {string} topic Topic that was taught.
 * @param {string} language Language of the report.
 * @param {{role: 'user'|'model', text: string}[]} transcript Session transcript.
 * @returns {Promise<{report: object|null, message?: string}>} The report, or `report: null` with a message explaining why none was produced.
 */
export const buildReport = traced('buildReport', async function buildReport(topic, language, transcript) {
  if (countUserWords(transcript) < config.report.minStudentWords) {
    return { report: null, message: config.report.tooShortMessage };
  }

  const { verdict, signals } = await assessSession(topic, transcript);
  if (verdict === 'off_topic') return { report: null, message: config.report.offTopicMessage };
  if (verdict === 'too_thin') return { report: null, message: config.report.tooShortMessage };

  const route = chooseReportModel(signals);
  const { data } = await generateStructured({
    model: route.model,
    thinkingLevel: route.thinkingLevel,
    input: buildReportPrompt(topic, language, transcript),
    schema: reportSchema,
  });

  const levels = config.report.understandingRubric.length - 1;
  if (signals) data.understanding_score = Math.round((signals.level.score / levels) * 100);
  data.meta = {
    gate: signals ? 'gemini-decision-1' : 'unavailable',
    model: route.model,
    thinkingLevel: route.thinkingLevel,
    reason: route.reason,
    scoreConfidence: signals ? signals.level.confidence : null,
  };
  return { report: data };
}, 'report');
