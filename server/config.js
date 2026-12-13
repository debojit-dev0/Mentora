/**
 * CENTRALIZED SERVER CONFIGURATION
 * ================================
 *
 * Every tunable value of the Teach-It-Back server lives in this single file so
 * that nothing is hard-coded elsewhere. If you want to change a model, a voice,
 * a limit, a log setting or the wording of a persona, this is the only place
 * you need to touch.
 *
 * What is configured here
 * -----------------------
 *  - server:   HTTP port and the location of the built React client.
 *  - auth:     How we talk to Google's Gemini services. Two modes exist:
 *                1. AI Studio / API key  (local development)  -> GEMINI_API_KEY
 *                2. Vertex AI + service account (Cloud Run)   -> GOOGLE_GENAI_USE_VERTEXAI=true,
 *                   GOOGLE_CLOUD_PROJECT, GOOGLE_CLOUD_LOCATION. No key is stored.
 *  - models:   Every Gemini model id used by the app, taken from the Gemini 4 builder guide:
 *              gemini-3.8-live (voice), gemini-decision-1 (gating/scoring),
 *              gemini-4-hydrogen (quick report), gemini-4-neon (more careful report) and
 *              gemini-4-carbon (deep report).
 *  - thinking: Thinking level per model. NOTE: the guide forbids custom temperature,
 *              top-p, top-k or thinking budgets on Gemini 4 models, so none exist here.
 *  - voices:   Which prebuilt Gemini voice each student persona speaks with.
 *  - personas: The description injected in the system prompt for each persona.
 *  - report:   Report gating and routing (minimum speech, Decision 1 thresholds, escalation
 *              confidence, the understanding rubric).
 *  - storage:  Where learning sessions are saved (Firestore on Cloud Run, JSON files locally).
 *  - admin:    Admin panel settings (password from the environment, token lifetime, login rate limit).
 *  - limits:   Input size limits for the values coming from the browser.
 *  - logging:  How verbose the info logs are for audio frames (see logger.js).
 *
 * Use cases
 * ---------
 *  - Switching models when Google retires one: set LIVE_MODEL / REPORT_MODEL env vars
 *    (or change the defaults below).
 *  - Deploying to Cloud Run: set the Vertex environment variables, no code change.
 *  - Adding a new persona: add an entry in `personas` and `voices`, and the same id
 *    in the client config (client/src/config.js).
 *
 * All values can be overridden through environment variables; defaults are below.
 */
import 'dotenv/config';

const env = process.env;

/** @type {boolean} True when Vertex AI (service account auth) should be used instead of an API key. */
const useVertex = ['1', 'true'].includes((env.GOOGLE_GENAI_USE_VERTEXAI || '').toLowerCase());

