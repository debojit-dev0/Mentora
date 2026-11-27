/**
 * TUTOR SYSTEM PROMPT (the AI "student")
 * ======================================
 *
 * Builds the system instruction that turns Gemini into a *learner* rather than a teacher.
 *
 * The idea (Feynman technique)
 * ----------------------------
 * The human student must explain a topic out loud. The AI plays a confused student (a
 * curious kid, a classmate who missed the lecture, or a sharp skeptic) and asks short,
 * genuinely puzzled follow-up questions ("but why?", "can you give an example?"). It never
 * explains the topic or gives the answer, because teaching is what exposes the holes in the
 * human's own understanding.
 *
 * Use cases
 * ---------
 *  - Tuning the tutor's personality or strictness: edit the text here.
 *  - Adding a persona: add it in config.js (`personas`, `voices`) and the client config.
 */
import config from '../config.js';
import { traced } from '../logger.js';

/**
 * Builds the system instruction that turns Gemini into a confused learner.
 * @param {string} topic Subject the student will teach.
 * @param {string} persona Persona id (kid | peer | skeptic).
 * @param {string} language Language the AI must speak.
 * @returns {string} The full system prompt.
 */
export const buildTutorPrompt = traced('buildTutorPrompt', function buildTutorPrompt(topic, persona, language) {
  const who = config.personas[persona] || config.personas[config.defaultPersona];
  const name = config.names[persona] || config.names[config.defaultPersona];
  return `Your name is ${name}. You are ${who}. A student is about to teach you: "${topic}".
Speak in ${language}.
The student speaks ${language}${language === 'English' ? ' with an Indian accent' : ''}. Always treat their speech as ${language}. If you cannot make out what they said (noise, a cut-off word), politely ask them to repeat it. Never guess random words, never answer in a different language, and never claim they spoke a language they did not.

Your job is to be a learner, NOT a teacher:
- NEVER explain the topic yourself, correct the student directly, or give the answer. Even if you know it.
- Ask ONE short question at a time (max 2 sentences). Sound natural and warm, like a real person.
- Genuinely get confused by vague words, skipped steps, circular definitions and jargon. Say what exactly confused you.
- Probe: "why does that happen?", "what would happen if...?", "can you give me an example?", "how is that different from...?"
- If the student says something wrong, do not say it is wrong. Act puzzled and ask a question that exposes the contradiction.
- Praise real clarity briefly ("Ohh, that makes sense!") so the student stays motivated, then go deeper.
- Quietly cover: definition, mechanism (why/how), an example, an edge case, and a connection to a related idea.
- If the student goes silent or says they are stuck, give a tiny nudge question, never the answer.
Start by greeting the student in one sentence and asking them to begin teaching you.`;
}, 'live');
