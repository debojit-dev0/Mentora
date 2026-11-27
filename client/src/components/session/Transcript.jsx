/**
 * TRANSCRIPT AND COMPOSER
 * =======================
 *
 * The right half of the session screen: the running written record of the conversation plus a
 * text box so students without a microphone (or in a quiet library) can type their explanation.
 *
 *  - `Transcript`: a scrollable `role="log"` list; student lines on the right, AI lines on the
 *    left. It auto-scrolls its own box (never the page) to the newest message. An empty state tells the student what to do.
 *  - `Composer`: a labelled input and a Send button (44 px targets). Enter submits.
 *
 * Use cases
 * ---------
 *  - Re-reading what you actually said (useful for the report).
 *  - Typing an explanation when voice is not possible.
 */
import { useEffect, useRef, useState } from 'react';
import { traced } from '../../lib/logger.js';
import { Icon } from '../common/Icon.jsx';

/**
 * Renders the transcript list.
 * @param {{messages: {id: number, role: string, text: string}[]}} props Conversation messages.
 * @returns {JSX.Element} The transcript element.
 */
export function Transcript({ messages }) {
  const logRef = useRef(null);
  // Scroll only the transcript box itself. (scrollIntoView would also scroll the whole page, which on a phone
  // pulls the learner away from the student's face and speech bubble every time a message arrives.)
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);
  return (
    <div className="log" ref={logRef} role="log" aria-live="polite" aria-label="Conversation transcript">
      {messages.length === 0 && <p className="empty">Your student is joining. Say hello, then start explaining.</p>}
      {messages.map((m) => (
        <div key={m.id} className={`msg ${m.role}`}>
          <div className="who">{m.role === 'user' ? 'You' : 'Student'}</div>
          <span>{m.text}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Renders the typing box.
 * @param {{onSend: (text: string) => void, disabled?: boolean}} props Send handler and whether typing is disabled (connection lost).
 * @returns {JSX.Element} The composer form.
 */
export function Composer({ onSend, disabled = false }) {
  const [value, setValue] = useState('');

  /**
   * Sends the typed text and clears the box.
   * @param {React.FormEvent} e Submit event.
   * @returns {void}
   */
  const submit = traced('composer.submit', (e) => {
    e.preventDefault();
    if (!value.trim()) return;
    onSend(value);
    setValue('');
  }, 'session');

  return (
    <form className="compose" onSubmit={submit}>
      <label className="vh" htmlFor="typed">Type your explanation</label>
      <input id="typed" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Or type your explanation here…" autoComplete="off" disabled={disabled} />
      <button className="iconbtn send" type="submit" aria-label="Send message" disabled={disabled}><Icon name="send" /></button>
    </form>
  );
}
