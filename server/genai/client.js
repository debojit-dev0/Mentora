/**
 * GEMINI CLIENT FACTORY
 * =====================
 *
 * Creates the two shared `GoogleGenAI` clients used by every feature of the server.
 *
 *   - `ai`      -> stable API client. Used for the Interactions API (Gemini 4 Neon / Carbon
 *                  report generation).
 *   - `betaAi`  -> `v1beta` client. Used for the Decisions API (Gemini Decision 1) per the
 *                  hackathon guide, and for the Live API: verified that gemini-3.8-live only
 *                  connects on v1beta with an API key (the stable endpoint returns 404).
 *
 * Authentication modes (selected in config.js):
 *   - API key (AI Studio)  -> simplest, used for local development and the hackathon.
 *   - Vertex AI            -> alternative on Google Cloud: the Cloud Run service account
 *                             authenticates, so no secret is stored. (Decisions API
 *                             availability on Vertex is not verified; the report pipeline
 *                             degrades gracefully if the Decisions call fails.)
 *
 * Use cases
 * ---------
 *  - Local dev:   GEMINI_API_KEY in `.env`, run `npm start`.
 *  - Cloud Run:   GEMINI_API_KEY from Secret Manager, or the Vertex env vars.
 */
import { GoogleGenAI } from '@google/genai';
import config from '../config.js';
import { info, traced } from '../logger.js';

/**
 * Builds a configured Gemini client according to the auth section of config.js.
 * The API key itself is never logged.
 * @param {string} [apiVersion] Optional API version override, e.g. "v1beta".
 * @returns {GoogleGenAI} A ready to use Gemini client.
 */
export const createGenAIClient = traced('createGenAIClient', function createGenAIClient(apiVersion) {
  const { useVertex, apiKey, project, location } = config.auth;
  info('genai', 'creating client', { mode: useVertex ? 'vertex' : 'api-key', project, location, apiVersion, hasApiKey: Boolean(apiKey) });
  const options = useVertex ? { vertexai: true, project, location } : { apiKey };
  if (apiVersion) options.httpOptions = { apiVersion };
  return new GoogleGenAI(options);
}, 'genai');

/** Stable client (Interactions API). */
export const ai = createGenAIClient(config.apiVersions.stable);

/** Beta client (Decisions API + Live API). */
export const betaAi = createGenAIClient(config.apiVersions.beta);
