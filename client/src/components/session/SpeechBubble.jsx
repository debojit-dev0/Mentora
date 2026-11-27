/**
 * SPEECH BUBBLE
 * =============
 *
 * Shows what the AI student is saying right now, comic-book style, above the character. It always
 * displays the most recent AI message (captions stream in word by word), which makes the
 * conversation feel like talking to a person rather than reading a chat log.
 *
 * States
 * ------
 *  - waiting : no message yet -> three animated dots ("student is joining").
 *  - message : the latest AI line, announced politely to screen readers.
 *
 * Use cases
 * ---------
 *  - Following the AI's question at a glance while you are mid-explanation.
 */

/**
 * Renders the bubble.
 * @param {{text: string, speaking: boolean}} props Latest AI text and whether the AI is speaking right now.
 * @returns {JSX.Element} The bubble element.
 */
export function SpeechBubble({ text, speaking }) {
  return (
    <div className={`bubble ${speaking ? 'is-speaking' : ''}`} role="status" aria-live="polite">
      {text ? <p>{text}</p> : <p className="dots" aria-label="Your student is joining"><i /><i /><i /></p>}
    </div>
  );
}
