#!/usr/bin/env bash
# Mentora: one-time cloud setup + deploy. Run it in Google Cloud Shell from the app folder:
#   bash deploy/cloudshell-deploy.sh
#
# What it does (safe to run again):
#   1. enables the needed Google Cloud APIs,
#   2. creates the Firestore database where learning sessions are stored (if missing),
#   3. lets the Cloud Run service account use Firestore and the secrets,
#   4. asks YOU for the admin password (typed hidden, stored only in Secret Manager),
#   5. deploys the app to Cloud Run with Firestore storage and the admin panel enabled.
# It expects the Gemini key to already exist as the secret "gemini-api-key".
set -euo pipefail

PROJECT="$(gcloud config get-value project 2>/dev/null)"
REGION="us-central1"
PN="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
SA="${PN}-compute@developer.gserviceaccount.com"
echo "Project: $PROJECT  Region: $REGION"

echo "== 1/5 Enabling APIs"
gcloud services enable firestore.googleapis.com secretmanager.googleapis.com run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

echo "== 2/5 Firestore database"
if gcloud firestore databases describe --database='(default)' >/dev/null 2>&1; then
  echo "Firestore database already exists"
else
  gcloud firestore databases create --location="$REGION" --type=firestore-native
fi

echo "== 3/5 Permissions for the app (service account $SA)"
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role=roles/datastore.user --condition=None --quiet >/dev/null || echo WARNING-no-permission-to-grant-Firestore-role-continuing

echo "== 4/5 Admin password"
if gcloud secrets describe admin-password >/dev/null 2>&1; then
  echo "Secret admin-password already exists (keeping it)"
else
  read -rsp "Choose the ADMIN password for /admin (typed hidden, at least 8 characters): " ADMIN_PW
  echo
  if [ "${#ADMIN_PW}" -lt 8 ]; then echo "Too short. Run the script again." >&2; exit 1; fi
  printf %s "$ADMIN_PW" | gcloud secrets create admin-password --data-file=- --replication-policy=automatic
  unset ADMIN_PW
fi
gcloud secrets add-iam-policy-binding admin-password --member="serviceAccount:$SA" --role=roles/secretmanager.secretAccessor --quiet >/dev/null

echo "== 5/5 Deploying to Cloud Run (takes a few minutes)"
gcloud run deploy teach-it-back --source . --region "$REGION" --allow-unauthenticated \
  --timeout 3600 --session-affinity \
  --set-env-vars STORE_BACKEND=firestore \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest,ADMIN_PASSWORD=admin-password:latest --quiet

echo "DONE. Admin panel: <your service URL>/admin"
