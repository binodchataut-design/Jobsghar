# JobsGhar Kaam — Reverse SMS + 6-Digit PIN Auth Setup Guide

This guide covers deploying and operating the free **Reverse SMS + 6-digit PIN** authentication backend for **JobsGhar Kaam** using only **Firebase Spark (free plan)** and **Cloudflare Workers (free plan)**.

- **Firebase Project ID**: `abstract-design-7wx5p`
- **Named Firestore Database ID**: `ai-studio-e27afc66-7d15-4809-b3a2-ce4fc3095719`
- **Worker directory**: `workers/kaam-sms-auth/`

---

## 1. Architecture Overview

1. **User initiates signup or PIN reset** in the Kaam UI (`Sign In`, `Create Account`, or `Forgot PIN?`).
2. **Cloudflare Worker (`POST /api/kaam/request-code`)** creates a 5-minute session (`JG-XXXXXX` for signup, `JG-RXXXXX` for reset) in Firestore `kaam_sessions/{sessionId}`, enforces 3 requests/hour/phone in `kaam_rate_limits`, and returns the gateway SIM number + code.
3. **User sends 1 local SMS** from their phone (`sms:+97798XXXXXXXX?&body=JG-XXXXXX` or desktop QR scan) using the same SIM number they entered.
4. **Android Gateway Phone (SMSGate app in Cloud mode)** receives the SMS and pushes an `sms:received` webhook to `POST /api/webhooks/smsgate` signed with `X-Signature` (`HMAC-SHA256(rawBody + X-Timestamp)`).
5. **Frontend polls `GET /api/kaam/session-status`** every 4 seconds (pausing when hidden), then calls `/api/kaam/complete-signup` or `/api/kaam/complete-reset`, and signs in via Firebase Auth (`{digits}@kaam.jobsghar.com` + 6-digit PIN).

---

## 2. Firebase & IAM Setup (Spark Free Plan)

### 2a. Enable Email/Password Provider
1. Open Firebase Console -> **Project `abstract-design-7wx5p`** -> **Authentication** -> **Sign-in method**.
2. Ensure **Email/Password** is enabled (Email link / passwordless sign-in is not required).
3. Keep Google Sign-In enabled for Admin / existing flows.

### 2b. Service Account & IAM Roles
1. Open Google Cloud Console -> **IAM & Admin** -> **Service Accounts** for project `abstract-design-7wx5p`.
2. Create a dedicated Service Account (e.g., `kaam-sms-worker@abstract-design-7wx5p.iam.gserviceaccount.com`).
3. Grant **exactly** these two IAM roles on project `abstract-design-7wx5p`:
   - **Cloud Datastore User** (`roles/datastore.user`) — allows the Worker to read/write Firestore documents (`kaam_sessions`, `kaam_users`, `kaam_phones`, `kaam_rate_limits`, `kaam_lockouts`, `kaam_webhook_dedup`) in named database `ai-studio-e27afc66-7d15-4809-b3a2-ce4fc3095719`.
   - **Firebase Authentication Admin** (`roles/firebaseauth.admin`) — allows the Worker to update user passwords via Identity Toolkit `accounts:update` during PIN resets.
4. Create a JSON key for this Service Account. Extract:
   - `client_email` -> `FIREBASE_SERVICE_ACCOUNT_EMAIL`
   - `private_key` -> `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY`
5. Delete the downloaded JSON key file after configuring the Cloudflare secret.

### 2c. Deploy Updated `firestore.rules`
Review and deploy `firestore.rules` to Firebase (`firebase deploy --only firestore:rules` or via AI Studio Firebase deploy).
The new collections use strict fail-closed rules:
- `kaam_sessions/*`, `kaam_phones/*`, `kaam_rate_limits/*`, `kaam_lockouts/*`, `kaam_webhook_dedup/*`: `allow read, write: if false;` (accessed exclusively by the Cloudflare Worker via Service Account).
- `kaam_users/{uid}`: `allow get: if isSignedIn() && request.auth.uid == uid; allow list, create, update, delete: if false;`

---

## 3. Android Gateway Phone Setup (SMSGate Cloud Mode)

Use an always-plugged-in Android phone with an active Nepal SIM (NTC or Ncell) dedicated to receiving verification SMS messages.

