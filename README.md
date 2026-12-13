# Mentora: learn by teaching an AI student

**Teach to Understand.** Explain a topic out loud to a live AI student that asks the questions real students
ask, then get a **knowledge-gap report** showing what you understand, what is shaky and what to study next.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-WebSockets-000000?logo=express&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?logo=googlegemini&logoColor=white)
![Cloud Run](https://img.shields.io/badge/Google%20Cloud-Run-4285F4?logo=googlecloud&logoColor=white)

![Mentora: Teach to Understand](client/public/brand/og-image.png)

Mentora is an AI learning app built on the **Feynman technique**: you only really understand something when you
can teach it. Instead of re-reading notes, you teach a patient AI student by voice (or by typing). The student
never gives you the answer; it asks follow-up questions, gets confused when you skip a step and pushes back when
something sounds wrong. When you finish, Gemini analyses the conversation and shows you the gaps in your
understanding, with evidence quoted from your own words.

Built for the Gemini 4 Sprints (Google DeepMind + Google Cloud).

## Features

- **Voice conversation with an AI student** (Gemini Live API): real-time speech, captions and barge-in (speak
  any time to interrupt). Typing works too.
- **Three student personas**: Payel, a curious 12-year-old; Debojit, a friendly classmate; Ravi, a sharp skeptic.
- **17 languages**, including English, Hindi, Bengali, Malayalam, Kannada, Tamil, Telugu, Marathi, Spanish,
  French, German, Portuguese, Arabic, Japanese, Korean, Indonesian and Swahili.
- **Knowledge-gap report**: a calibrated understanding score, a concept map (solid, shaky, wrong, missing),
  strengths, misconceptions, what to study next and practice questions.
- **Visual study aid**: a diagram generated from your report to help you revise.
- **Admin panel** for teachers at `/admin`: saved sessions, search and filters, full transcripts and reports,
  CSV export and deletion of a learner's data.

## How it works

1. **Set up**: enter your name, pick a topic, a student and a language.
2. **Teach**: explain the topic out loud. The illustrated student listens, thinks and asks questions.
3. **Finish**: press "Finish & get report".
4. **Review**: Gemini Decision 1 checks the session and scores it, then a Gemini 4 model (Hydrogen, Neon or
   Carbon, depending on the case) writes the report.

Every feature, the architecture, the WebSocket protocol and the model pipeline are documented in
[Design.md](Design.md).

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React 18, Vite, Web Audio (AudioWorklet microphone capture and playback) |
| Backend | Node.js 20+, Express, WebSockets (`ws`) |
| AI | Google GenAI SDK: Gemini Live API, Gemini Decision 1, Gemini 4, Gemini image model |
| Storage | Firestore on Cloud Run, JSON files locally |
| Hosting | Google Cloud Run (Docker) |

## Getting started

Requirements: Node.js 20 or newer and a Gemini API key ([get one in Google AI Studio](https://aistudio.google.com/apikey)).

```bash
git clone https://github.com/debojit-dev0/Mentora.git
cd Mentora
cp .env.example .env        # then put your GEMINI_API_KEY in .env
npm install
npm run build               # builds the React client into client/dist
npm start                   # http://localhost:8080
```

Use headphones so the AI does not hear itself. Allow the microphone when asked, or type instead.

Development with hot reload (two terminals):

```bash
npm run dev:server          # API + WebSocket on :8080
npm run dev:client          # Vite on :5173, proxies /ws to :8080
```

## Configuration

Models, voices, thresholds and limits live in [server/config.js](server/config.js) (server) and
[client/src/config.js](client/src/config.js) (client). Environment variables (see [.env.example](.env.example))
override the server defaults:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini API key (required unless you use Vertex AI). |
| `GOOGLE_GENAI_USE_VERTEXAI`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION` | Use Vertex AI instead of an API key. |
| `ADMIN_PASSWORD` | Enables the admin panel at `/admin`. Without it the admin API is disabled. |
| `STORE_BACKEND` | `file` (default, JSON files in `data/`) or `firestore`. |
| `STORE_SESSIONS` | Set to `false` to stop saving sessions. |
| `PORT` | HTTP port (default `8080`). |
| `TRUST_PROXY_HOPS` | Proxies in front of the app, used to find the client IP for rate limits (default `1`, Cloud Run). |
| `LIVE_MODEL`, `DECISIONS_MODEL`, `REPORT_MODEL_QUICK`, `REPORT_MODEL_FAST`, `REPORT_MODEL_DEEP`, `VISUAL_MODEL` | Override the model names. |
| `VOICE_KID`, `VOICE_PEER`, `VOICE_SKEPTIC` | Override the student voices. |
| `SPEECH_SILENCE_MS` | Silence (ms) before the student answers. |
| `LOG_AUDIO_FRAMES` | Set to `true` to log every audio frame. |

### Search engines and link previews

Set `SITE_URL` to the public address of your deployment when building the client, for example in
`client/.env.production`:

```bash
SITE_URL=https://your-mentora-domain.example
```

The build then adds the canonical URL, absolute link-preview tags (Open Graph and X) and a `sitemap.xml`.
`robots.txt` is always generated and keeps `/admin` and `/api` out of search results.

## Deploy to Google Cloud Run

Cloud Run supports WebSockets. Store the key in Secret Manager rather than in an env var or image.

```bash
gcloud run deploy teach-it-back --source . --region us-central1 --allow-unauthenticated \
  --timeout 3600 --session-affinity \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```

Note: Cloud Run reserves `/healthz` on `*.run.app` URLs (Google's front end answers 404), so the app's `/healthz`
route only works locally.

## Saved sessions and admin panel

Each session is saved (name, topic, transcript, report) and shown at `/admin` after signing in with the admin
password. Locally it saves JSON files in `data/` (set `ADMIN_PASSWORD=choose-one npm start`, then open
http://localhost:8080/admin).

On Cloud Run use Firestore. In Cloud Shell, from the app folder, run `bash deploy/cloudshell-deploy.sh` (enables
APIs, creates Firestore, grants access, asks you for the admin password, deploys). The same steps by hand:

```bash
gcloud services enable firestore.googleapis.com
gcloud firestore databases create --location=us-central1
PN=$(gcloud projects describe $(gcloud config get-value project) --format='value(projectNumber)')
gcloud projects add-iam-policy-binding $(gcloud config get-value project) --member="serviceAccount:${PN}-compute@developer.gserviceaccount.com" --role=roles/datastore.user
# create the admin password secret (you type it; hidden):
read -rsp 'Admin password: ' P; echo; printf %s "$P" | gcloud secrets create admin-password --data-file=-; unset P
gcloud secrets add-iam-policy-binding admin-password --member="serviceAccount:${PN}-compute@developer.gserviceaccount.com" --role=roles/secretmanager.secretAccessor
gcloud run deploy teach-it-back --source . --region us-central1 --allow-unauthenticated --timeout 3600 --session-affinity \
  --set-env-vars STORE_BACKEND=firestore --set-secrets GEMINI_API_KEY=gemini-api-key:latest,ADMIN_PASSWORD=admin-password:latest
```

## Logs

Every function call and every GenAI request/response is logged at INFO (inline audio data stripped). Audio frames
are summarised once a second; set `LOG_AUDIO_FRAMES=true` to log each frame. Logs contain session records (names
and transcripts), so treat them as student data.

## Brand assets

The Mentora icon is at `client/public/brand/icon.png` and the horizontal logo at `client/public/brand/logo.png`.
Without the files the app shows a vector version of the same mark.

## License

[MIT](LICENSE) © Debojit Guchhait
