/**
 * VISUAL STUDY AID: API CLIENT
 * ============================
 *
 * Browser side of POST /api/visual (server/visual/routes.js). Sends the topic, the learner's language and
 * the weak concepts from the report, and returns a data URL the page can show in an <img>.
 *
 * Use cases
 * ---------
 *  - Called by components/report/VisualAid.jsx when the learner presses "Create picture".
 */
import { CONFIG } from '../config.js';
import { traced } from './logger.js';

/**
 * Requests a study picture.
 * @param {{topic: string, language: string, points: string[]}} body What to draw.
 * @returns {Promise<string>} A `data:` URL of the image.
 * @throws {Error} With a friendly message when the request fails.
 */
export const requestVisual = traced('requestVisual', async function requestVisual(body) {
  let res;
  try {
    res = await fetch('/api/visual', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error(CONFIG.visual.errorText);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || CONFIG.visual.errorText);
  return `data:${json.mimeType};base64,${json.data}`;
}, 'visual');
