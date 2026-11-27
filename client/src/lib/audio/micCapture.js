/**
 * MICROPHONE CAPTURE
 * ==================
 *
 * Everything about getting the student's voice out of the browser:
 *
 *  - `requestMicrophone(preferredId)` asks for permission and returns the stream (with echo cancellation,
 *    noise suppression and auto gain on) plus the device name, or null if the student denies it / has no mic,
 *    in which case the app falls back to typing. It avoids a Bluetooth headset microphone (low quality)
 *    when a built-in microphone exists.
 *  - `listMicrophones()` lists the devices so the learner can choose one.
 *  - `startCapture(stream, { onFrame, onLevel })` builds the audio graph
 *        microphone -> capture worklet -> (muted) output
 *    and reports each PCM frame (16 kHz, 16-bit) and its loudness.
 *  - The returned controller can mute, report statistics (frames received, context rate) and stop
 *    everything cleanly.
 *
 * Cross-browser robustness (why the graph is built the way it is)
 * ---------------------------------------------------------------
 *  1. We first try an AudioContext running at 16 kHz (Chrome resamples the microphone for us). Firefox and
 *     Safari throw when a 16 kHz context is connected to a microphone stream that runs at 44.1/48 kHz, so on
 *     ANY failure we rebuild the graph at the device's native rate; the worklet then resamples to 16 kHz itself.
 *  2. The worklet node is connected to the destination through a gain of 0. Safari only runs audio nodes that
 *     reach the output, and a gain of 0 guarantees the student never hears their own voice.
 *  3. The context is resumed if the browser created it suspended (autoplay policy).
 *  4. Every step can throw; errors propagate to the caller, which shows a clear message instead of failing
 *     silently while the screen claims it is listening.
 *
 * Use cases
 * ---------
 *  - Hands-free teaching by voice.
 *  - Muting while thinking without ending the session.
 *  - Diagnosing "the mic does not work": `stats()` tells whether frames are actually flowing.
 */
import { CONFIG } from '../../config.js';
import { info, traced } from '../logger.js';
import { CAPTURE_PROCESSOR_NAME, CAPTURE_WORKLET_SOURCE } from './captureWorklet.js';

/** Audio constraints shared by every microphone request. */
const BASE_CONSTRAINTS = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };

/** Matches device labels of Bluetooth headsets/earbuds, whose microphone drops to narrow "hands-free" quality. */
const BLUETOOTH = /bluetooth|airpods|buds|headset|hands-?free|wh-|wf-/i;

/** Matches device labels of a laptop's own microphone. */
const BUILT_IN = /built-?in|macbook|internal|integrated/i;

/**
 * Lists the available microphones (the browser's virtual "default"/"communications" entries are skipped).
 * Labels are only available after microphone permission was granted.
 * @returns {Promise<{id: string, label: string}[]>} Microphones.
 */
export const listMicrophones = traced('listMicrophones', async function listMicrophones() {
  const all = await navigator.mediaDevices.enumerateDevices();
  return all
    .filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications')
    .map((d) => ({ id: d.deviceId, label: d.label || 'Microphone' }));
}, 'mic');

/**
 * Opens one microphone stream, optionally a specific device (falling back to the default if it is gone).
 * @param {string} [deviceId] Device id to use, or empty for the browser default.
 * @returns {Promise<MediaStream>} The stream.
 */
