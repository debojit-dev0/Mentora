/**
 * STAGE (the student's "room")
 * ============================
 *
 * The left half of the live session screen: a coloured panel (colour depends on the persona)
 * containing the topic sticker, a timer, the AI's speech bubble, the animated character, the
 * live caption of what the human just said, and the call controls (mute, echo guard, finish).
 *
 * Use cases
 * ---------
 *  - The main "classroom" the student teaches in. The character's mood mirrors the conversation
 *    (listening while you talk, speaking while it asks, thinking while it processes).
 */
import { formatClock } from '../../lib/format.js';
import { Icon } from '../common/Icon.jsx';
import { Student } from '../student/Student.jsx';
import { MicMeter } from './MicMeter.jsx';
import { SpeechBubble } from './SpeechBubble.jsx';

/**
 * Renders the stage.
 * @param {object} props Props.
 * @param {string} props.persona Persona id.
 * @param {string} props.topic Topic being taught.
 * @param {string} props.mood Character mood (idle | listening | speaking | thinking).
 * @param {string} props.statusText Short status line shown under the character.
 * @param {number} props.elapsed Elapsed seconds.
 * @param {string} props.aiText Latest AI caption.
 * @param {string} props.userText Latest human caption.
 * @param {boolean} props.muted Whether the mic is muted.
 * @param {boolean} props.micOK Whether a microphone is available.
 * @param {boolean} props.finishing Whether the report is being built.
 * @param {boolean} props.disconnected Whether the connection was lost (disables the controls).
 * @param {React.RefObject<HTMLElement>} props.meterRef Ref for the mic meter.
 * @param {boolean} props.echoGuard Whether the echo guard (mic pauses while the student speaks) is on.
 * @param {() => void} props.onToggleEchoGuard Echo-guard handler.
 * @param {{id: string, label: string}[]} props.micDevices Available microphones.
 * @param {string} props.micLabel Name of the microphone in use.
 * @param {string} props.micId Device id of the microphone in use.
 * @param {(id: string) => void} props.onChangeMic Handler to switch microphone.
 * @param {() => void} props.onToggleMute Mute handler.
 * @param {() => void} props.onFinish Finish handler.
 * @returns {JSX.Element} The stage element.
 */
export function Stage({ persona, topic, mood, statusText, elapsed, aiText, userText, muted, micOK, finishing, disconnected, meterRef, echoGuard, onToggleEchoGuard, micDevices, micLabel, micId, onChangeMic, onToggleMute, onFinish }) {
  return (
    <div className="stage-col">
      <div className="stage" data-persona={persona}>
        <div className="stage-top">
          <span className="sticker"><small>Teaching</small><b>{topic}</b></span>
          <span className="timer" role="timer" aria-label={`Elapsed ${formatClock(elapsed)}`}>{formatClock(elapsed)}</span>
        </div>
        <SpeechBubble text={aiText} speaking={mood === 'speaking'} />
        <div className="character"><Student persona={persona} mood={mood} /></div>
        <p className="you-said" aria-live="off">{userText ? <><b>You:</b> {userText}</> : <span>{statusText}</span>}</p>
      </div>
      {micOK && micDevices.length > 0 && (
        <div className="micpick">
          <label htmlFor="mic-select">Microphone</label>
          <select id="mic-select" value={micId} onChange={(e) => onChangeMic(e.target.value)} title={micLabel}>
            {!micDevices.some((d) => d.id === micId) && <option value={micId}>{micLabel || 'Microphone'}</option>}
            {micDevices.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </div>
      )}
      <p className="help tip">Using laptop speakers and the student keeps cutting itself off? Turn on Echo guard, or use headphones.</p>
      <div className="callbar">
        <button className={`btn ghost ${muted ? 'is-on' : ''}`} onClick={onToggleMute} disabled={!micOK} aria-pressed={muted}>
          <Icon name={muted ? 'micoff' : 'mic'} />
          <span>{!micOK ? 'No mic' : muted ? 'Muted' : 'Mic on'}</span>
          <MicMeter meterRef={meterRef} muted={muted || !micOK} />
        </button>
        <button className={`btn ghost echoguard ${echoGuard ? 'is-on' : ''}`} onClick={onToggleEchoGuard} aria-pressed={echoGuard} disabled={!micOK}
          title="Turn this on only if the student hears itself through your speakers: your mic then pauses while the student speaks, so anything you say over the student is lost.">
          <Icon name="mic" /><span>{echoGuard ? 'Echo guard: on' : 'Echo guard: off'}</span>
        </button>
        <button className="btn dark" onClick={onFinish} disabled={finishing || disconnected}>
          {finishing ? <><span className="spin" aria-hidden="true" /><span>Building report…</span></> : <><Icon name="check" /><span>Finish &amp; get report</span></>}
        </button>
      </div>
    </div>
  );
}
