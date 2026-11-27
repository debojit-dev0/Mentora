/**
 * LIVE VOICE SESSION (Gemini 3.8 Live)
 * ====================================
 *
 * Owns ONE real-time voice conversation between a student and the AI "learner" over the
 * Gemini Live API (WebSocket, two-way native audio with barge-in/interruptions).
 *
 * What it does
 * ------------
 *  - Connects to the Live model with the tutor system prompt, the persona's voice and
 *    input/output transcription enabled (input transcription gets the language code and topic vocabulary) (so we get text for the transcript and report).
 *  - Forwards the student's microphone audio (16 kHz PCM) to Gemini, with patient voice-activity
 *    detection (config.speech) so students are not cut off while they think.
 *  - Forwards Gemini's audio (24 kHz PCM), transcription fragments, interruptions and
 *    turn-complete signals to the caller through handler callbacks.
 *  - Lets the caller send typed text turns (students without a microphone).
 *
 * API version: with an API key the Live API (gemini-3.8-live) only connects on `v1beta`
 * (verified: the stable endpoint returns 404), so this uses the beta client.
 *
 * Logging
 * -------
 * Every GenAI interaction is logged (connect request with full config, text sends, every
 * non-audio message received). Audio frames are aggregated into periodic summaries by
 * genai/logging.js because they arrive dozens of times per second.
 *
 * Use cases
 * ---------
 *  - live/handler.js creates one of these per browser WebSocket connection.
 */
import { EndSensitivity, Modality, StartSensitivity } from '@google/genai';
import config from '../config.js';
import { betaAi } from '../genai/client.js';
import { createAudioLogger, logGenAI } from '../genai/logging.js';
import { error, traced } from '../logger.js';
import { buildTutorPrompt } from './tutorPrompt.js';

/**
 * Builds the custom vocabulary that biases speech recognition toward the topic: the topic itself plus its
 * longer words (for example "photosynthesis", "chloroplast"). Limited to a few phrases.
 * @param {string} topic Topic the student will teach.
 * @returns {string[]} Vocabulary phrases.
 */
