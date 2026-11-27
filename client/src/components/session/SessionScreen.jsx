/**
 * SESSION SCREEN
 * ==============
 *
 * The live teaching screen. It composes:
 *   - `Stage`      (left)  : the animated student, speech bubble, timer and call controls.
 *   - `Transcript` (right) : the written conversation and the typing box.
 *   - an error banner (role="alert") if the server or Gemini reports a problem.
 *
 * It derives the two captions from the message list: the latest AI line for the bubble and the
 * latest human line for the "You:" caption under the character.
 *
 * Use cases
 * ---------
 *  - The 1-3 minutes during which the student explains a topic by voice.
 */
import { Stage } from './Stage.jsx';
import { Composer, Transcript } from './Transcript.jsx';

/**
 * Returns the text of the last message of a role.
 * @param {{role: string, text: string}[]} messages Conversation messages.
 * @param {'user'|'model'} role Speaker to look for.
 * @returns {string} The last text, or an empty string.
 */
function lastText(messages, role) {
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === role) return messages[i].text;
  return '';
}

/**
 * Renders the session screen.
 * @param {{session: object}} props The object returned by useTeachSession().
 * @returns {JSX.Element} The session screen.
 */
export function SessionScreen({ session }) {
  const { persona, topic, mood, status, elapsed, messages, muted, micOK, finishing, meterRef, error, micHint, disconnected, reset, echoGuard, toggleEchoGuard, micDevices, micLabel, micId, changeMic, toggleMute, finish, sendText } = session;
  return (
    <section className="session" aria-label="Live teaching session">
      <Stage persona={persona} topic={topic} mood={mood} statusText={muted ? 'Your mic is muted. Click “Muted” below to talk.' : micHint || status.text} elapsed={elapsed}
        aiText={lastText(messages, 'model')} userText={micHint || muted ? '' : lastText(messages, 'user')}
        muted={muted} micOK={micOK} finishing={finishing} disconnected={disconnected} meterRef={meterRef} echoGuard={echoGuard} onToggleEchoGuard={toggleEchoGuard} micDevices={micDevices} micLabel={micLabel} micId={micId} onChangeMic={changeMic} onToggleMute={toggleMute} onFinish={finish} />
      <div className="card convo">
        <h2 className="convo-title">Conversation <span>Speak any time to interrupt</span></h2>
        <Transcript messages={messages} />
        <Composer onSend={sendText} disabled={disconnected} />
        {error && <div className="err show" role="alert">{error}</div>}
        {disconnected && <button className="btn primary wide" style={{ marginTop: 12 }} onClick={reset}>Back to start</button>}
      </div>
    </section>
  );
}
