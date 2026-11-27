/**
 * STUDENT CHARACTER ILLUSTRATION
 * ==============================
 *
 * The face of the app: a flat, hand-built SVG illustration of the AI student the human is
 * teaching. There are three characters (Payel the curious kid with pigtails, Debojit the
 * classmate in a beanie, Ravi the skeptic with glasses), matching the personas in config.js. Instead of an abstract glowing
 * orb, the student visibly reacts to the conversation:
 *
 *   mood      face
 *   --------  ---------------------------------------------------------------
 *   idle      relaxed smile
 *   listening soft smile, head slightly tilted, eyes blink
 *   speaking  mouth opens and closes, eyebrows lift
 *   thinking  one eyebrow raised, flat "hmm" mouth, eyes glance up (processing / confused)
 *
 * The moods are driven by the session status (hooks/useTeachSession.js) and the animations live
 * in styles/student.css (CSS only, disabled automatically for prefers-reduced-motion).
 *
 * `compact` crops the drawing to head and shoulders for the persona picker.
 *
 * Use cases
 * ---------
 *  - Setup screen: choose who you will teach.
 *  - Session screen: the student reacts live while you explain.
 */

const INK = '#141A2E';
const SKIN = { kid: '#F6CBA3', peer: '#B97A52', skeptic: '#E4AA7E' };
const SHIRT = { kid: '#FF7A9A', peer: '#3B5BFF', skeptic: '#17B37E' };
const HAIR = { kid: '#6B3E1F', peer: '#1C1C22', skeptic: '#C9772E' };

/** Eyebrow paths per mood: [left, right]. */
const BROWS = {
  idle: ['M78 96 L110 93', 'M130 93 L162 96'],
  listening: ['M78 95 L110 92', 'M130 92 L162 95'],
  speaking: ['M78 91 L110 88', 'M130 88 L162 91'],
  thinking: ['M78 99 L110 87', 'M130 93 L162 96'],
};

/**
 * Chooses the eyebrow paths for a persona and mood (the skeptic always keeps one brow raised).
 * @param {string} persona Persona id.
 * @param {string} mood Current mood.
 * @returns {[string, string]} Left and right eyebrow SVG path data.
 */
function browsFor(persona, mood) {
  const [l, r] = BROWS[mood] || BROWS.idle;
  if (persona === 'skeptic' && mood !== 'thinking') return [l, 'M130 85 L162 92'];
  return [l, r];
}

/**
 * Draws the persona-specific hair / hat.
 * @param {{persona: string}} props Persona id.
 * @returns {JSX.Element} SVG group with hair, hat or cowlick.
 */
function Hair({ persona }) {
  if (persona === 'peer') {
    return (
      <g>
        <path d="M60 98 C58 48 90 34 120 34 C152 34 182 48 180 98 Z" fill="#FFC93C" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <rect x="56" y="90" width="128" height="18" rx="9" fill="#F2A900" stroke={INK} strokeWidth="4" />
      </g>
    );
  }
  return (
    <g>
      <path d="M62 102 C60 52 94 38 120 40 C150 38 180 54 178 102 C162 80 142 72 120 74 C98 72 80 82 62 102 Z" fill={HAIR[persona]} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      {persona === 'kid' && <path d="M118 42 C108 22 128 16 136 28" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />}
    </g>
  );
}

/**
 * Renders one student character.
 * @param {{persona: 'kid'|'peer'|'skeptic', mood?: 'idle'|'listening'|'speaking'|'thinking', compact?: boolean, label?: string}} props Which character, how they feel, whether to crop to head and shoulders, and an accessible label.
 * @returns {JSX.Element} The character SVG.
 */
export function Student({ persona, mood = 'idle', compact = false, label }) {
  const [browL, browR] = browsFor(persona, mood);
  const talking = mood === 'speaking';
  return (
    <svg className={`student mood-${mood}`} viewBox={compact ? '24 22 192 196' : '0 0 240 260'} role="img" aria-label={label || `${persona} student, ${mood}`}>
      {/* shoulders */}
      <path d="M26 262 C26 206 68 190 120 190 C172 190 214 206 214 262 Z" fill={SHIRT[persona]} stroke={INK} strokeWidth="4" />
      <rect x="104" y="160" width="32" height="36" rx="6" fill={SKIN[persona]} stroke={INK} strokeWidth="4" />
      <g className="head">
        {persona === 'kid' && (
          <g>
            <ellipse cx="50" cy="134" rx="14" ry="24" fill={HAIR.kid} stroke={INK} strokeWidth="4" />
            <ellipse cx="190" cy="134" rx="14" ry="24" fill={HAIR.kid} stroke={INK} strokeWidth="4" />
            <circle cx="57" cy="114" r="6" fill="#FF7A9A" stroke={INK} strokeWidth="3" />
            <circle cx="183" cy="114" r="6" fill="#FF7A9A" stroke={INK} strokeWidth="3" />
          </g>
        )}
        <circle cx="62" cy="122" r="11" fill={SKIN[persona]} stroke={INK} strokeWidth="4" />
        <circle cx="178" cy="122" r="11" fill={SKIN[persona]} stroke={INK} strokeWidth="4" />
        <ellipse cx="120" cy="115" rx="58" ry="62" fill={SKIN[persona]} stroke={INK} strokeWidth="4" />
        <Hair persona={persona} />
        {/* eyes */}
        <g className="eyes">
          <circle cx="96" cy="120" r="13" fill="#fff" stroke={INK} strokeWidth="3.5" />
          <circle cx="144" cy="120" r="13" fill="#fff" stroke={INK} strokeWidth="3.5" />
          <circle className="pupil" cx="96" cy="121" r="6" fill={INK} />
          <circle className="pupil" cx="144" cy="121" r="6" fill={INK} />
        </g>
        {persona === 'skeptic' && (
          <g fill="none" stroke={INK} strokeWidth="4">
            <circle cx="96" cy="120" r="19" fill="rgba(255,255,255,.25)" />
            <circle cx="144" cy="120" r="19" fill="rgba(255,255,255,.25)" />
            <path d="M115 120 L125 120" />
          </g>
        )}
        {/* brows */}
        <path d={browL} stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
        <path d={browR} stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
        {/* cheeks */}
        <circle cx="78" cy="146" r="8" fill="#FF7A9A" opacity=".35" />
        <circle cx="162" cy="146" r="8" fill="#FF7A9A" opacity=".35" />
        {/* mouth */}
        {talking ? (
          <ellipse className="mouth-talk" cx="120" cy="153" rx="13" ry="9" fill="#7A1F2B" stroke={INK} strokeWidth="4" />
        ) : mood === 'thinking' ? (
          <path d="M106 156 Q120 150 134 157" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        ) : (
          <path d="M100 150 Q120 165 140 150" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}
