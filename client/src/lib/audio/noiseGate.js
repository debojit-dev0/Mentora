/**
 * NOISE GATE
 * ==========
 *
 * Decides, frame by frame, whether microphone audio is the learner's voice or just room noise / the
 * student's own voice leaking from the speakers. Frames that are not voice are replaced by SILENCE of the
 * same length (not dropped), so Gemini's voice-activity detection still sees a continuous stream and can
 * tell when the learner has stopped talking.
 *
 * Why it exists
 * -------------
 *  - Background noise and speaker echo made Gemini "hear" words that were never said, so the student
 *    answered things the learner did not say.
 *  - While the AI is speaking, the echo of its own voice looks like the learner interrupting. During that
 *    time a higher loudness threshold is used, so only the learner clearly talking over it counts.
 *
 * How it works
 * ------------
 *  - Open when frame loudness (RMS, 0-1) >= threshold; stay open for `hangoverMs` after the last loud frame
 *    so quiet word endings are not clipped.
 *  - A short pre-roll of recent frames is sent when the gate opens so the first syllable is kept.
 *
 * Use cases
 * ---------
 *  - Created once per session in useTeachSession.beginCapture.
 */
import { CONFIG } from '../../config.js';
import { traced } from '../logger.js';

/**
 * Creates a gate.
 * @param {() => boolean} isAiSpeaking Returns true while the AI student is speaking (or just finished).
 * @returns {{process: (pcm: ArrayBuffer, rms: number) => ArrayBuffer[]}} Gate; `process` returns the frames to send for this input frame.
 */
export const createNoiseGate = traced('createNoiseGate', function createNoiseGate(isAiSpeaking) {
  const { gateQuiet, gateWhileAiSpeaks, gateHangoverMs, gatePreRollFrames, enabled } = CONFIG.audio.gate;
  let openUntil = 0;
  let wasOpen = false;
  const preRoll = [];

  return {
    // High-frequency (about 16 per second): intentionally not traced.
    process(pcm, rms) {
      if (!enabled) return [pcm];
      const now = Date.now();
      const threshold = isAiSpeaking() ? gateWhileAiSpeaks : gateQuiet;
      if (rms >= threshold) openUntil = now + gateHangoverMs;
      const open = now < openUntil;
      if (open) {
        const out = wasOpen ? [pcm] : [...preRoll, pcm];
        preRoll.length = 0;
        wasOpen = true;
        return out;
      }
      wasOpen = false;
      preRoll.push(pcm);
      if (preRoll.length > gatePreRollFrames) preRoll.shift();
      return [new ArrayBuffer(pcm.byteLength)]; // zero-filled = digital silence
    },
  };
}, 'audio');
