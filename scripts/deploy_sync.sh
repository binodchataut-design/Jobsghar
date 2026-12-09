#!/usr/bin/env bash
set -euo pipefail

echo "=== JobsGhar One-Command Deploy & GitHub Sync ==="

# 1. Sanity check firestore.rules exists and starts with rules_version = '2'
if [ ! -f "firestore.rules" ] || ! grep -q "rules_version = '2'" firestore.rules; then
  echo "ERROR: firestore.rules missing or invalid."
  exit 1
fi

# 2. Deploy Firestore rules via Firebase CLI
echo "[1/3] Deploying firestore.rules to Firebase..."
if command -v firebase >/dev/null 2>&1; then
  firebase deploy --only firestore:rules
else
  npx --yes firebase-tools deploy --only firestore:rules
fi

# 3. Type check & link audit before pushing
echo "[2/3] Running TypeScript lint..."
npm run lint

# 4. Stage, commit (if there are changes), and push to origin main
echo "[3/3] Syncing repository to GitHub (origin main)..."
git add -A
if ! git diff --cached --quiet; then
  git commit -m "chore: update agents, review queue, and firestore rules"
else
  echo "No new local file changes to commit."
fi
git push origin main

echo "=== Done! Firestore rules deployed and GitHub main updated. ==="
