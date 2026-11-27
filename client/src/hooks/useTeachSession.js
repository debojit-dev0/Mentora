/**
 * TEACHING SESSION HOOK
 * =====================
 *
 * The single place where a whole teaching session is orchestrated for the UI. Components only
 * read the state it returns and call its actions; all audio, socket and timing work happens here.
 *
 * Phases
 * ------
 *   setup    -> the student picks topic / persona / language.
 *   session  -> live voice conversation (mic -> server -> Gemini Live -> speaker) plus captions.
 *   report   -> the knowledge-gap report (or a friendly "try again" message).
 *
 * What the hook coordinates
 * -------------------------
 *  - Microphone permission and capture (lib/audio/micCapture.js); falls back to typing.
 *  - The WebSocket to the server (lib/socket.js) and its events.
 *  - Gapless AI voice playback and barge-in (lib/audio/pcmPlayer.js).
 *  - Captions: transcription fragments are merged per speaker into chat messages.
 *  - The "mood" of the illustrated student: idle / listening / speaking / thinking.
 *  - Mic level -> a CSS variable on `meterRef` (no React re-render per audio frame).
 *  - Session timer, mute, finishing and error state.
 *
 * Use cases
 * ---------
 *  - App.jsx calls this once and passes slices of the result to the three screens.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createNoiseGate } from '../lib/audio/noiseGate.js';
import { listMicrophones, requestMicrophone, startCapture } from '../lib/audio/micCapture.js';
import { createPcmPlayer } from '../lib/audio/pcmPlayer.js';
import { CONFIG } from '../config.js';
import { info, traced } from '../lib/logger.js';
import { openSessionSocket } from '../lib/socket.js';

let nextMessageId = 1;

/**
 * Appends transcript text to the message list, merging with the previous message when the same
 * speaker is still talking (and that message was not a typed, final one).
 * @param {{id: number, role: string, text: string, final: boolean}[]} messages Current messages.
 * @param {'user'|'model'} role Who spoke.
 * @param {string} text Text fragment.
 * @param {boolean} final True for a complete typed message that must not be merged into.
 * @returns {{id: number, role: string, text: string, final: boolean}[]} New messages array.
 */
export const mergeTranscript = traced('mergeTranscript', function mergeTranscript(messages, role, text, final) {
  const last = messages[messages.length - 1];
  if (last && last.role === role && !final && !last.final) {
    return [...messages.slice(0, -1), { ...last, text: last.text + text }];
  }
  return [...messages, { id: nextMessageId++, role, text, final: Boolean(final) }];
}, 'session');

/**
 * React hook that owns the whole teaching session.
 * @returns {object} Session state and actions: micHint (shown when no sound is heard), phase, messages, status, mood, error, report, muted, micOK, starting, finishing, elapsed, meterRef, start, sendText, toggleMute, finish, reset.
 */
