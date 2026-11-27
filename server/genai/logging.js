/**
 * GENAI CALL LOGGING
 * ==================
 *
 * The guidelines require every call to Gemini to be logged with ALL its
 * parameters (model, prompt, config) and ALL its outputs, minus inline data.
 * This file contains the helpers that do exactly that, so that the feature code
 * (live session, report) stays clean.
 *
 * What gets logged
 * ----------------
 *  - generateContent request   : model, contents (the full prompt), config.
 *  - generateContent response  : the text returned (and usage metadata if present).
 *  - live.connect              : model, full config (system prompt, voice, transcription flags).
 *  - live.send                 : everything we send to the Live session (text turns, audio).
 *  - live.receive              : every message received (transcriptions, interrupts, turn
 *                                completion, ...). Audio payloads are stripped by sanitize().
 *
 * Audio frames
 * ------------
 * Microphone and speaker audio arrive ~25-125 times per second. Logging each frame would
 * drown the logs, so by default frames are aggregated and one summary line is written per
 * interval (frames + bytes). Set LOG_AUDIO_FRAMES=true to log every single frame instead.
 *
 * Use cases
 * ---------
 *  - Reproducing a bad tutor answer: copy the logged system prompt + config.
 *  - Checking costs: see exactly what prompt/transcript was sent for the report.
 */
import config from '../config.js';
import { info } from '../logger.js';

/**
 * Logs one GenAI event (request, response, send, receive...).
 * @param {string} event Event name, e.g. "generateContent.request".
 * @param {object} details Parameters / outputs to log (inline data is stripped automatically).
 * @returns {void}
 */
export function logGenAI(event, details) {
  info('genai', event, details);
}

/**
 * Creates an aggregator for high-frequency audio frames so they can be logged as
 * periodic summaries instead of one line per frame.
 * @param {string} direction Label for the summary, e.g. "mic->gemini" or "gemini->speaker".
 * @returns {{record: (bytes: number) => void, flush: () => void}} Recorder with `record` (call per frame) and `flush` (write pending summary).
 */
export function createAudioLogger(direction) {
  let frames = 0;
  let bytes = 0;
  let timer = null;

  /**
   * Writes the pending summary line (if any) and resets counters.
   * @returns {void}
   */
  function flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    if (frames > 0) logGenAI('audio.summary', { direction, frames, bytes, mimeType: 'audio/pcm', note: 'inline data stripped' });
    frames = 0;
    bytes = 0;
  }

  /**
   * Registers one audio frame. Logs it directly when LOG_AUDIO_FRAMES=true,
   * otherwise adds it to the running summary.
   * @param {number} frameBytes Size of the frame in bytes.
   * @returns {void}
   */
  function record(frameBytes) {
    if (config.logging.logAudioFrames) {
      logGenAI('audio.frame', { direction, bytes: frameBytes, note: 'inline data stripped' });
      return;
    }
    frames += 1;
    bytes += frameBytes;
    if (!timer) timer = setTimeout(flush, config.logging.audioSummaryIntervalMs);
  }

  return { record, flush };
}