const config = Object.freeze({
  server: {
    port: Number(env.PORT) || 8080,
    /** Folder holding the built React app, relative to server/http/app.js. */
    clientDistRelative: '../../client/dist',
    /** WebSocket path the browser connects to. */
    wsPath: '/ws',
    /**
     * Number of proxies in front of the app (Cloud Run's front end = 1). req.ip, used by the admin
     * login and visual rate limits, is read from X-Forwarded-For counting this many hops from the
     * right. `true` would trust every entry, including one the client sends itself.
     */
    trustProxyHops: env.TRUST_PROXY_HOPS === undefined ? 1 : Number(env.TRUST_PROXY_HOPS),
    /**
     * Largest WebSocket message accepted, in bytes. The browser sends ~2 KB audio frames and small JSON
     * messages; without a limit `ws` accepts up to 100 MB per message, held in memory.
     */
    wsMaxPayloadBytes: 1024 * 1024,
  },

  auth: {
    useVertex,
    apiKey: env.GEMINI_API_KEY,
    project: env.GOOGLE_CLOUD_PROJECT,
    location: env.GOOGLE_CLOUD_LOCATION || 'us-central1',
  },

  /**
   * Verified model identifiers from the Gemini 4 hackathon builder guide. Keep ALL model
   * strings here so no teammate guesses a retired name.
   */
  models: {
    /** Real-time voice (and vision) model for the live conversation with the AI student. */
    live: env.LIVE_MODEL || 'gemini-3.8-live',
    /** Gemini Decision 1: calibrated gating / routing / rubric scoring (Decisions API, v1beta). */
    decisions: env.DECISIONS_MODEL || 'gemini-decision-1',
    /** Gemini 4 Hydrogen: fast daily workhorse (~13 s), writes the report when Decision 1 is confident. */
    reportQuick: env.REPORT_MODEL_QUICK || 'gemini-4-hydrogen',
    /** Gemini 4 Neon: fast frontier reasoning (~20 s), used when Decision 1 is unsure about the routing. */
    reportFast: env.REPORT_MODEL_FAST || 'gemini-4-neon',
    /** Gemini 4 Carbon: deepest reasoning, used when Decision 1 asks for depth or is unsure. */
    reportDeep: env.REPORT_MODEL_DEEP || 'gemini-4-carbon',
    /** Image model that draws the "visual study aid" on the report page (generateContent, IMAGE output). */
    visual: env.VISUAL_MODEL || 'gemini-3.1-flash-image',
  },

  /** Visual study aid (server/visual): the picture generated from the report to help the learner study. */
  visual: {
    maxPoints: 6, // study points (weak concepts) sent to the image model
    pointMaxChars: 120,
    maxBodyBytes: '20kb',
    ratePerMinute: 6, // image requests per IP per minute (protects the API quota)
    timeoutMs: 60000,
    /** Output size/shape sent to the image model: 1K 16:9 keeps the picture sharp but quick (512 is not supported). */
    image: { aspectRatio: '16:9', imageSize: '1K' },
  },

  /**
   * Thinking levels per model (guide: Neon/Hydrogen default "high"; Carbon/Argon default
   * "medium"; never pass "minimal" to Neon or Hydrogen).
   */
  thinking: {
    /** Hydrogen when Decision 1 is confident the analysis is straightforward (guide: "medium" for lower latency). */
    reportQuick: 'medium',
    /** Neon when Decision 1 is unsure about the routing (guide default level). */
    reportFast: 'high',
    /** Carbon, only when Decision 1 asks for deep analysis. */
    reportDeep: 'medium',
  },

  /** API versions: Interactions use stable; Decisions, Live (with an API key) and Managed Agents need v1beta. */
  apiVersions: { stable: undefined, beta: 'v1beta' },

  /**
   * Prebuilt Gemini voice per persona id. Voice gender must match the persona's name and pronouns
   * (Live API guidance): Payel is a girl (Aoede = female); Debojit and Ravi are boys (Puck and Charon = male).
   */
  voices: {
    kid: env.VOICE_KID || 'Aoede', // Payel: the ONLY girl voice (Aoede is a female prebuilt voice)
    peer: env.VOICE_PEER || 'Puck', // Debojit: boy voice #1 (male prebuilt voice)
    skeptic: env.VOICE_SKEPTIC || 'Charon', // Ravi: boy voice #2, deeper than Puck (male prebuilt voice)
  },

  /** First name each persona introduces itself with (must match client/src/config.js). */
  names: { kid: 'Payel', peer: 'Debojit', skeptic: 'Ravi' },

  /** Persona descriptions inserted in the tutor system prompt ("You are ..."). */
  personas: {
    kid: 'a curious 12-year-old girl who knows nothing about the topic and asks simple "but why?" questions',
    peer: 'a friendly boy in the student\'s class who missed the lecture and wants to understand it well enough to pass the exam',
    skeptic: 'a polite but sharp young man who is a skeptic and hunts for hand-waving, vague wording and unsupported claims',
  },
  defaultPersona: 'peer',

  /**
   * Voice-activity detection tuning (Gemini Live automatic activity detection). Live's default ends
   * the student's turn after a very short pause (END_SENSITIVITY_HIGH), which made the AI interrupt
   * students while they paused to think. These values make it patient.
   */
  speech: {
    startSensitivity: 'START_SENSITIVITY_HIGH', // pick up quiet or hesitant starts
    endSensitivity: 'END_SENSITIVITY_LOW', // do not decide the student is done too early
    prefixPaddingMs: 200, // keep the first syllable
    maxVocabularyPhrases: 8, // custom vocabulary (topic words) given to the speech recognizer
    silenceDurationMs: Number(env.SPEECH_SILENCE_MS) || 1300, // silence needed before the turn ends (longer = more patient, slower replies)
  },

  /** BCP-47 language codes passed to Live so recognition and speech use the right language. */
  languageCodes: {
    English: 'en-IN', Hindi: 'hi-IN', Bengali: 'bn-IN', Malayalam: 'ml-IN', Kannada: 'kn-IN',
    Tamil: 'ta-IN', Telugu: 'te-IN', Marathi: 'mr-IN', Spanish: 'es-US', French: 'fr-FR', German: 'de-DE',
    Portuguese: 'pt-BR', Arabic: 'ar-XA', Japanese: 'ja-JP', Korean: 'ko-KR', Indonesian: 'id-ID', Swahili: 'sw-KE',
  },

  audio: {
    /** Format of the microphone audio the browser streams to us (and we forward to Gemini). */
    inputMimeType: 'audio/pcm;rate=16000',
    /** Text sent to make the AI student speak first. */
    kickoffText: 'Please begin.',
  },

  report: {
    /** Below this many spoken/typed words by the student we do not call any model. */
    minStudentWords: 8,
    tooShortMessage: "You didn't say enough to analyse yet. Try teaching for a bit longer!",
    offTopicMessage: "That didn't sound like an explanation of your topic. Try again and explain it in your own words.",
    /** Allowed status values for each concept in the report. */
    statuses: ['solid', 'shaky', 'missing', 'wrong'],
    /** Gate thresholds applied to Decision 1 yes/no probabilities. */
    minOnTopic: 0.5,
    minSubstance: 0.5,
    /**
     * Routing confidence below this value escalates from Hydrogen to Neon at "high" thinking. The guide's example threshold is 0.75, but Decision 1's routing confidence on
     * this subjective question is typically ~0.65, so 0.75 would always take the slow path;
     * 0.5 keeps the escalation for genuinely uncertain cases.
     */
    escalateConfidenceBelow: 0.5,
    /** Ordered rubric (index = level) Decision 1 scores the explanation against. */
    understandingRubric: [
      'No real explanation, or mostly wrong.',
      'Fragmentary: a few correct words, no mechanism.',
      'Partial: main idea right but key steps or reasons missing.',
      'Mostly complete: correct mechanism, minor gaps or imprecision.',
      'Complete and accurate: mechanism, example and edge cases explained.',
    ],
  },

  /**
   * Where finished (and abandoned) sessions are saved so faculty can review them in the admin panel.
   * Backends: "firestore" (Google Cloud, used on Cloud Run) or "file" (JSON files, for local dev).
   */
  storage: {
    enabled: env.STORE_SESSIONS !== 'false',
    backend: env.STORE_BACKEND || 'file',
    collection: env.STORE_COLLECTION || 'sessions',
    fileDir: env.STORE_DIR || 'data',
  },

  /**
   * Admin panel (/admin). Disabled unless ADMIN_PASSWORD is set. On Cloud Run the password comes
   * from Secret Manager; it is never written in code, logs or the browser bundle.
   */
  admin: {
    password: env.ADMIN_PASSWORD || '',
    tokenTtlMs: 8 * 60 * 60 * 1000, // admin login lasts 8 hours
    loginMaxAttempts: 8, // failed logins allowed per IP per window
    loginWindowMs: 60 * 1000,
    maxSessionsListed: 500,
  },

  limits: {
    nameMaxChars: 60,
    defaultName: 'Anonymous',
    topicMaxChars: 200,
    languageMaxChars: 40,
    defaultTopic: 'a topic of your choice',
    defaultLanguage: 'English',
  },

  logging: {
    /** When true every single audio frame is logged (very noisy). Default: summarised once per interval. */
    logAudioFrames: env.LOG_AUDIO_FRAMES === 'true',
    audioSummaryIntervalMs: 1000,
  },
});

export default config;
