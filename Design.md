# Mentora: Design

**Mentora, Teach to Understand.** (working title: Teach-It-Back)

Learn by teaching. A student explains a topic **out loud** to an AI "student" (Gemini Live) that asks the
questions real students ask. When they finish, a multi-model pipeline (Gemini Decision 1, then Gemini 4)
produces a **knowledge-gap report**: what is solid, shaky, wrong or missing, with evidence quoted from the
student's own words.

> Built for the Gemini 4 Sprints (Google DeepMind + Google Cloud). Satisfies the mandatory requirements: Google
> ecosystem tools, the Gemini API, and deployable on Google Cloud Run. This file documents every feature; keep it
> up to date when features change (project guideline).

## 1. Who it is for and the problem

*Specific user:* a student (school or university) preparing for an exam who "reads the notes and feels like they
know it" but cannot explain it. Teaching exposes the gaps (the Feynman technique), but teaching a real person
is not always possible and a human rarely knows exactly what to probe. Mentora is a patient student who
never gives the answer, in 17 languages (English, Hindi, Bengali, Malayalam and Kannada first, then Tamil, Telugu, Marathi, Spanish, French, German, Portuguese, Arabic, Japanese, Korean, Indonesian, Swahili), with a report at the end.

## 2. User flow

1. **Setup**: enter your name (saved with the session), pick a topic, pick who to teach (Payel the curious girl, Debojit the classmate, Ravi the skeptic), pick a language (17 available).
2. **Session**: talk (or type). The illustrated student reacts: listening, speaking, thinking. Speak at any time to interrupt (barge-in).
3. **Finish**: press "Finish & get report".
4. **Report**: score, concept map (problems first), strengths, misconceptions, what to study next, practice questions, and a transparency note about which models analysed the session.

## 2b. Saved sessions and the admin panel

Every session is saved so faculty can review learning:

