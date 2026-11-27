/**
 * DECISION 1 GATE AND ROUTER
 * ==========================
 *
 * Before spending a large reasoning model on the report, we ask Gemini Decision 1 (Decisions
 * API, ~200 ms, zero output tokens) four closed-set questions about the session. This is the
 * "gate in milliseconds, reason with Gemini 4" pattern from the hackathon builder guide.
 *
 * The four questions
 * ------------------
 *  1. on_topic   (yes/no)  Is the student actually explaining the stated topic?
 *  2. substance  (yes/no)  Is there enough real explanation to be assessed fairly?
 *  3. level      (score)   Ordered rubric 0-4 of understanding (see config.report.understandingRubric).
 *                          Its calibrated score becomes the headline "understanding" number.
 *  4. depth      (choice)  quick | deep | other: does the analysis need deep reasoning?
 *
 * Decisions taken from the answers
 * --------------------------------
 *  - off-topic or too thin  -> stop, tell the student, spend no reasoning tokens.
 *  - depth === "deep"                         -> Gemini 4 Carbon (deepest reasoning, slowest: ~40 s).
 *  - routing confidence < config.report.escalateConfidenceBelow (guide example 0.75) -> Gemini 4 Neon
 *    at "high" thinking (~20 s).
 *  - otherwise                                 -> Gemini 4 Hydrogen at "medium" thinking (~13 s).
 * Latency matters: judges see the demo live, so Carbon is reserved for genuinely hard analyses.
 *
 * Graceful degradation
 * --------------------
 * If the Decisions call fails (e.g. not enabled for the key) we log the error and continue
 * with the fast model and the model-written score; nothing is mocked.
 *
 * Use cases
 * ---------
 *  - report/service.js calls `assessSession` first, then `chooseReportModel`.
 */
import config from '../config.js';
import { createDecision } from '../genai/decisions.js';
import { error, traced } from '../logger.js';
import { formatTranscript } from './prompt.js';

/**
 * Builds the Decision 1 questions for a session.
 * @param {string} topic Topic that was taught.
 * @returns {Record<string, object>} Questions keyed by id (on_topic, substance, level, depth).
 */
export const buildQuestions = traced('buildQuestions', function buildQuestions(topic) {
  return {
    on_topic: {
      type: 'noul',
      instructions: `Is the STUDENT genuinely trying to explain this topic: "${topic}"? Ignore the AI learner's lines.`,
    },
    substance: {
      type: 'noul',
      instructions: 'Did the STUDENT say enough real content (more than greetings or one-word answers) to assess their understanding fairly?',
    },
    level: {
      type: 'score',
      instructions: `Rate how complete and accurate the STUDENT's explanation of "${topic}" is. Judge only the student's words.`,
      criteria: config.report.understandingRubric,
    },
    depth: {
      type: 'choice',
      instructions: 'How much reasoning does a fair written assessment of this explanation need?',
      criteria: {
        quick: 'Short or simple explanation; the issues are easy to spot.',
        deep: 'Long, technical, subtle or internally contradictory explanation that needs careful analysis.',
        other: 'Not an explanation of the topic at all.',
      },
    },
  };
}, 'report');

/**
 * Runs the Decision 1 gate on the session transcript.
 * @param {string} topic Topic that was taught.
 * @param {{role: 'user'|'model', text: string}[]} transcript Session transcript.
 * @returns {Promise<{verdict: 'pass'|'off_topic'|'too_thin'|'unavailable', signals: object|null}>} Gate verdict plus the extracted calibrated signals.
 */
export const assessSession = traced('assessSession', async function assessSession(topic, transcript) {
  try {
    const res = await createDecision({
      model: config.models.decisions,
      input: [{ type: 'text', text: `TOPIC: ${topic}\n\nTRANSCRIPT:\n${formatTranscript(transcript)}` }],
      questions: buildQuestions(topic),
    });
    const a = res.answers;
    const signals = {
      onTopic: a.on_topic.noul,
      substance: a.substance.noul,
      level: { score: a.level.score, confidence: a.level.confidence },
      depth: { choice: a.depth.choice, confidence: a.depth.confidence },
    };
    if (signals.onTopic < config.report.minOnTopic) return { verdict: 'off_topic', signals };
    if (signals.substance < config.report.minSubstance) return { verdict: 'too_thin', signals };
    return { verdict: 'pass', signals };
  } catch (e) {
    error('report', 'Decision 1 gate unavailable, continuing without it', { message: e?.message });
    return { verdict: 'unavailable', signals: null };
  }
}, 'report');

/**
 * Chooses which Gemini 4 model (Hydrogen, Neon or Carbon) and thinking level write the report, based on the Decision 1 signals.
 * @param {object|null} signals Signals from `assessSession` (null if the gate was unavailable).
 * @returns {{model: string, thinkingLevel: string, reason: string}} The model, its thinking level and a human readable reason.
 */
export const chooseReportModel = traced('chooseReportModel', function chooseReportModel(signals) {
  const quick = { model: config.models.reportQuick, thinkingLevel: config.thinking.reportQuick };
  const careful = { model: config.models.reportFast, thinkingLevel: config.thinking.reportFast };
  const deep = { model: config.models.reportDeep, thinkingLevel: config.thinking.reportDeep };
  if (!signals) return { ...careful, reason: 'Decision 1 unavailable: default to Neon' };
  if (signals.depth.choice === 'deep') return { ...deep, reason: 'Decision 1 asked for deep analysis' };
  if (signals.depth.confidence < config.report.escalateConfidenceBelow) {
    return { ...careful, reason: `Decision 1 routing confidence ${signals.depth.confidence.toFixed(2)} is below ${config.report.escalateConfidenceBelow}: escalated to Neon` };
  }
  return { ...quick, reason: 'Decision 1 is confident the analysis is straightforward: fastest path' };
}, 'report');