export function useTeachSession() {
  const [phase, setPhase] = useState('setup');
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState({ text: '', mode: 'idle' });
  const [error, setError] = useState('');
  const [reportData, setReportData] = useState(null);
  const [muted, setMuted] = useState(false);
  const [micOK, setMicOK] = useState(false);
  const [starting, setStarting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState('English');
  const [persona, setPersona] = useState('peer');
  const [micHint, setMicHint] = useState('');
  const [disconnected, setDisconnected] = useState(false);
  const [micDevices, setMicDevices] = useState([]);
  const [micLabel, setMicLabel] = useState('');
  const [micId, setMicId] = useState('');
  const [echoGuard, setEchoGuard] = useState(() => localStorage.getItem(CONFIG.storage.echoGuardKey) === '1');

  const meterRef = useRef(null);
  const live = useRef({
    socket: null, capture: null, player: null, timer: null, ended: false, muted: false, lastLoud: 0,
    ready: false, aiSpeaking: false, deafUntil: 0, echoGuard, lastFrames: -1, stalled: 0, micFailed: false, stream: null,
  }).current;

  /**
   * Releases microphone, speaker and timer.
   * @returns {void}
   */
  const cleanup = useCallback(() => {
    live.capture?.stop();
    live.capture = null;
    live.player?.close();
    live.player = null;
    clearInterval(live.timer);
  }, [live]);

  useEffect(() => cleanup, [cleanup]);

  /**
   * Starts streaming the microphone to the server. Without headphones the speaker's sound leaks into the
   * mic and Gemini would hear the student interrupting itself, so no audio is sent while the AI speaks (and
   * for a short tail after). Failures are shown to the student instead of failing silently.
   * @param {MediaStream} stream The microphone stream.
   * @returns {Promise<void>}
   */
  const beginCapture = useCallback(async (stream) => {
    try {
      const gate = createNoiseGate(() => live.aiSpeaking || Date.now() < live.deafUntil);
      live.capture = await startCapture(stream, {
        onFrame: (pcm, rms) => {
          if (live.echoGuard && (live.aiSpeaking || Date.now() < live.deafUntil)) return;
          gate.process(pcm, rms).forEach((f) => live.socket?.sendAudio(f));
        },
        onLevel: (level) => {
          if (level > CONFIG.audio.loudLevel) live.lastLoud = Date.now();
          meterRef.current?.style.setProperty('--amp', level.toFixed(3));
        },
      });
    } catch (e) {
      info('mic', 'capture failed', { message: e?.message });
      live.micFailed = true;
      setMicOK(false);
      setMicHint(CONFIG.audio.micErrorHint);
      stream.getTracks().forEach((t) => t.stop());
    }
  }, [live]);

  /**
   * Switches to another microphone during a session.
   * @param {string} id Device id chosen by the learner.
   * @returns {Promise<void>}
   */
  const changeMic = useCallback(traced('session.changeMic', async function changeMic(id) {
    localStorage.setItem(CONFIG.storage.micKey, id);
    live.capture?.stop();
    live.capture = null;
    const mic = await requestMicrophone(id);
    if (!mic) {
      live.micFailed = true;
      setMicOK(false);
      setMicHint(CONFIG.audio.micErrorHint);
      return;
    }
    live.micFailed = false;
    live.stream = mic.stream;
    live.muted = false;
    live.lastFrames = -1;
    live.stalled = 0;
    live.lastLoud = Date.now();
    setMuted(false);
    setMicOK(true);
    setMicHint('');
    setMicLabel(mic.label);
    setMicId(mic.deviceId);
    await beginCapture(mic.stream);
  }, 'session'), [beginCapture, live]);

  /**
   * Starts a session: asks for the microphone, opens the socket and wires all events.
   * @param {{name: string, topic: string, persona: string, language: string}} params The learner's name and what they chose.
   * @returns {Promise<void>}
   */
  const start = useCallback(traced('session.start', async function start({ name, topic: t, persona: p, language }) {
    setStarting(true);
    setError('');
    setDisconnected(false);
    live.ended = false;
    live.ready = false;
    setTopic(t);
    setLanguage(language);
    setPersona(p);
    // Wait for the browser's permission prompt, but never forever: after a timeout continue with typing.
    const pending = requestMicrophone(localStorage.getItem(CONFIG.storage.micKey) || '');
    const mic = await Promise.race([pending, new Promise((resolve) => setTimeout(() => resolve(null), CONFIG.audio.permissionTimeoutMs))]);
    pending.then((late) => { if (late && late !== mic) late.stream.getTracks().forEach((t) => t.stop()); }); // answered too late: release it
    const stream = mic?.stream || null;
    live.stream = stream;
    setMicOK(Boolean(stream));
    setMicLabel(mic?.label || '');
    setMicId(mic?.deviceId || '');
    if (stream) listMicrophones().then(setMicDevices);
    setMessages([]);
    setReportData(null);
    setMuted(false);
    setFinishing(false);
    setElapsed(0);
    setStatus({ text: 'Connecting…', mode: 'thinking' });
    setPhase('session');
    setStarting(false);

    const t0 = Date.now();
    live.lastLoud = t0;
    live.muted = false;
    live.aiSpeaking = false;
    live.deafUntil = 0;
    live.lastFrames = -1;
    live.stalled = 0;
    live.micFailed = false;
    setMicHint('');
    live.timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - t0) / 1000));
      if (live.micFailed) return;
      // Frames must keep arriving; if they stop, the microphone is stuck (permission, other app, driver).
      const st = live.capture?.stats();
      if (st) {
        if (st.frames === live.lastFrames) live.stalled += 1;
        else { live.stalled = 0; live.lastFrames = st.frames; }
      }
      const stuck = live.stalled >= CONFIG.audio.stallSeconds;
      // Frames flow but there is no sound for a while: tell the student instead of failing silently.
      const quiet = Boolean(live.capture) && !live.muted && Date.now() - live.lastLoud > CONFIG.audio.silenceHintMs;
      setMicHint(stuck ? CONFIG.audio.stallHint : quiet ? CONFIG.audio.silenceHint : '');
    }, 1000);

    live.player = createPcmPlayer({
      onStart: () => {
        live.aiSpeaking = true;
        setStatus({ text: live.echoGuard ? CONFIG.audio.echoNote : 'Speaking: talk to interrupt', mode: 'speaking' });
      },
      onIdle: () => {
        live.aiSpeaking = false;
        live.deafUntil = Date.now() + CONFIG.audio.echoTailMs; // ignore the speaker's tail so it is not heard as the student
        if (!live.ended) setStatus({ text: 'Your turn: keep explaining', mode: 'listening' });
      },
    });

    live.socket = openSessionSocket({
      name,
      topic: t,
      persona: p,
      language,
      handlers: {
        onOpen: async () => {
          if (live.stream) await beginCapture(live.stream);
        },
        onAudio: (buf) => live.player?.play(buf),
        onClose: () => {
          clearInterval(live.timer);
          if (live.ended) return;
          // The connection failed or dropped. Say so clearly instead of leaving the learner with endless loading dots.
          setStatus({ text: 'Disconnected', mode: 'idle' });
          setDisconnected(true);
          setError(live.ready
            ? 'The connection was lost. What you taught so far was saved. Go back to the start to begin again.'
            : 'Could not connect to the student. Check your internet connection and try again.');
        },
        onMessage: (m) => {
          if (m.type === 'ready') live.ready = true;
          if (m.type === 'ready') setStatus({ text: stream ? 'Listening: say hi!' : 'No microphone: type below', mode: 'listening' });
          else if (m.type === 'transcript') setMessages((cur) => mergeTranscript(cur, m.role, m.text, m.final));
          else if (m.type === 'interrupted') { live.player?.stop(); setStatus({ text: 'Listening', mode: 'listening' }); }
          else if (m.type === 'error') setError(m.message);
          else if (m.type === 'report') {
            setReportData({ report: m.report, message: m.message, saved: Boolean(m.saved) });
            setPhase('report');
            setFinishing(false);
            cleanup();
          }
        },
      },
    });
  }, 'session'), [beginCapture, cleanup, live]);

  /**
   * Sends a typed explanation to the AI student.
   * @param {string} text What the student typed.
   * @returns {void}
   */
  const sendText = useCallback(traced('session.sendText', (text) => {
    if (text.trim()) live.socket?.sendText(text.trim());
  }, 'session'), [live]);

  /**
   * Turns the echo guard on or off. Off (default): the mic always streams, so nothing the learner says is lost
   * and they can interrupt the student (the browser's echo cancellation handles the speakers). On: the mic
   * pauses while the student speaks, which stops speaker echo but drops anything said over the student.
   * @returns {void}
   */
  const toggleEchoGuard = useCallback(traced('session.toggleEchoGuard', () => {
    setEchoGuard((g) => {
      live.echoGuard = !g;
      localStorage.setItem(CONFIG.storage.echoGuardKey, !g ? '1' : '0');
      return !g;
    });
  }, 'session'), [live]);

  /**
   * Mutes / unmutes the microphone.
   * @returns {void}
   */
  const toggleMute = useCallback(traced('session.toggleMute', () => {
    setMuted((m) => {
      live.capture?.setMuted(!m);
      live.muted = !m;
      if (!m) live.socket?.sendAudioEnd(); // muting: flush the current speech turn right away
      else live.lastLoud = Date.now();
      return !m;
    });
  }, 'session'), [live]);

  /**
   * Ends the conversation and asks the server for the report.
   * @returns {void}
   */
  const finish = useCallback(traced('session.finish', () => {
    if (!live.socket?.isOpen()) return;
    live.ended = true;
    setFinishing(true);
    setStatus({ text: 'Analysing what you explained…', mode: 'thinking' });
    live.capture?.stop();
    live.capture = null;
    live.player?.stop();
    clearInterval(live.timer);
    live.socket.end();
  }, 'session'), [live]);

  /**
   * Returns to the setup screen for another topic.
   * @returns {void}
   */
  const reset = useCallback(traced('session.reset', () => {
    live.ended = true;
    live.socket?.close();
    cleanup();
    setReportData(null);
    setMessages([]);
    setError('');
    setDisconnected(false);
    setPhase('setup');
  }, 'session'), [cleanup, live]);

  return {
    phase, messages, status, mood: status.mode, error, reportData, muted, micOK,
    starting, finishing, elapsed, topic, language, persona, meterRef, micHint, disconnected, echoGuard, toggleEchoGuard, micDevices, micLabel, micId, changeMic,
    start, sendText, toggleMute, finish, reset,
  };
}
