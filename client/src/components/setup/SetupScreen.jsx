/**
 * SETUP SCREEN
 * ============
 *
 * The first screen. A student enters their name (saved with their session so faculty can find their
 * report) and then picks:
 *   1. a topic to teach (free text, with quick-pick ideas),
 *   2. who they are teaching (persona picker),
 *   3. the language (Gemini Live talks, and the report is written, in it),
 * then presses "Start teaching".
 *
 * Behaviour
 * ---------
 *  - Validates that a topic is present; the error appears next to the field (role="alert") and
 *    focus moves back to the field.
 *  - While the microphone permission / connection is being set up the button shows a spinner and
 *    is disabled (no double submit).
 *  - Copy is deliberately short and plain: a headline, one sentence, three facts.
 *
 * Use cases
 * ---------
 *  - Starting a practice session in under 10 seconds with zero sign-up.
 */
import { useRef, useState } from 'react';
import { CONFIG } from '../../config.js';
import { Icon } from '../common/Icon.jsx';
import { traced } from '../../lib/logger.js';
import { PersonaPicker } from './PersonaPicker.jsx';

/**
 * Renders the setup screen.
 * @param {{starting: boolean, onStart: (params: {topic: string, persona: string, language: string}) => void}} props Whether a start is in progress and the start handler.
 * @returns {JSX.Element} The setup screen.
 */
export function SetupScreen({ starting, onStart }) {
  const [name, setName] = useState(() => localStorage.getItem(CONFIG.storage.nameKey) || '');
  const [nameError, setNameError] = useState('');
  const nameRef = useRef(null);
  const [topic, setTopic] = useState('');
  const [persona, setPersona] = useState(CONFIG.defaultPersona);
  const [language, setLanguage] = useState(CONFIG.defaultLanguage);
  const [error, setError] = useState('');
  const topicRef = useRef(null);

  /**
   * Validates the form and starts the session.
   * @param {React.FormEvent} e Submit event.
   * @returns {void}
   */
  const submit = traced('setup.submit', (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      setNameError('Please enter your name first.');
      nameRef.current?.focus();
      return;
    }
    setNameError('');
    localStorage.setItem(CONFIG.storage.nameKey, n);
    const t = topic.trim();
    if (!t) {
      setError('Pick a topic first, or tap one of the ideas below the box.');
      topicRef.current?.focus();
      return;
    }
    setError('');
    onStart({ name: n, topic: t, persona, language });
  }, 'setup');

  return (
    <section className="setup" aria-labelledby="h1">
      <div className="setup-copy">
        <h1 id="h1">Explain it to someone who doesn’t get it. <span className="yet">Yet.</span></h1>
        <p className="lede">
          Talk through a topic with an AI student who asks the questions real students ask. When you’re
          done, you get a clear map of what you know and what you only think you know.
        </p>
        <ul className="facts">
          <li><Icon name="mic" />Voice or typing</li>
          <li><Icon name="book" />Any subject</li>
          <li><Icon name="cap" />{CONFIG.languages.length} languages</li>
        </ul>
      </div>

      <form className="card setup-form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input id="name" ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} maxLength={CONFIG.limits.nameMaxChars}
            placeholder="e.g. Debojit" autoComplete="name" aria-invalid={Boolean(nameError)} aria-describedby={nameError ? 'name-err' : undefined} />
          {nameError && <div className="err show" id="name-err" role="alert">{nameError}</div>}
        </div>

        <div className="field">
          <label htmlFor="topic">What will you teach?</label>
          <input id="topic" ref={topicRef} value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={200}
            placeholder="e.g. How photosynthesis works" autoComplete="off" aria-invalid={Boolean(error)} aria-describedby={error ? 'topic-err' : undefined} />
          {error && <div className="err show" id="topic-err" role="alert">{error}</div>}
          <div className="chips" role="group" aria-label="Topic ideas">
            {CONFIG.ui.ideas.map((idea) => (
              <button type="button" key={idea} className="chip" aria-pressed={topic === idea} onClick={() => { setTopic(idea); setError(''); }}>{idea}</button>
            ))}
          </div>
        </div>

        <PersonaPicker value={persona} onChange={setPersona} />

        <div className="field">
          <label htmlFor="language">Language</label>
          <select id="language" value={language} onChange={(e) => setLanguage(e.target.value)}>
            {CONFIG.languages.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>

        <button className="btn primary wide" type="submit" disabled={starting}>
          {starting ? <><span className="spin" aria-hidden="true" /><span>Getting ready…</span></> : <><Icon name="mic" /><span>Start teaching</span></>}
        </button>
        {starting && <p className="help perm-hint" role="status">{CONFIG.audio.permissionHint}</p>}
        <p className="help">Headphones work best. You’ll be asked for microphone access, or you can type instead.</p>
      </form>
    </section>
  );
}
