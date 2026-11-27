/**
 * REPORT SCHEMA (JSON Schema)
 * ===========================
 *
 * Defines the JSON structure Gemini 4 must return for the knowledge-gap report, passed to
 * the Interactions API as `response_format.schema`. Declaring structured output (instead of
 * asking for JSON in plain text) guarantees machine-readable output the React report screen
 * can render without parsing heuristics.
 *
 * Structure of a report
 * ---------------------
 *  - understanding_score : integer 0-100. Overridden by the calibrated Decision 1 score when
 *                          that call succeeds (see report/service.js).
 *  - headline            : one sentence summary.
 *  - strengths           : what the student explained well.
 *  - concepts[]          : concept map. Each concept has a `status`
 *                          (solid | shaky | missing | wrong), the `evidence` (quote or
 *                          paraphrase of the student's words) and a `fix`.
 *  - misconceptions      : factual errors to correct.
 *  - study_next          : what to study next.
 *  - practice_questions  : questions to self-test.
 *
 * Use cases
 * ---------
 *  - Adding a section to the report: add the field here, mention it in report/prompt.js and
 *    render it in client/src/components/report.
 */
import config from '../config.js';

/** JSON Schema for an array of strings. */
const stringArray = { type: 'array', items: { type: 'string' } };

/** JSON Schema the report must conform to. */
export const reportSchema = {
  type: 'object',
  properties: {
    understanding_score: { type: 'integer', minimum: 0, maximum: 100 },
    headline: { type: 'string' },
    strengths: stringArray,
    concepts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          status: { type: 'string', enum: config.report.statuses },
          evidence: { type: 'string' },
          fix: { type: 'string' },
        },
        required: ['name', 'status', 'evidence', 'fix'],
      },
    },
    misconceptions: stringArray,
    study_next: stringArray,
    practice_questions: stringArray,
  },
  required: ['understanding_score', 'headline', 'strengths', 'concepts', 'misconceptions', 'study_next', 'practice_questions'],
};
