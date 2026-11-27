/**
 * SESSION WEBSOCKET
 * =================
 *
 * The browser's connection to the Teach-It-Back server (`/ws`). It hides the wire protocol
 * (documented in server/live/handler.js) behind a few methods and typed callbacks.
 *
 * Wire protocol summary
 * ---------------------
 *  Browser -> server : binary mic frames, {"type":"text"}, {"type":"audio_end"}, {"type":"end"}.
 *  Server -> browser : binary AI voice, and JSON events: ready, transcript, interrupted,
 *                      turn_complete, report, error.
 *
 * Use cases
 * ---------
 *  - hooks/useTeachSession.js opens one per teaching session and routes the events to React state.
 */
import { CONFIG } from '../config.js';
import { info, traced } from './logger.js';

/**
 * Opens the session socket.
 * @param {object} params Session parameters.
 * @param {string} params.name The learner's name (saved with the session for the admin panel).
 * @param {string} params.topic Topic being taught.
 * @param {string} params.persona Persona id (kid | peer | skeptic).
 * @param {string} params.language Language of the conversation.
 * @param {object} params.handlers Callbacks: onOpen(), onAudio(ArrayBuffer), onMessage(object), onClose().
 * @returns {{sendAudio: (pcm: ArrayBuffer) => void, sendText: (text: string) => void, sendAudioEnd: () => void, end: () => void, close: () => void, isOpen: () => boolean}} Socket controls.
 */
export const openSessionSocket = traced('openSessionSocket', function openSessionSocket({ name, topic, persona, language, handlers }) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const query = new URLSearchParams({ name, topic, persona, language });
  const ws = new WebSocket(`${proto}://${location.host}${CONFIG.ws.path}?${query}`);
  ws.binaryType = 'arraybuffer';

  ws.onopen = () => { info('socket', 'open'); handlers.onOpen(); };
  ws.onclose = () => { info('socket', 'close'); handlers.onClose(); };
  ws.onmessage = (ev) => {
    if (ev.data instanceof ArrayBuffer) return handlers.onAudio(ev.data);
    const msg = JSON.parse(ev.data);
    info('socket', `receive ${msg.type}`, msg);
    return handlers.onMessage(msg);
  };

  /**
   * Sends a JSON control message.
   * @param {object} payload Message body.
   * @returns {void}
   */
  function sendJson(payload) {
    if (ws.readyState === 1) ws.send(JSON.stringify(payload));
  }

  return {
    /** Streams one microphone frame (high-frequency, not logged individually). @param {ArrayBuffer} pcm Frame. @returns {void} */
    sendAudio: (pcm) => { if (ws.readyState === 1) ws.send(pcm); },
    /** Sends a typed explanation. @param {string} text Typed text. @returns {void} */
    sendText: traced('socket.sendText', (text) => sendJson({ type: 'text', text }), 'socket'),
    /** Tells the server the microphone paused (muted) so it can flush the speech turn. @returns {void} */
    sendAudioEnd: traced('socket.sendAudioEnd', () => sendJson({ type: 'audio_end' }), 'socket'),
    /** Asks the server to finish the session and build the report. @returns {void} */
    end: traced('socket.end', () => sendJson({ type: 'end' }), 'socket'),
    /** Closes the socket. @returns {void} */
    close: traced('socket.close', () => ws.close(), 'socket'),
    /** Whether the socket is open. @returns {boolean} */
    isOpen: () => ws.readyState === 1,
  };
}, 'socket');
