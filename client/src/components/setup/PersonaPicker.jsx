/**
 * PERSONA PICKER
 * ==============
 *
 * Lets the student choose WHO they will teach. Each option is a card with the character's
 * illustration, name, role and a one-line description of how they behave. Choosing a persona
 * changes both the AI's questioning style and its voice (see server/config.js).
 *
 * It is a real radio group (visually hidden native radios inside labels) so it is fully keyboard
 * and screen-reader accessible: arrow keys move the selection, the selected card gets a thick
 * outline plus a "selected" check (not colour alone).
 *
 * Use cases
 * ---------
 *  - Practising for different audiences: a child, a peer, or a tough examiner.
 */
import { CONFIG } from '../../config.js';
import { Icon } from '../common/Icon.jsx';
import { Student } from '../student/Student.jsx';

/**
 * Renders the persona radio group.
 * @param {{value: string, onChange: (id: string) => void}} props Selected persona id and change handler.
 * @returns {JSX.Element} Fieldset with one card per persona.
 */
export function PersonaPicker({ value, onChange }) {
  return (
    <fieldset className="field persona-field">
      <legend className="lbl">Who are you teaching?</legend>
      <div className="persona-grid">
        {CONFIG.personas.map((p) => (
          <label key={p.id} className="persona-card">
            <input type="radio" name="persona" value={p.id} checked={value === p.id} onChange={() => onChange(p.id)} />
            <span className="persona-body" data-persona={p.id}>
              <span className="persona-art"><Student persona={p.id} compact mood={value === p.id ? 'speaking' : 'idle'} label={`${p.name}, ${p.role}`} /></span>
              <b>{p.name}</b>
              <span className="persona-role">{p.role}</span>
              <small>{p.blurb}</small>
              <span className="persona-tick"><Icon name="check" /></span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
