/**
 * INTERACTIONS API HELPER (Gemini 4 Neon / Carbon / Hydrogen)
 * ===========================================================
 *
 * A thin, fully logged wrapper around `ai.interactions.create`, the stateful model call
 * recommended by the Gemini 4 hackathon guide.
 *
 * What it does
 * ------------
 *  - Sends a prompt to a Gemini 4 model with an explicit thinking level
 *    ("low" | "medium" | "high" | "xhigh").
 *  - Requests STRUCTURED output through `response_format` (a JSON Schema) instead of asking
 *    the model in plain text to "return JSON" (the guide prohibits that pattern).
 *  - Never sends temperature, top-p, top-k or thinking budgets (prohibited on Gemini 4).
 *  - Logs the full request (model, input, generation config, response format) and the full
 *    response (output text, usage), as required by the project guidelines.
 *
 * Use cases
 * ---------
 *  - Producing the knowledge-gap report as validated JSON (report/service.js).
 *  - Any future feature needing a schema-constrained answer from Neon, Carbon or Hydrogen.
 */
import { ai } from './client.js';
import { logGenAI } from './logging.js';
import { traced } from '../logger.js';

/**
 * Calls a Gemini 4 model through the Interactions API and returns parsed JSON.
 * @param {object} params Call parameters.
 * @param {string} params.model Model id, e.g. "gemini-4-neon".
 * @param {string} params.input The full prompt text.
 * @param {string} params.thinkingLevel One of "low" | "medium" | "high" | "xhigh".
 * @param {object} params.schema JSON Schema the output must conform to.
 * @returns {Promise<{data: object, usage: object, id: string}>} Parsed JSON output, token usage and interaction id.
 */
export const generateStructured = traced('generateStructured', async function generateStructured({ model, input, thinkingLevel, schema }) {
  const request = {
    model,
    input,
    generation_config: { thinking_level: thinkingLevel },
    response_format: { type: 'text', mime_type: 'application/json', schema },
  };
  logGenAI('interactions.create.request', request);
  const res = await ai.interactions.create(request);
  logGenAI('interactions.create.response', { id: res.id, status: res.status, model: res.model, output_text: res.output_text, usage: res.usage });
  return { data: JSON.parse(res.output_text), usage: res.usage, id: res.id };
}, 'genai');