- **Saving** (`live/handler.js`, `session/record.js`, `storage/*`): when a learner presses Finish, the record (name, topic, student, language, full transcript, report, duration, status) is saved. If the learner closes the tab early with at least 8 words said, the partial session is saved as `incomplete`. Sessions with almost no speech are not stored. A storage failure never breaks the student's experience.
- **Storage backend** (`config.storage.backend`): `firestore` on Cloud Run (collection `sessions`, authenticated by the service's own identity), or `file` (JSON files in `data/`) for local development.
- **Admin panel** at `/admin` (`client/src/admin/*`, `server/admin/*`): password sign-in, stat cards (sessions, reports, learners, average score), search by name or topic, filters (status, language), sorting, a table that becomes cards on phones, a detail page with the full report and transcript, **Export CSV**, and a two-step **Delete** to remove one learner's data.
- **Admin security**: the password comes only from `ADMIN_PASSWORD` (Secret Manager on Cloud Run); with no password set the admin API answers 503. Login is constant-time compared and rate limited (8 failures per minute per IP). A successful login returns a stateless HMAC-signed token valid for 8 hours (works across Cloud Run instances, dies if the password changes), kept in `sessionStorage`. Every admin endpoint requires it; responses are `no-store`; ids are validated (no path traversal); the CSV neutralises spreadsheet formulas.
- **Privacy**: after the report, learners see "Your report was saved for your faculty". (The note before starting was removed at the owner's request.) Server logs contain session records (names and transcripts), so treat logs as student data too.

## 3. Architecture

```
 Browser (React + Vite)                         Server (Node, Express + ws)                      Google
 ──────────────────────                         ───────────────────────────                      ──────
 mic (16 kHz PCM) ──binary──►  /ws  ──────────► live/handler.js ──► live/session.js ──► Gemini 3.8 Live (v1beta WebSocket)
 speaker (24 kHz PCM) ◄─binary──┘                      │                                       voice + transcriptions
 captions / events  ◄──JSON────                         │ on "end"
                                                        ▼
                                              report/service.js
                                                1. word-count guard
                                                2. Decision 1 gate  ───────────────────────►  gemini-decision-1 (Decisions API, v1beta)
                                                3. Hydrogen | Neon | Carbon  ──────────────►  Interactions API, structured JSON
                                                4. merge calibrated score + meta
```

One container serves the static React build, `/healthz` and the `/ws` WebSocket. Stateless apart from the
per-connection session, so it fits Cloud Run (use `--session-affinity` and a long `--timeout`).

## 4. Features and where they live

### Server (`server/`)

| Feature | File(s) | Notes |
|---|---|---|
| Central configuration (models, voices, personas, thresholds, limits, logging) | `config.js` | Single source of truth. Env vars override defaults. |
| Structured info logging, argument sanitising, `traced()` wrapper | `logger.js` | Every function call logged with parameters; inline data stripped. |
| Gemini clients (stable and `v1beta`) | `genai/client.js` | API key (AI Studio) or Vertex mode. |
| GenAI call logging and audio-frame aggregation | `genai/logging.js` | Full request and response logging, audio summarised per second. |
| Interactions API wrapper (Gemini 4, structured output) | `genai/interactions.js` | Never sends temperature, top-p, top-k, thinking budgets. |
| Decisions API wrapper (Gemini Decision 1) | `genai/decisions.js` | yes/no ("noul"), choice and score questions. |
| Tutor system prompt (the AI is a confused learner) | `live/tutorPrompt.js` | Never explains, one short question at a time. |
| Live voice session (Gemini 3.8 Live) | `live/session.js` | Audio in/out, transcription, interruption, text turns. |
| Browser WebSocket protocol and lifecycle | `live/handler.js` | See section 5. |
| Transcript store | `session/transcript.js` | Merges transcription fragments per speaker. |
| Report prompt | `report/prompt.js` | Judge only the student's words. |
| Report JSON Schema | `report/schema.js` | Structured output contract. |
| Decision 1 gate and model router | `report/gate.js` | On-topic, substance, calibrated score, depth routing. |
| Report orchestration | `report/service.js` | Guard, gate, route, generate, merge. |
| HTTP app (health, static client) | `http/app.js` | |
| Entry point | `index.js` | |

### Client (`client/src/`)

| Feature | File(s) |
|---|---|
| Central config (personas, languages, ideas, statuses, audio rates, logging flag) | `config.js` |
| Info logging and `traced()` | `lib/logger.js` |
| Microphone capture and worklet (PCM16, level meter) | `lib/audio/micCapture.js`, `lib/audio/captureWorklet.js` |
| Gapless AI voice playback and barge-in stop | `lib/audio/pcmPlayer.js` |
| Session WebSocket client | `lib/socket.js` |
| Formatting and report helpers | `lib/format.js` |
| Session orchestration hook (phases, captions, mood, timer, mute, finish) | `hooks/useTeachSession.js` |
| Theme hook (light/dark, persisted) | `hooks/useTheme.js` |
| Setup screen, persona picker | `components/setup/SetupScreen.jsx`, `PersonaPicker.jsx` |
| Illustrated, reactive student characters | `components/student/Student.jsx` |
| Session screen: stage, speech bubble, mic meter, transcript, composer | `components/session/*` |
| Report screen, score, concept cards, lists, analysis note | `components/report/*` |
| Header with Mentora lockup, brand icon (PNG with vector fallback), icon sprite | `components/common/Header.jsx`, `BrandMark.jsx`, `Icon.jsx`, `sprite.js` |
| Design tokens, base, per-feature CSS | `styles/*.css` |

## 5. WebSocket protocol (`/ws?topic=&persona=&language=`)

| Direction | Message |
|---|---|
| Browser to server | binary: mic audio (16 kHz PCM16 mono) |
| | `{"type":"text","text"}` typed explanation |
| | `{"type":"end"}` finish and build the report |
| Server to browser | binary: AI voice (24 kHz PCM16 mono) |
| | `{"type":"ready"}` Live session connected |
| | `{"type":"transcript","role":"user"\|"model","text","final"?}` captions |
| | `{"type":"interrupted"}` student barged in, stop playback |
| | `{"type":"turn_complete"}` |
| | `{"type":"report","report":{…}\|null,"message"?}` |
| | `{"type":"error","message"}` |

## 6. Models and the report pipeline

All identifiers come from the Gemini 4 builder guide and live in `server/config.js`.

| Job | Model | API |
|---|---|---|
| Real-time voice conversation | `gemini-3.8-live` | Live API (**`v1beta`** needed with an API key; stable returns 404, verified) |
| Gate, calibrated score, routing | `gemini-decision-1` | Decisions API (`v1beta`), zero output tokens |
| Report, confident case | `gemini-4-hydrogen` (thinking `medium`) | Interactions API, ~13 s |
| Report, uncertain routing | `gemini-4-neon` (thinking `high`) | Interactions API, ~20 s |
| Report, deep analysis requested | `gemini-4-carbon` (thinking `medium`) | Interactions API, ~40 s |

**Decision 1 questions** (`report/gate.js`): `on_topic` (yes/no), `substance` (yes/no), `level` (0-4 rubric,
its calibrated score becomes the headline score), `depth` (quick | deep | other).

**Routing**: off-topic or too thin: stop, spend nothing. `deep`: Carbon. Routing confidence below
`escalateConfidenceBelow` (0.5; the guide's example is 0.75, lowered because 0.75 always took the slow path on this
subjective question): Neon. Otherwise Hydrogen.

**Graceful degradation**: if the Decisions call fails, the error is logged and the pipeline continues with Neon and
the model-written score. Nothing is mocked.

**Guide compliance**: no custom temperature/top-p/top-k/thinking budgets; no `minimal` thinking level; no manual
context caching; structured output through `response_format` instead of prompting for JSON; no mocked responses;
API key only in `.env` / environment, never logged and never sent to the browser.

### Voices and personas

| Student | Persona | Voice | Gender |
|---|---|---|---|
| Payel | curious 12-year-old girl | `Aoede` | female (the only girl voice) |
| Debojit | friendly classmate (boy) | `Puck` | male |
| Ravi | sharp skeptic (young man) | `Charon` | male, deeper |

Voice gender matches each persona's name and pronouns, as the Live API guidance requires. The system prompt starts with "Your name is X" so the student introduces themselves correctly.

### Voice detection (verified with synthetic speech)

- **Patient turn-taking**: Live's default ends a turn after a very short pause, which made the AI interrupt students who paused to think (verified: a 2.2 s pause produced two interrupting replies). `config.speech` sets start sensitivity HIGH, end sensitivity LOW, 200 ms prefix padding and a 1300 ms silence window (`SPEECH_SILENCE_MS` to tune; it was 2000 ms but that made every reply feel slow). A 1.6 s mid-sentence pause now yields one reply with the whole sentence transcribed.
- **Language codes** (`config.languageCodes`: `en-IN`, `hi-IN`, `bn-IN`, `ml-IN`, `kn-IN`, `ta-IN`, `te-IN`, `mr-IN`, `es-US`, `fr-FR`, `de-DE`, `pt-BR`, `ar-XA`, `ja-JP`, `ko-KR`, `id-ID`, `sw-KE`) are sent as `speechConfig.languageCode` so recognition and speech use the right language. Hindi speech recognition and the greeting in all additional languages (Kannada included) were verified.
- **Browser capture hardening**: the audio worklet resamples to 16 kHz when the browser will not run a 16 kHz context, sends 64 ms frames, the context is resumed if suspended, auto gain control is on, muting sends `audio_end` to flush the turn, and a hint ("I can't hear you") appears after 8 s without sound while the mic is on.
- **Microphone choice**: if the browser's default microphone is a Bluetooth headset (the OS then drops it to low-quality "hands-free" mode, hurting recognition and playback) and the computer has a built-in mic, the built-in one is used. A **Microphone** dropdown lets the learner switch any time; the choice is remembered. Found on the author's own MacBook: default input was Bluetooth earbuds.
- **Recognition accuracy (found with the author's real recordings)**: Live's input transcription auto-detects the language, and accented or partial English was once written as Spanish ("la oficina de mí? No."). The server now passes `inputAudioTranscription.languageCodes` (e.g. `en-IN`) and `customVocabulary` (the topic's words), and the tutor prompt states the learner's language/accent and tells the student to ask for a repeat instead of guessing.
- **Echo guard (opt-in, off by default)**: the mic streams continuously so nothing the learner says is lost and they can interrupt ("Speak any time to interrupt"). An earlier always-on guard dropped speech said over the student, leaving Gemini a cut-off fragment to guess from. If speakers echo into the mic, the learner turns **Echo guard** on (mic pauses while the student speaks) or uses headphones.
- **Muted is obvious**: when the mic is muted the stage says so, so it cannot silently stop sending audio.
- **Capture robustness**: the audio graph tries a 16 kHz context and falls back to the native rate when the browser refuses (Firefox/Safari); the worklet node reaches the output through a gain of 0 (Safari); startup errors are shown (never silent); a stall detector warns after 3 s without frames; the permission prompt wait ends after 30 s with typing as the fallback.

## 7. Logging (project guideline)

- Server: every function is wrapped with `traced()` and logs `CALL name {args}` at INFO. Every GenAI call logs its
  full request (model, prompt, config) and response (output, usage). Objects with `data` + `mimeType` have `data`
  replaced by `<inline data stripped>`. Heavy objects (sockets, clients) are replaced by their class name.
- High-frequency audio frames are **aggregated** into one summary line per second per direction instead of one line
  per frame. Set `LOG_AUDIO_FRAMES=true` to log every frame.
- Client: same `traced()`/`info()` in the browser console (`config.logging.enabled`). Hooks, libs and handlers are
  traced; React component render functions are intentionally not (they run on every state change).

## 8. UX and accessibility

- **Brand**: Mentora, tagline "Teach to Understand." Colours come from the icon (deep indigo background, violet-to-blue accents); the dark theme is the default so the logo is clearly visible. Put the supplied artwork in `client/public/brand/icon.png` (and optionally `logo.png`); until then an inline vector version of the mark is shown. The wordmark is live text so it is always sharp.

- Distinct visual direction: flat, outlined, hard shadows, one friendly typeface (Rubik), a coloured stage per character. The student is an illustrated person who reacts (blinks, talks, looks puzzled), not a glowing orb.
- Light and dark themes with tokenised, separately tuned colours; follows the OS by default, persisted.
- Keyboard: skip link, visible focus rings, radio-group persona picker, labelled inputs, 44 px minimum targets.
- Screen readers: `role="log"` transcript, `role="status"` speech bubble and toast, `role="alert"` errors, `role="timer"`.
- Status never relies on colour alone: icon + text + colour; "not covered" uses a dashed edge.
- `prefers-reduced-motion` disables animation.
- Mobile first; stacked layout below 960 px.
- Typing fallback if the microphone is denied or missing (verified in the preview pane, where the mic is blocked).

## 8b. Release QA (desktop and mobile)

Before submission the live site was checked on desktop (1440), laptop (1024), tablet (768), phone (375) and small phone (320) with an automatic audit (horizontal overflow, 44 px touch targets, text size, broken images, console errors, WCAG contrast in both themes) plus functional tests of every screen. Findings that were fixed:

- **Page wider than a small phone**: grid columns could not shrink, so on a 320 px phone the report pushed the page to 336 px. All grid tracks are now `minmax(0, 1fr)` and long text wraps.
- **Page jumped away from the student**: the transcript used `scrollIntoView`, which also scrolls the whole page, so on a phone each new message pulled the learner down to the transcript. It now scrolls only its own box, and every new screen starts at the top.
- **Silent connection failures**: if the server was unreachable or the connection dropped, the learner saw endless loading dots. Now a clear message, disabled controls and a "Back to start" button appear.
- **Contrast**: the dark-theme primary button was 4.35:1; it is now dark text on light violet (about 6.5:1).
- **Copy study plan** has a fallback for browsers that block the modern clipboard API; the copied text starts with "Mentora report".
- **Touch targets/text**: the theme button can no longer be squeezed below 44 px; the smallest labels went from 12 px to 13 px; the dashed "Not covered" card edge is now solid (status is also shown by icon and text).
- Backend: 30 checks on the live site (3 students, 17 languages, typed turns, short and off-topic sessions, full report, hostile inputs, 5 simultaneous sessions) and 16 admin security checks (forged/expired tokens, path traversal, CSV formula injection, brute-force lockout, delete) all pass.

## 9. Configuration

Server env vars: `GEMINI_API_KEY`, `PORT`, `LIVE_MODEL`, `DECISIONS_MODEL`, `REPORT_MODEL_QUICK`, `REPORT_MODEL_FAST`,
`REPORT_MODEL_DEEP`, `VOICE_KID`, `VOICE_PEER`, `VOICE_SKEPTIC`, `LOG_AUDIO_FRAMES`, and for Vertex mode
`GOOGLE_GENAI_USE_VERTEXAI`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`.

## 10. Known limitations

- Voice input/output through the browser microphone was not verifiable in the preview pane (microphone blocked); the Live voice
  stream (audio bytes, transcripts, barge-in events) was verified server-side and typed conversation was verified in the browser.
- Cloud Run deployment is documented in the README but not executed from this machine (`gcloud` not installed).
- Vertex mode (service-account auth) is wired but not verified for the Decisions API.
- The report is a learning aid, not a grade: the UI shows the score confidence so people judge how much to trust it.

## 8c. Noise gate (stray answers and voice overlap)

Problem reported in testing: sometimes the student answered words the learner never said (room noise or the student's own voice leaking from laptop speakers back into the mic), and sometimes the student's voice overlapped the learner's.

Fix: `client/src/lib/audio/noiseGate.js`. Each 64 ms mic frame is sent as-is only when its loudness is above a threshold (`CONFIG.audio.gate`); otherwise a same-length frame of silence is sent, so Gemini's voice-activity detection keeps a continuous stream and still detects the end of a turn. While the student is speaking (and 450 ms after), a higher threshold is used so only the learner clearly talking over it counts as an interruption. A 700 ms hang-over and a 4-frame pre-roll keep word endings and first syllables. Headphones remain the most reliable fix; the gate cannot remove loud echo.

## 8d. Visual study aid (picture on the report page)

Idea: after the report, the learner can see the topic as a picture. The report page ends with a "See it as a picture" card; the button calls `POST /api/visual` (`server/visual/`), which asks the Gemini image model (`config.models.visual`, default `gemini-3.1-flash-image`, env `VISUAL_MODEL`) to draw ONE simple whiteboard-style diagram of the topic, including the concepts the report found wrong, missing or shaky.

- It is on demand and separate from the report, so a slow or failed image never delays the report (about 10 s; errors show a friendly message and "Try again").
- Prompt (`server/visual/prompt.js`): one uncluttered diagram, at most 5 labelled boxes of 1-3 words, correct spelling, white space, labels in the learner's language. A first, busier prompt produced duplicated halves and misspelled labels, which is why the prompt is strict.
- Protection: 20 kB body limit, 6 pictures per minute per IP, 60 s timeout. Settings live in `config.visual`.
- Client: `client/src/components/report/VisualAid.jsx` and `lib/visualApi.js`; the picture can be saved as an image or redrawn.
- Logged like every GenAI call (model, prompt, usage; image bytes stripped).

Speed (added after testing): measured per picture with the same prompt: gemini-3.1-flash-lite-image about 4 s but with typos and stray text; gemini-3.1-flash-image about 7 s and clean; gemini-nano-banana-2.1 about 18 s. We keep the clean `gemini-3.1-flash-image` (switch with VISUAL_MODEL) and hide the wait instead: the picture starts drawing automatically as soon as the report appears, 16:9 at 1K (512 is not supported by these models).
