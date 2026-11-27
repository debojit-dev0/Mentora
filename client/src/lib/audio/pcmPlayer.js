/**
 * PCM AUDIO PLAYER
 * ================
 *
 * Plays the AI student's voice. Gemini Live streams raw 24 kHz 16-bit mono PCM in many small
 * chunks; this player schedules each chunk right after the previous one on the Web Audio clock
 * so playback is gapless.
 *
 * Features
 * --------
 *  - `play(buffer)`  queue a chunk; fires `onStart` when speech begins and `onIdle` when the
 *                    last queued chunk has finished (so the UI can switch from "student is
 *                    speaking" back to "your turn").
 *  - `stop()`        cancel everything immediately (used when the student interrupts: barge-in).
 *  - `close()`       release the audio context at the end of a session.
 *
 * Use cases
 * ---------
 *  - Natural conversation where the student can talk over the AI at any time.
 */
import { CONFIG } from '../../config.js';
import { info, traced } from '../logger.js';

/**
 * Creates a player bound to its own AudioContext.
 * @param {{onStart?: () => void, onIdle?: () => void}} [events] Optional callbacks for speech start and queue drained.
 * @returns {{play: (buffer: ArrayBuffer) => void, stop: () => void, close: () => void}} Player controls.
 */
export const createPcmPlayer = traced('createPcmPlayer', function createPcmPlayer({ onStart, onIdle } = {}) {
  const ctx = new AudioContext({ sampleRate: CONFIG.audio.playbackSampleRate });
  if (ctx.state === 'suspended') ctx.resume(); // created from a click, so this is allowed
  let nextTime = 0;
  let sources = [];

  return {
    /**
     * Queues one PCM16 chunk for gapless playback. High-frequency, not individually traced.
     * @param {ArrayBuffer} buffer Raw PCM16 mono bytes at 24 kHz.
     * @returns {void}
     */
    play(buffer) {
      const i16 = new Int16Array(buffer);
      const f32 = new Float32Array(i16.length);
      for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 32768;
      const audio = ctx.createBuffer(1, f32.length, CONFIG.audio.playbackSampleRate);
      audio.copyToChannel(f32, 0);
      const src = ctx.createBufferSource();
      src.buffer = audio;
      src.connect(ctx.destination);
      if (sources.length === 0) onStart?.();
      nextTime = Math.max(nextTime, ctx.currentTime + 0.03);
      src.start(nextTime);
      nextTime += audio.duration;
      sources.push(src);
      src.onended = () => {
        sources = sources.filter((s) => s !== src);
        if (sources.length === 0) onIdle?.();
      };
    },
    /**
     * Stops all queued audio immediately (barge-in).
     * @returns {void}
     */
    stop() {
      info('player', 'stop (interrupted)');
      const pending = sources;
      sources = [];
      pending.forEach((s) => { s.onended = null; try { s.stop(); } catch { /* not started */ } });
      nextTime = 0;
    },
    /**
     * Stops playback and releases the audio context.
     * @returns {void}
     */
    close() {
      info('player', 'close');
      sources.forEach((s) => { s.onended = null; try { s.stop(); } catch { /* not started */ } });
      sources = [];
      try { ctx.close(); } catch { /* already closed */ }
    },
  };
}, 'player');