1. **Install SMSGate** (Android SMS Gateway app, `sms-gate.app`).
2. **Switch SMSGate to Cloud Server mode** and note your SMSGate username/password for webhook registration.
3. **Turn OFF RCS Chats** in **Google Messages**:
   - Open Google Messages -> Profile icon -> **Messages settings** -> **RCS chats** -> Toggle **OFF**.
   - *Why:* If RCS is enabled, Android-to-Android messages may arrive over data as RCS instead of carrier SMS, preventing SMSGate from reading the sender number and SMS body.
4. **Disable Battery Optimization / Background Restrictions**:
   - Android **Settings -> Apps -> SMSGate -> Battery -> Unrestricted**.
   - Keep Wi-Fi connected and prevent the screen/OS from killing background services (especially on Xiaomi/Oppo/Realme/Samsung devices).
5. **Register the Webhook via SMSGate Cloud API**:
   ```bash
   curl -X POST https://api.sms-gate.app/3rdparty/v1/webhooks \
     -u "<SMSGATE_USER>:<SMSGATE_PASSWORD>" \
     -H "Content-Type: application/json" \
     -d '{
       "id": "jobsghar-kaam-auth",
       "url": "https://<YOUR_WORKER_SUBDOMAIN>.workers.dev/api/webhooks/smsgate",
       "event": "sms:received"
     }'
   ```
6. Copy the **Webhook Signing Key** from SMSGate Settings -> Webhooks (`SMSGATE_WEBHOOK_SIGNING_KEY`).

---

## 4. Deploy Cloudflare Worker

1. Update `workers/kaam-sms-auth/wrangler.toml`:
   - Set `GATEWAY_PHONE_NUMBER` to your gateway SIM number (`+97798XXXXXXXX`).
   - Set `ALLOWED_ORIGINS` to your exact frontend origins (comma-separated, no trailing slashes).
2. Deploy and set secrets from `workers/kaam-sms-auth/`:
   ```bash
   cd workers/kaam-sms-auth
   npx wrangler secret put FIREBASE_WEB_API_KEY
   npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_EMAIL
   npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY
   npx wrangler secret put SMSGATE_WEBHOOK_SIGNING_KEY
   # Optional (Turnstile bot protection):
   npx wrangler secret put TURNSTILE_SECRET_KEY

   npx wrangler deploy
   ```

---

## 5. Frontend Environment Variables

Set these in your production build environment (never commit `.env` files):

```env
VITE_KAAM_WORKER_URL=https://<YOUR_WORKER_SUBDOMAIN>.workers.dev
# Optional Cloudflare Turnstile site key:
VITE_TURNSTILE_SITE_KEY=
```

- **Local Dev / Preview Mode**: When `VITE_KAAM_WORKER_URL` is blank in `vite dev` / localhost preview, Kaam Auth enters an explicit **Preview Mode** with an amber banner (`"Preview Mode — No live SMS sent"`) and a **"Simulate Incoming SMS Verified"** button to test Signup, Login (including 5-attempt 15-minute lockout), and Forgot PIN flows.
- **Production Safety**: In production builds (`!import.meta.env.DEV`), if `VITE_KAAM_WORKER_URL` is empty, the mock bypass is disabled and a configuration error is shown instead.

---

## 6. Manual Review Notes for Existing Kaam Files & Rules

1. **Legacy Kaam Accounts**: Pre-existing worker (`@worker.id.jobsghar.com`) and employer (`@id.jobsghar.com`) email-password accounts continue to be recognized smoothly alongside new unified `@kaam.jobsghar.com` accounts (`role: 'employee' | 'employer'` stored in `kaam_users/{uid}`).
2. **Firestore Rule Note**: New Kaam SMS users sign in with Firebase Email/Password (`@kaam.jobsghar.com`), so they satisfy both `isSignedIn()` and `isNonAnonymousUser()` in `firestore.rules` for `workers`, `employers`, `jobs`, `jobContacts`, `jobReveals`, and `jobInterests`.
3. **Rule Verification**: After updating `firestore.rules`, run `npx eslint firestore.rules` and `npx tsx --test firestore.rules.test.ts` before deploying.