async function openStream(deviceId) {
  const audio = deviceId ? { ...BASE_CONSTRAINTS, deviceId: { exact: deviceId } } : BASE_CONSTRAINTS;
  try {
    return await navigator.mediaDevices.getUserMedia({ audio });
  } catch (e) {
    if (deviceId && e?.name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({ audio: BASE_CONSTRAINTS });
    throw e;
  }
}

/**
 * Asks the browser for microphone access and picks the best microphone.
 *
 * Choice of device: an explicitly requested device is used as is. Otherwise, if the browser's default
 * microphone is a Bluetooth headset (which makes the operating system switch the headset to a low-quality
 * "hands-free" profile, hurting both recognition and the playback you hear) and the computer has a built-in
 * microphone, the built-in one is used instead. The learner can always pick another in the session.
 * @param {string} [preferredId] Device id remembered from an earlier choice.
 * @returns {Promise<{stream: MediaStream, label: string, deviceId: string}|null>} The microphone, or null when unavailable/denied.
 */
export const requestMicrophone = traced('requestMicrophone', async function requestMicrophone(preferredId) {
  try {
    let stream = await openStream(preferredId);
    let track = stream.getAudioTracks()[0];
    if (!preferredId && BLUETOOTH.test(track?.label || '')) {
      const builtIn = (await listMicrophones()).find((d) => BUILT_IN.test(d.label));
      if (builtIn) {
        info('mic', 'default microphone is Bluetooth; using the built-in microphone instead', { was: track.label, now: builtIn.label });
        stream.getTracks().forEach((t) => t.stop());
        stream = await openStream(builtIn.id);
        track = stream.getAudioTracks()[0];
      }
    }
    info('mic', 'microphone ready', { label: track?.label, settings: track?.getSettings?.() });
    return { stream, label: track?.label || 'Microphone', deviceId: track?.getSettings?.().deviceId || '' };
  } catch (e) {
    info('mic', 'microphone unavailable', { reason: e?.name, message: e?.message });
    return null;
  }
}, 'mic');

/**
 * Builds the audio graph for one sample rate.
 * @param {MediaStream} stream Microphone stream.
 * @param {string} moduleUrl Blob URL of the worklet source.
 * @param {number|undefined} rate Requested context rate in Hz, or undefined for the device's native rate.
 * @returns {Promise<{ctx: AudioContext, node: AudioWorkletNode}>} The context and the capture node.
 * @throws {Error} If any step fails (the context is closed first).
 */
async function buildGraph(stream, moduleUrl, rate) {
  const ctx = rate ? new AudioContext({ sampleRate: rate }) : new AudioContext();
  try {
    if (ctx.state === 'suspended') await ctx.resume();
    await ctx.audioWorklet.addModule(moduleUrl);
    const node = new AudioWorkletNode(ctx, CAPTURE_PROCESSOR_NAME);
    const source = ctx.createMediaStreamSource(stream);
    const silent = ctx.createGain();
    silent.gain.value = 0; // reaches the output (Safari needs that) but is inaudible
    source.connect(node);
    node.connect(silent);
    silent.connect(ctx.destination);
    info('mic', 'capture graph ready', { requestedRate: rate || 'native', contextRate: ctx.sampleRate, state: ctx.state, outputRate: CONFIG.audio.captureSampleRate });
    return { ctx, node };
  } catch (e) {
    try { ctx.close(); } catch { /* already closed */ }
    throw e;
  }
}

/**
 * Starts streaming microphone audio frames.
 * @param {MediaStream} stream Stream from `requestMicrophone`.
 * @param {{onFrame: (pcm: ArrayBuffer, rms: number) => void, onLevel: (level: number) => void}} handlers Called for each frame and with a smoothed 0-1 loudness.
 * @returns {Promise<{setMuted: (muted: boolean) => void, stats: () => {frames: number, contextRate: number, state: string}, stop: () => void}>} Controller.
 * @throws {Error} When no audio graph could be built (e.g. AudioWorklet unsupported).
 */
export const startCapture = traced('startCapture', async function startCapture(stream, { onFrame, onLevel }) {
  const url = URL.createObjectURL(new Blob([CAPTURE_WORKLET_SOURCE], { type: 'application/javascript' }));
  let graph;
  try {
    graph = await buildGraph(stream, url, CONFIG.audio.captureSampleRate);
  } catch (e) {
    info('mic', '16 kHz context not usable, retrying at the native rate', { reason: e?.message });
    graph = await buildGraph(stream, url, undefined);
  }
  const { ctx, node } = graph;

  let muted = false;
  let smooth = 0;
  let frames = 0;
  // High-frequency callback (about 16 per second): intentionally not traced.
  node.port.onmessage = (e) => {
    frames += 1;
    if (!muted) onFrame(e.data.pcm, e.data.rms);
    smooth = smooth * 0.75 + (muted ? 0 : e.data.rms) * 0.25;
    onLevel(Math.min(smooth * CONFIG.audio.meterGain, 1));
  };

  return {
    /**
     * Mutes or unmutes the microphone (frames stop being sent).
     * @param {boolean} value True to mute.
     * @returns {void}
     */
    setMuted(value) {
      info('mic', 'setMuted', { value });
      muted = value;
      stream.getAudioTracks().forEach((t) => { t.enabled = !value; });
    },
    /**
     * Reports capture statistics for diagnostics.
     * @returns {{frames: number, contextRate: number, state: string}} Frames received so far, context rate and state.
     */
    stats() {
      return { frames, contextRate: ctx.sampleRate, state: ctx.state };
    },
    /**
     * Stops capturing and releases the microphone.
     * @returns {void}
     */
    stop() {
      info('mic', 'stop capture', { framesReceived: frames });
      try { stream.getTracks().forEach((t) => t.stop()); } catch { /* already stopped */ }
      try { ctx.close(); } catch { /* already closed */ }
      URL.revokeObjectURL(url);
    },
  };
}, 'mic');
