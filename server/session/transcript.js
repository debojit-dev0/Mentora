/**
 * SESSION TRANSCRIPT
 * ==================
 *
 * Keeps the running transcript of one teaching session on the server. The
 * transcript is the raw material for the final knowledge-gap report.
 *
 * Behaviour
 * ---------
 *  - Speech transcriptions from Gemini arrive in small fragments ("Hi! You", "'re ready...").
 *    Consecutive fragments from the same speaker are merged into one line.
 *  - Lines are tagged `user` (the human student teaching) or `model` (the AI learner).
 *  - `countUserWords` tells whether the student said enough to be analysed.
 *
 * Use cases
 * ---------
 *  - Feeding the report prompt (prompts.js).
 *  - Refusing to produce a report for an almost silent session.
 */
import { traced } from '../logger.js';

/**
 * Creates an empty transcript.
 * @returns {{role: 'user'|'model', text: string}[]} A new empty transcript array.
 */
export const createTranscript = traced('createTranscript', function createTranscript() {
  return [];
}, 'transcript');

/**
 * Appends text to the transcript, merging with the previous line when the same
 * speaker is still talking.
 * @param {{role: string, text: string}[]} transcript Transcript to modify.
 * @param {'user'|'model'} role Who spoke.
 * @param {string} text The (partial) text that was said.
 * @returns {void}
 */
export function addLine(transcript, role, text) {
  const last = transcript[transcript.length - 1];
  if (last && last.role === role) last.text += text;
  else transcript.push({ role, text });
}

/**
 * Counts the words said by the human student.
 * @param {{role: string, text: string}[]} transcript Transcript to inspect.
 * @returns {number} Total number of words spoken or typed by the student.
 */
export const countUserWords = traced('countUserWords', function countUserWords(transcript) {
  return transcript
    .filter((t) => t.role === 'user')
    .reduce((n, t) => n + t.text.trim().split(/\s+/).filter(Boolean).length, 0);
}, 'transcript');
