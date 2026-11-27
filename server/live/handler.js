/**
 * BROWSER WEBSOCKET HANDLER
 * =========================
 *
 * Handles one browser connection on `/ws`. It is the glue between the React client and the
 * Gemini Live session, and defines the (small) protocol spoken with the browser.
 *
 * Browser -> server
 * -----------------
 *   - binary frame            : microphone audio, 16 kHz PCM16 mono.
 *   - {"type":"text","text"}  : a typed explanation (no microphone needed).
 *   - {"type":"audio_end"}     : the microphone was muted; flush the current speech turn.
 *   - {"type":"end"}          : the student pressed "Finish & get report".
 *
 * Server -> browser
 * -----------------
 *   - binary frame                                  : AI voice, 24 kHz PCM16 mono.
 *   - {"type":"ready"}                              : Live session connected.
 *   - {"type":"transcript","role","text","final"?}  : live captions for both speakers.
 *   - {"type":"interrupted"}                        : the student barged in; stop playback.
 *   - {"type":"turn_complete"}                      : the AI finished its turn.
 *   - {"type":"report","report"|null,"message"?,"saved"} : final knowledge-gap report and whether it was saved.
 *   - {"type":"error","message"}                    : something failed.
 *
 * Query parameters: name (learner's name), topic, persona, language.
 *
 * Saving: when a session ends, a record (name, topic, transcript, report) is saved to the session store
 * (Firestore in production) so faculty can read it in the admin panel; if the learner closes the tab early
 * the partial session is saved as "incomplete".
 *
 * Use cases
 * ---------
 *  - Each student session = one connection = one Live session + one transcript.
 */
import config from '../config.js';
import { error, info, traced } from '../logger.js';
import { buildReport } from '../report/service.js';
import { buildRecord } from '../session/record.js';
import { addLine, countUserWords, createTranscript } from '../session/transcript.js';
import { sessionStore } from '../storage/index.js';
import { createLiveSession } from './session.js';

/**
 * Reads and sanitises the session parameters from the WebSocket URL query string.
 * @param {string} url Request URL, e.g. "/ws?topic=...&persona=kid&language=English".
 * @returns {{name: string, topic: string, persona: string, language: string}} Clean session parameters.
 */
export const parseSessionParams = traced('parseSessionParams', function parseSessionParams(url) {
  const q = new URL(url, 'http://localhost').searchParams;
  const { limits } = config;
  const persona = config.personas[q.get('persona')] ? q.get('persona') : config.defaultPersona;
  // eslint-disable-next-line no-control-regex
  const name = (q.get('name') || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, limits.nameMaxChars) || limits.defaultName;
  return {
    name,
    topic: (q.get('topic') || limits.defaultTopic).trim().slice(0, limits.topicMaxChars),
    persona,
    language: (q.get('language') || limits.defaultLanguage).trim().slice(0, limits.languageMaxChars),
  };
}, 'ws');

/**
 * Handles a new browser WebSocket connection for the whole lifetime of one session.
 * @param {import('ws').WebSocket} ws The browser socket.
 * @param {import('http').IncomingMessage} req The HTTP upgrade request (carries the query string).
 * @returns {void}
 */
export const handleConnection = traced('handleConnection', function handleConnection(ws, req) {
  const { name, topic, persona, language } = parseSessionParams(req.url);
  const transcript = createTranscript();
  const startedAtMs = Date.now();
  let saved = false;

  /**
   * Sends a JSON message to the browser if the socket is still open.
   * @param {object} payload Message to send.
   * @returns {void}
   */
  function send(payload) {
    if (ws.readyState === 1) ws.send(JSON.stringify(payload));
  }

  const live = createLiveSession({
    topic,
    persona,
    language,
    handlers: {
      onReady: () => send({ type: 'ready' }),
      onAudio: (buf) => ws.readyState === 1 && ws.send(buf),
      onInputText: (text) => { addLine(transcript, 'user', text); send({ type: 'transcript', role: 'user', text }); },
      onOutputText: (text) => { addLine(transcript, 'model', text); send({ type: 'transcript', role: 'model', text }); },
      onInterrupted: () => send({ type: 'interrupted' }),
      onTurnComplete: () => send({ type: 'turn_complete' }),
      onError: (message) => send({ type: 'error', message }),
    },
  });

  /**
   * Saves the session to the cloud store (once). A storage failure is logged but never breaks the
   * student's experience. Sessions where the learner said almost nothing are not saved.
   * @param {'completed'|'no_report'|'incomplete'} status How the session ended.
   * @param {{report: object|null, message?: string}} [result] Report result, when there is one.
   * @returns {Promise<string|null>} The saved record id, or null if nothing was saved.
   */
  async function persist(status, result = {}) {
    if (saved || !config.storage.enabled || countUserWords(transcript) < config.report.minStudentWords) return null;
    saved = true;
    try {
      return await sessionStore.save(buildRecord({ learnerName: name, topic, persona, language, startedAtMs, transcript, report: result.report, status, message: result.message }));
    } catch (e) {
      error('ws', 'saving session failed', { message: e?.message });
      return null;
    }
  }

  /**
   * Ends the session: closes Gemini Live, builds the report, saves it and sends it to the browser.
   * @returns {Promise<void>}
   */
  const finish = traced('finishSession', async function finishSession() {
    live.close();
    try {
      const result = await buildReport(topic, language, transcript);
      const savedId = await persist(result.report ? 'completed' : 'no_report', result);
      send({ type: 'report', ...result, saved: Boolean(savedId) });
    } catch (e) {
      error('ws', 'report failed', { message: e?.message });
      send({ type: 'error', message: `Report failed: ${String(e?.message || e).slice(0, 200)}` });
    }
    ws.close();
  }, 'ws');

  ws.on('message', async (data, isBinary) => {
    if (!(await live.ready)) return;
    if (isBinary) return live.sendAudio(data);
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (msg.type === 'text' && msg.text) {
      addLine(transcript, 'user', msg.text);
      send({ type: 'transcript', role: 'user', text: msg.text, final: true });
      live.sendText(msg.text);
    } else if (msg.type === 'audio_end') {
      live.sendAudioEnd();
    } else if (msg.type === 'end') {
      await finish();
    }
  });

  ws.on('close', () => {
    info('ws', 'browser disconnected');
    live.close();
    persist('incomplete'); // the learner left before finishing: keep what they taught
  });
}, 'ws');
