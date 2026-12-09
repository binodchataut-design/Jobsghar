$ErrorActionPreference = "Stop"

Write-Host "=== JobsGhar One-Command Deploy & GitHub Sync ===" -ForegroundColor Cyan

# 1. Validate firestore.rules exists
if (-not (Test-Path "firestore.rules") -or -not (Select-String -Path "firestore.rules" -Pattern "rules_version = '2'" -Quiet)) {
    Write-Error "firestore.rules is missing or invalid."
    exit 1
}

# 2. Deploy Firestore rules via Firebase CLI
Write-Host "[1/3] Deploying firestore.rules to Firebase..." -ForegroundColor Yellow
if (Get-Command firebase -ErrorAction SilentlyContinue) {
    firebase deploy --only firestore:rules
} else {
    npx --yes firebase-tools deploy --only firestore:rules
}

# 3. Type check
Write-Host "[2/3] Running TypeScript lint..." -ForegroundColor Yellow
npm run lint

# 4. Stage, commit, and push to origin main
Write-Host "[3/3] Syncing repository to GitHub (origin main)..." -ForegroundColor Yellow
git add -A
$staged = git diff --cached --name-only
if ($staged) {
    git commit -m "chore: update agents, review queue, and firestore rules"
} else {
    Write-Host "No new local file changes to commit."
}
git push origin main

Write-Host "=== Done! Firestore rules deployed and GitHub main updated. ===" -ForegroundColor Green
