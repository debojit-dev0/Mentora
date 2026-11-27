# Mentora

**Teach to Understand.** (working title: Teach-It-Back)

Learn by teaching. Explain a topic out loud to an AI student (Gemini 3.8 Live) that asks the questions real students ask,
then get a knowledge-gap report from Gemini Decision 1 + Gemini 4 (Hydrogen / Neon / Carbon).

Stack: **React (Vite)** frontend, **Express + ws** backend, Google GenAI SDK. See [Design.md](Design.md) for every feature,
the architecture, the protocol and the guidelines followed.

## Run locally

```bash
cd teach-it-back-app
cp .env.example .env        # then put your key in .env (get one at https://aistudio.google.com/apikey)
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

## Deploy to Google Cloud Run

Cloud Run supports WebSockets. Store the key in Secret Manager rather than in an env var or image.

```bash
gcloud run deploy teach-it-back --source . --region us-central1 --allow-unauthenticated \
  --timeout 3600 --session-affinity \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```

## Saved sessions and admin panel

Each session is saved (name, topic, transcript, report) and shown at `/admin` after signing in with the admin password.
Locally it saves JSON files in `data/` (set `ADMIN_PASSWORD=choose-one npm start`, then open http://localhost:8080/admin).

On Cloud Run use Firestore. In Cloud Shell, from the app folder, run `bash deploy/cloudshell-deploy.sh` (enables APIs, creates Firestore, grants access, asks you for the admin password, deploys). The same steps by hand:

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

## Configuration

All models, voices, thresholds and limits are in [server/config.js](server/config.js) (server) and
[client/src/config.js](client/src/config.js) (client). Environment variables override the server defaults.

## Logs

Every function call and every GenAI request/response is logged at INFO (inline audio data stripped). Audio frames are summarised once a
second; set `LOG_AUDIO_FRAMES=true` to log each frame.

## Deployed instance

Cloud Run service `teach-it-back` (us-central1) in project `geminisprints26blr-3851`:
https://teach-it-back-492479127795.us-central1.run.app

Note: Cloud Run reserves `/healthz` on `*.run.app` URLs (Google's front end answers 404), so the app's `/healthz` route only works locally. To redeploy after changes, re-upload the source to Cloud Shell and run the `gcloud run deploy ... --source .` command above; the `gemini-api-key` secret is already in place (paste the key once when creating a new secret version).

## Brand assets

Put the Mentora icon at `client/public/brand/icon.png` (and the horizontal logo at `client/public/brand/logo.png`), then `npm run build`. Without the files the app shows a vector version of the same mark.
