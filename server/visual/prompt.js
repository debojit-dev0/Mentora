/**
 * VISUAL STUDY AID: PROMPT
 * ========================
 *
 * Builds the text prompt for the image model that draws the "visual study aid" shown on the report page.
 *
 * The picture is a single clear, simple educational diagram about the topic the learner taught, and it
 * emphasises the concepts the report found shaky, wrong or missing, so the learner can see the idea
 * instead of re-reading text.
 *
 * Image models tend to repeat the layout twice or add tiny unreadable text, so the prompt explicitly asks
 * for ONE diagram, few words, large labels and no duplicated sections.
 *
 * Use cases
 * ---------
 *  - Called by visual/service.js with the topic, language and weak points from the report.
 */
import { traced } from '../logger.js';

/**
 * Builds the image prompt.
 * @param {{topic: string, language: string, points: string[]}} params Topic taught, the learner's language and the concepts to emphasise.
 * @returns {string} Prompt text for the image model.
 */
export const buildVisualPrompt = traced('buildVisualPrompt', function buildVisualPrompt({ topic, language, points }) {
  const focus = points.length ? `If it fits, include the ideas the student found hard: ${points.slice(0, 3).join('; ')}.` : '';
  return [
    `Draw ONE simple educational diagram that explains "${topic}" to a school student.`,
    focus,
    'Rules: keep it VERY simple and uncluttered, like a teacher sketching on a whiteboard. One single diagram only (never repeat, mirror or split it into two sides).',
    'A short title and about 5 boxes or icons, each named with just one or two real words from the topic, in big readable letters. Spell every word correctly. Use only real topic words: never write placeholder text, sentences, paragraphs, notes or captions.',
    'Use arrows to show how the parts connect or the steps in order, lots of empty white space, flat friendly colours on a white background, 16:9 landscape, no watermark.',
    `Write the labels in ${language}.`,
  ].filter(Boolean).join(' ');
}, 'visual');
