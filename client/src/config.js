/**
 * CENTRALIZED CLIENT CONFIGURATION
 * ================================
 *
 * Every tunable value and every piece of static content of the React client lives here, so
 * components stay free of magic numbers and copy.
 *
 * What is configured
 * ------------------
 *  - brand:     Product name (Mentora), tagline ("Teach to Understand.") and the brand image paths.
 *  - ws:        WebSocket path of the Teach-It-Back server.
 *  - audio:     Sample rates (the server/Gemini contract: 16 kHz in, 24 kHz out), mic meter strength,
 *               and the microphone health checks and echo protection (messages and timings).
 *  - storage:   localStorage keys: light/dark choice, the learner's last name, and the admin token
 *               (kept in sessionStorage).
 *  - limits:    Input limits (name length).
 *  - copy:      The "saved" note shown under the report.
 *  - logging:   Master switch for the info logs written to the browser console.
 *  - ui:        Toast duration and the topic ideas shown as quick-pick chips.
 *  - personas:  The three students the learner can teach (kid, classmate, skeptic): display
 *               name, role, one-line description and the stage colour token. Ids must match the
 *               server config (server/config.js `personas`).
 *  - languages: Languages offered in the setup form: English, Hindi, Bengali, Malayalam and Kannada first,
 *               then 12 more (Gemini Live
 *               speaks and the report is written in the chosen one).
 *  - statuses:  Labels and icons for the four concept statuses used by the report.
 *
 * Use cases
 * ---------
 *  - Adding a language: append to `languages`.
 *  - Adding a persona: add it here, in server/config.js, and give it an illustration in
 *    components/student/Student.jsx.
 */

export const CONFIG = Object.freeze({
  brand: {
    name: 'Mentora',
    tagline: 'Teach to Understand.',
    /** Real icon file (drop it in client/public/brand/); BrandMark falls back to a vector if missing. */
    iconUrl: '/brand/icon.png',
    logoUrl: '/brand/logo.png',
  },

  ws: { path: '/ws' },

  audio: {
    captureSampleRate: 16000,
    playbackSampleRate: 24000,
    /** Multiplier from microphone RMS to the 0-1 value driving the meter. */
    meterGain: 5,
    /** Mic level (0-1) above which we consider the student to be making sound. */
    loudLevel: 0.04,
    /** After this many ms without sound (mic on, not muted) the stage shows `silenceHint`. */
    silenceHintMs: 8000,
    silenceHint: 'I can’t hear you. Check your microphone, or speak a little louder.',
    /** With the echo guard on: pause the mic this long (ms) after the student finishes speaking. */
    echoTailMs: 450,
    /** If no audio frames arrive for this many seconds the mic is stuck: show `stallHint`. */
    stallSeconds: 3,
    stallHint: 'Your microphone is not delivering sound. Check the browser’s microphone permission and that no other app is using it, or type instead.',
    /** How long to wait for the student to answer the browser's microphone prompt before continuing with typing. */
    permissionTimeoutMs: 30000,
    permissionHint: 'Your browser is asking to use the microphone. Click Allow in the pop-up near the address bar. No pop-up? Click the microphone icon in the address bar.',
    micErrorHint: 'The microphone could not start. You can type your explanation instead.',
    /** Noise gate: frames quieter than the threshold are sent as silence (see lib/audio/noiseGate.js). RMS values, 0-1. */
    gate: {
      enabled: true,
      gateQuiet: 0.012, // normal speech is well above this; fan / room hiss is below
      gateWhileAiSpeaks: 0.035, // while the student speaks: only the learner clearly talking over it opens the gate
      gateHangoverMs: 700, // keep sending this long after the last loud frame so word endings are not cut
      gatePreRollFrames: 4, // 4 x 64 ms of audio kept so the first syllable survives
    },
    echoNote: 'Speaking: echo guard is on, so your mic is paused until the student finishes.',
  },

  storage: { themeKey: 'tib-theme', nameKey: 'tib-name', echoGuardKey: 'tib-echoguard', micKey: 'tib-mic', adminTokenKey: 'mentora-admin-token' },

  limits: { nameMaxChars: 60 },

  visual: {
    maxPoints: 6, // weak concepts sent along so the picture emphasises them
    errorText: 'Could not create the picture. Please try again.',
  },

  copy: {
    savedNote: 'Your report was saved for your faculty.',
  },

  logging: { enabled: true },

  ui: {
    toastMs: 2600,
    ideas: [
      'How photosynthesis works',
      'Why the sky is blue',
      'What is a derivative?',
      'How vaccines work',
      'Causes of World War I',
      'How recursion works',
      'Supply and demand',
    ],
  },

  personas: [
    { id: 'kid', name: 'Payel', role: 'Curious kid', blurb: 'Keeps asking “but why?”' },
    { id: 'peer', name: 'Debojit', role: 'Classmate', blurb: 'Missed the lecture, needs it clear' },
    { id: 'skeptic', name: 'Ravi', role: 'Skeptic', blurb: 'Spots every hand-wave' },
  ],
  defaultPersona: 'peer',

  languages: [
    'English', 'Hindi', 'Bengali', 'Malayalam', 'Kannada',
    'Tamil', 'Telugu', 'Marathi', 'Spanish', 'French', 'German', 'Portuguese', 'Arabic', 'Japanese', 'Korean', 'Indonesian', 'Swahili',
  ],
  defaultLanguage: 'English',

  statuses: {
    solid: { label: 'Solid', icon: 'check' },
    shaky: { label: 'Shaky', icon: 'alert' },
    wrong: { label: 'Wrong', icon: 'x' },
    missing: { label: 'Not covered', icon: 'dash' },
  },
  /** Display order of statuses: problems first. */
  statusOrder: ['wrong', 'shaky', 'missing', 'solid'],
});
