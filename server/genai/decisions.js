/**
 * DECISIONS API HELPER (Gemini Decision 1)
 * ========================================
 *
 * A thin, fully logged wrapper around `betaAi.decisions.create`.
 *
 * What the Decisions API is
 * -------------------------
 * Gemini Decision 1 evaluates 1 to 1,000 closed-set questions about one input in a single
 * forward pass (150-250 ms, zero output tokens). Three question types exist:
 *   - "noul"   : yes/no, returns a calibrated probability in [0.01, 0.99] plus confidence.
 *   - "choice" : pick one option (2-255), returns the winner, probabilities and confidence.
 *   - "score"  : ordered rubric (2-255 levels), returns a probability-weighted score,
 *                per-level probabilities, a legend and confidence.
 *
 * Why we use it
 * -------------
 * To gate and route the session BEFORE spending a large reasoning model: is the student on
 * topic, did they give enough substance, how well did they explain (calibrated score), and
 * does the analysis need deep reasoning.
 *
 * Use cases
 * ---------
 *  - report/gate.js builds the questions and interprets the answers.
 */
import { betaAi } from './client.js';
import { logGenAI } from './logging.js';
import { traced } from '../logger.js';

/**
 * Evaluates a batch of closed-set questions against one shared input.
 * @param {object} params Call parameters.
 * @param {string} params.model Decision model id, e.g. "gemini-decision-1".
 * @param {Array<{type: 'text', text: string}>} params.input Shared input content blocks.
 * @param {Record<string, object>} params.questions Questions keyed by caller-defined ids.
 * @returns {Promise<{answers: Record<string, object>, usage?: object}>} The decision answers and token usage.
 */
export const createDecision = traced('createDecision', async function createDecision({ model, input, questions }) {
  const request = { model, input, questions };
  logGenAI('decisions.create.request', request);
  const res = await betaAi.decisions.create(request);
  logGenAI('decisions.create.response', { answers: res.answers, usage: res.usage, prompt_feedback: res.prompt_feedback });
  return res;
}, 'genai');
