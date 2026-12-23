# KiKi Tech — Production Deployment & Operations Guide

## 1. Architecture Summary
- **Frontend**: React 19 + Vite + TypeScript + Tailwind CSS v4 (PDF & Office processing via `pdf-lib`, `pdfjs-dist`, `tesseract.js`, `docx`, `mammoth`, `xlsx`, `pptxgenjs`).
- **Cloudflare Pages Backend (`/functions`)**: Serverless Cloudflare Pages Functions under `/functions/api/`:
  - `GET /api/health` (`functions/api/health.js`)
  - `POST /api/ai/write` (`functions/api/ai/write.js`)
  - `POST /api/ai/chat` (`functions/api/ai/chat.js`)
  - `POST /api/contact` (`functions/api/contact.js`)
  - `POST /api/files/inspect` (`functions/api/files/inspect.js`)
  - `POST /api/telemetry/error` (`functions/api/telemetry/error.js`)
  - JSON `404` catch-all (`functions/api/[[path]].js`) and explicit JSON `405` responses for unsupported HTTP methods.
- **Local / Container Backend (`server.ts`)**: Node.js + Express (`server.ts`) mirroring all `/api/*` endpoints for local development and optional Cloud Run deployment.
- **Database & Auth**: Google Firebase (`upbeat-coast-c4cnq`) with Firebase Authentication (Google OAuth), Cloud Firestore (`firestore.rules` + `firestore.indexes.json`), and Firebase Storage (`storage.rules`).

---

## 2. Cloudflare Pages Build & Deployment Configuration
1. **Framework preset**: Vite (or None)
2. **Build command**: `npm run build`
3. **Build output directory**: `dist`
4. **Functions directory**: `/functions` (auto-detected by Cloudflare Pages at the repository root — do NOT move `/functions` inside `dist/`).
5. **Compatibility**: Functions use pure Web Standard APIs (`Request`, `Response`, `crypto.subtle`, `fetch`), no Node-only builtins required.

### Required Cloudflare Pages Environment Variables
Configure in **Cloudflare Pages → Settings → Environment variables** (both **Production** and **Preview**):

| Variable | Visibility | Required | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | **Secret** (Server-only) | **Yes** | Server-side Google Gemini API key for `/api/ai/write` and `/api/ai/chat` |
| `GEMINI_MODEL` | Plaintext / Secret | Optional | Gemini REST model ID for Pages Functions (defaults to `gemini-2.5-flash`) |
| `CONTACT_WEBHOOK_URL` | **Secret** (Server-only) | **Yes** (for Contact form) | Destination webhook (e.g. Google Apps Script Web App with access = `Anyone`, Slack, Discord) |
| `APP_URL` | Plaintext | **Yes** | Canonical origin (`https://kikitech.pages.dev`) for CORS |
| `ALLOWED_ORIGINS` | Plaintext | Recommended | Comma-separated allowed CORS origins (`https://kikitech.pages.dev`) |
| `VITE_SITE_URL` | Plaintext (Build-time) | Recommended | Canonical URL (`https://kikitech.pages.dev`) for SEO metadata |
| `VITE_SUPPORT_EMAIL` | Plaintext (Build-time) | Recommended | Support email shown on Contact & Legal pages |
| `VITE_GA_MEASUREMENT_ID` | Plaintext (Build-time) | Optional | Google Analytics 4 ID (`G-XXXXXXXXXX`), consent-gated |
| `VITE_GSC_VERIFICATION` | Plaintext (Build-time) | Optional | Additional Google Search Console token if needed |

*Security check:* Never prefix `GEMINI_API_KEY` or `CONTACT_WEBHOOK_URL` with `VITE_`. Vite embeds `VITE_*` variables into browser JS bundles.

*Troubleshooting `GEMINI_API_KEY` on Cloudflare Pages:*
- Both **Production** and **Preview** environments in Cloudflare Pages have independent variable sets—add `GEMINI_API_KEY` to **both** if testing preview URLs (`*.pages.dev`), then **trigger a new deployment** so Cloudflare binds the runtime secret to Pages Functions.
- Functions read `context.env.GEMINI_API_KEY` directly (supporting standard secrets, Cloudflare Secrets Store bindings with `.get()`, and middleware-forwarded `context.data.env`) and check `GET /api/health` (`"aiConfigured": true|false`) without ever returning or logging the secret value.

---

## 3. Firebase Production Configuration Steps (Fixes `auth/unauthorized-domain`)
1. Verify `firebase-applet-config.json` matches your production Firebase project (`upbeat-coast-c4cnq`).
2. In **Firebase Console → Authentication → Settings → Authorized domains**, click **Add domain** and add:
   - `kikitech.pages.dev`
   - Any preview subdomain or custom domain (e.g. `*.kikitech.pages.dev` is not supported as a wildcard in Firebase Auth — add specific hostnames you test Google Sign-In on)
3. Verify **Firebase Console → Authentication → Sign-in method → Google** is enabled and has a valid support email configured.
4. Deploy Firestore rules, Firestore composite indexes, and Storage rules via Firebase CLI:
   ```bash
   npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project upbeat-coast-c4cnq
   ```

---

## 4. Alternative Hosting (Google Cloud Run)
A multi-stage `Dockerfile` and `.dockerignore` are included in the repository root for Express deployment:

```bash
gcloud run deploy kiki-tech \
  --source . \
  --region asia-northeast1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,APP_URL=https://your-domain.com,ALLOWED_ORIGINS=https://your-domain.com" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,CONTACT_WEBHOOK_URL=CONTACT_WEBHOOK_URL:latest"
```

---

## 5. Google Apps Script Contact Webhook Setup
If using Google Apps Script for `CONTACT_WEBHOOK_URL`:
1. Deploy as a **Web app** (`Execute as: Me`, `Who has access: Anyone`).
2. Copy the `/exec` URL into Cloudflare Pages `CONTACT_WEBHOOK_URL` secret.
3. Both `functions/api/contact.js` and `server.ts` follow Apps Script `302` redirects cleanly and reject `accounts.google.com` login redirects with a clear HTTP `502` JSON error instead of returning a false success.

