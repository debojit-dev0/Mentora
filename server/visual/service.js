/**
 * VISUAL STUDY AID: SERVICE
 * =========================
 *
 * Asks the Gemini image model (`config.models.visual`) to draw a study diagram for the topic the learner
 * just taught. It is deliberately separate from the report so a slow or failed image never delays or breaks
 * the knowledge-gap report: the report page offers a "Create picture" button and calls this on demand.
 *
 * Flow: sanitise the inputs -> build the prompt (visual/prompt.js) -> `generateContent` with IMAGE output ->
 * return the first image part as base64. The full request and the response (minus the image bytes) are
 * logged by genai/logging.js as the project guidelines require.
 *
 * Use cases
 * ---------
 *  - POST /api/visual (visual/routes.js).
 */
import config from '../config.js';
import { ai } from '../genai/client.js';
import { logGenAI } from '../genai/logging.js';
import { traced } from '../logger.js';
import { buildVisualPrompt } from './prompt.js';

/**
 * Trims a value to a string of at most `max` characters.
 * @param {unknown} v Untrusted value.
 * @param {number} max Maximum length.
 * @returns {string} Clean string (empty when not a string).
 */
function clean(v, max) {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/**
 * Generates the study picture.
 * @param {{topic: unknown, language: unknown, points: unknown}} input Untrusted request body.
 * @returns {Promise<{mimeType: string, data: string, model: string}>} The image as base64 data.
 * @throws {Error} With `.status` 400 for bad input or 502 when the model returns no image.
 */
export const generateVisual = traced('generateVisual', async function generateVisual(input) {
  const topic = clean(input?.topic, config.limits.topicMaxChars);
  if (!topic) throw Object.assign(new Error('A topic is required.'), { status: 400 });
  const language = clean(input?.language, config.limits.languageMaxChars) || config.limits.defaultLanguage;
  const points = (Array.isArray(input?.points) ? input.points : [])
    .map((p) => clean(p, config.visual.pointMaxChars)).filter(Boolean).slice(0, config.visual.maxPoints);

  const prompt = buildVisualPrompt({ topic, language, points });
  const request = { model: config.models.visual, contents: prompt, config: { responseModalities: ['IMAGE'], imageConfig: config.visual.image } };
  logGenAI('generateContent.request', request);
  const res = await ai.models.generateContent(request);
  const part = res?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  logGenAI('generateContent.response', { model: request.model, hasImage: Boolean(part), mimeType: part?.inlineData?.mimeType, usage: res?.usageMetadata });
  if (!part) throw Object.assign(new Error('The image model did not return a picture. Please try again.'), { status: 502 });
  return { mimeType: part.inlineData.mimeType || 'image/png', data: part.inlineData.data, model: request.model };
}, 'visual');