export function topicVocabulary(topic) {
  const words = String(topic).split(/[^\p{L}\p{N}'-]+/u).filter((w) => w.length >= 5);
  return [...new Set([String(topic).trim(), ...words])].filter(Boolean).slice(0, config.speech.maxVocabularyPhrases);
}

/**
 * Opens a Live API session and returns controls to talk to it.
 * @param {object} params Session parameters.
 * @param {string} params.topic Topic the student will teach.
 * @param {string} params.persona Persona id (kid | peer | skeptic).
 * @param {string} params.language Language of the conversation.
 * @param {object} params.handlers Callbacks: onReady(), onAudio(Buffer), onInputText(text), onOutputText(text), onInterrupted(), onTurnComplete(), onError(message).
 * @returns {{ready: Promise<boolean>, sendAudio: (buf: Buffer) => void, sendText: (text: string) => void, sendAudioEnd: () => void, close: () => void}} Session controls; `ready` resolves true when connected.
 */
export const createLiveSession = traced('createLiveSession', function createLiveSession({ topic, persona, language, handlers }) {
  const micLog = createAudioLogger('mic->gemini');
  const speakerLog = createAudioLogger('gemini->speaker');
  let session = null;

  const request = {
    model: config.models.live,
    config: {
      responseModalities: [Modality.AUDIO],
      systemInstruction: buildTutorPrompt(topic, persona, language),
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: config.voices[persona] || config.voices[config.defaultPersona] } },
        ...(config.languageCodes[language] ? { languageCode: config.languageCodes[language] } : {}),
      },
      realtimeInputConfig: {
        automaticActivityDetection: {
          startOfSpeechSensitivity: StartSensitivity[config.speech.startSensitivity],
          endOfSpeechSensitivity: EndSensitivity[config.speech.endSensitivity],
          prefixPaddingMs: config.speech.prefixPaddingMs,
          silenceDurationMs: config.speech.silenceDurationMs,
        },
      },
      // Tell the recognizer the language (otherwise it auto-detects and can mistake accented or noisy English for
      // Spanish, etc.) and bias it toward the topic's words.
      inputAudioTranscription: {
        ...(config.languageCodes[language] ? { languageCodes: [config.languageCodes[language]] } : {}),
        customVocabulary: topicVocabulary(topic),
      },
      outputAudioTranscription: {},
    },
  };
  logGenAI('live.connect.request', request);

  /**
   * Handles one message from Gemini: logs it (audio aggregated, rest in full) and dispatches
   * audio, transcription and control events to the caller. High-frequency, so not individually traced.
   * @param {object} msg Live server message.
   * @returns {void}
   */
  function onMessage(msg) {
    const sc = msg.serverContent;
    const audioParts = (sc?.modelTurn?.parts || []).filter((p) => p.inlineData?.data);
    const audioOnly = audioParts.length > 0 && !sc.inputTranscription && !sc.outputTranscription && !sc.interrupted && !sc.turnComplete;
    if (!audioOnly) logGenAI('live.receive', msg);
    if (!sc) return;
    if (sc.interrupted) handlers.onInterrupted();
    for (const part of audioParts) {
      const buf = Buffer.from(part.inlineData.data, 'base64');
      speakerLog.record(buf.length);
      handlers.onAudio(buf);
    }
    if (sc.inputTranscription?.text) handlers.onInputText(sc.inputTranscription.text);
    if (sc.outputTranscription?.text) handlers.onOutputText(sc.outputTranscription.text);
    if (sc.turnComplete) handlers.onTurnComplete();
  }

  /**
   * Reports a Live API error to the logs and to the caller.
   * @param {Error|{message?: string}} e The error event.
   * @returns {void}
   */
  function onError(e) {
    error('live', 'live session error', { message: e?.message || String(e) });
    handlers.onError(String(e?.message || e).slice(0, 300));
  }

  const ready = betaAi.live
    .connect({ ...request, callbacks: { onmessage: onMessage, onerror: onError, onclose: () => logGenAI('live.closed', {}) } })
    .then((s) => {
      session = s;
      handlers.onReady();
      logGenAI('live.send', { text: config.audio.kickoffText });
      s.sendRealtimeInput({ text: config.audio.kickoffText });
      return true;
    })
    .catch((e) => {
      onError(e);
      return false;
    });

  /**
   * Streams one chunk of microphone audio (16 kHz PCM16 mono) to Gemini. High-frequency, aggregated in logs.
   * @param {Buffer} buf Raw PCM bytes.
   * @returns {void}
   */
  function sendAudio(buf) {
    if (!session) return;
    micLog.record(buf.length);
    session.sendRealtimeInput({ audio: { data: buf.toString('base64'), mimeType: config.audio.inputMimeType } });
  }

  /**
   * Sends a typed text turn to Gemini.
   * @param {string} text What the student typed.
   * @returns {void}
   */
  const sendText = traced('liveSession.sendText', function sendText(text) {
    if (!session) return;
    logGenAI('live.send', { text });
    session.sendRealtimeInput({ text });
  }, 'live');

  /**
   * Tells Gemini the microphone stream has paused (student muted), so it can finish the current
   * speech turn immediately instead of waiting for more audio.
   * @returns {void}
   */
  const sendAudioEnd = traced('liveSession.sendAudioEnd', function sendAudioEnd() {
    if (!session) return;
    logGenAI('live.send', { audioStreamEnd: true });
    session.sendRealtimeInput({ audioStreamEnd: true });
  }, 'live');

  /**
   * Flushes pending audio logs and closes the Live session.
   * @returns {void}
   */
  const close = traced('liveSession.close', function close() {
    micLog.flush();
    speakerLog.flush();
    try {
      session?.close();
    } catch {
      /* already closed */
    }
    session = null;
  }, 'live');

  return { ready, sendAudio, sendText, sendAudioEnd, close };
}, 'live');
