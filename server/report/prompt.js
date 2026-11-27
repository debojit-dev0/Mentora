/**
 * REPORT PROMPT
 * =============
 *
 * Builds the prompt asking Gemini 4 (Neon or Carbon) to analyse the transcript of a teaching
 * session and produce the knowledge-gap report (shape defined in report/schema.js).
 *
 * Grading rules given to the model
 * --------------------------------
 *  - Judge ONLY what the human student said; the AI learner's lines are just prompts.
 *  - Separate what was explained correctly and clearly, what is vague or skipped, and what
 *    is factually wrong.
 *  - Quote or paraphrase evidence from the student's own words.
 *  - Do not penalise topics the conversation never reached; list them as "missing".
 *  - Be accurate, specific and kind, in the student's language.
 *
 * Use cases
 * ---------
 *  - Changing the grading rubric or tone of the feedback.
 */
import { traced } from '../logger.js';

/**
 * Formats the transcript as labelled lines for prompts.
 * @param {{role: 'user'|'model', text: string}[]} transcript Ordered conversation lines.
 * @returns {string} One labelled line per utterance.
 */
export const formatTranscript = traced('formatTranscript', function formatTranscript(transcript) {
  return transcript.map((t) => `${t.role === 'user' ? 'STUDENT (teacher)' : 'AI (learner)'}: ${t.text}`).join('\n');
}, 'report');

/**
 * Builds the report prompt including the formatted transcript.
 * @param {string} topic Subject that was taught.
 * @param {string} language Language of the report.
 * @param {{role: 'user'|'model', text: string}[]} transcript Ordered conversation lines.
 * @returns {string} The report prompt.
 */
export const buildReportPrompt = traced('buildReportPrompt', function buildReportPrompt(topic, language, transcript) {
  return `A student tried to teach the topic "${topic}" to an AI playing a confused learner.
Analyse ONLY what the student said (the AI learner's lines are just prompts). Judge the student's real understanding:
what they explained correctly and clearly, what is vague or skipped, and what is factually wrong.
Be accurate, specific and kind. Quote or paraphrase evidence from the student's own words.
Do not penalise the student for topics the conversation never reached; list those as "missing".
Write the report in ${language}.

TRANSCRIPT:
${formatTranscript(transcript)}`;
}, 'report');
