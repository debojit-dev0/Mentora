/**
 * MICROPHONE AUDIO WORKLET (source code)
 * ======================================
 *
 * The browser runs audio processing on a dedicated thread through an AudioWorklet. This file
 * exports the worklet's source as a string; micCapture.js turns it into a Blob URL and
 * registers it, which avoids needing a separate served file.
 *
 * What the worklet does
 * ---------------------
 * It collects the microphone audio and:
 *   1. RESAMPLES it to 16 kHz if the browser would not give a 16 kHz AudioContext (Safari/Firefox
 *      and some devices ignore the requested rate; without this Gemini would hear sped-up,
 *      unintelligible audio and fail to detect speech),
 *   2. converts the float samples (-1..1) to 16-bit signed PCM (what Gemini Live expects),
 *   3. batches them into 1024-sample (64 ms) frames, which is a friendlier size than the browser's
 *      128-sample blocks (about 16 messages per second instead of 125),
 *   4. computes the RMS loudness of each frame,
 * and posts { pcm: ArrayBuffer, rms: number } to the main thread.
 *
 * Use cases
 * ---------
 *  - Streaming the student's voice to the server in real time.
 *  - Driving the mic level meter in the UI.
 */

/** Worklet processor source, registered under the name "cap". */
export const CAPTURE_WORKLET_SOURCE = `
class Cap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000; // input samples per 16 kHz output sample (1 when the context is already 16 kHz)
    this.pos = 0;
    this.acc = 0;
    this.accN = 0;
    this.buf = new Int16Array(1024); // 64 ms of 16 kHz audio per message
    this.n = 0;
    this.sum = 0;
  }
  process(inputs) {
    const x = inputs[0][0];
    if (!x) return true;
    for (let i = 0; i < x.length; i++) {
      this.acc += x[i];
      this.accN += 1;
      this.pos += 1;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        const v = Math.max(-1, Math.min(1, this.acc / this.accN));
        this.acc = 0;
        this.accN = 0;
        this.buf[this.n++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        this.sum += v * v;
        if (this.n === this.buf.length) {
          this.port.postMessage({ pcm: this.buf.buffer.slice(0), rms: Math.sqrt(this.sum / this.n) });
          this.n = 0;
          this.sum = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('cap', Cap);`;

/** Name under which the processor is registered. */
export const CAPTURE_PROCESSOR_NAME = 'cap';
