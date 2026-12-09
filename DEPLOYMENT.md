# KiKi Tech — Production Deployment & Operations Guide

## 1. Architecture Summary
- **Frontend**: React 19 + Vite + TypeScript + Tailwind CSS v4 (PDF & Office processing via `pdf-lib`, `pdfjs-dist`, `tesseract.js`, `docx`, `mammoth`, `xlsx`, `pptxgenjs`).
- **Backend**: Node.js + Express (`server.ts`) serving `/api/*` endpoints (KiKi AI via Google Gemini `@google/genai`, in-memory file inspection, contact form intake, error telemetry, dynamic `/robots.txt` & `/sitemap.xml`) and static `dist/` SPA bundle in production.
- **Database & Auth**: Google Firebase (`upbeat-coast-c4cnq`) with Firebase Authentication (Google OAuth), Cloud Firestore (`firestore.rules` + `firestore.indexes.json`), and Firebase Storage (`storage.rules`).

---

## 2. Required Production Environment Variables
Configure these in your Cloud Run / container runtime secrets or `.env` (never commit real secrets to source control):

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | **Yes** | Server-side API key for KiKi AI (`/api/ai/chat`, `/api/ai/write`) |
| `NODE_ENV` | **Yes** | Set to `production` to enable compiled `dist/` serving & HSTS header |
| `PORT` | Optional | HTTP port (defaults to `3000`; Cloud Run injects `PORT` automatically) |
| `APP_URL` | **Yes** | Canonical public origin (e.g. `https://app.yourdomain.com`) for CORS, `robots.txt`, and `sitemap.xml` |
| `ALLOWED_ORIGINS` | Recommended | Comma-separated allowed CORS origins |
| `VITE_SITE_URL` | Recommended | Build-time canonical origin for client SEO metadata & OpenGraph |
| `VITE_GA_MEASUREMENT_ID` | Optional | Google Analytics 4 Measurement ID (`G-XXXXXXXXXX`), loaded only after cookie consent |
| `VITE_GSC_VERIFICATION` | Optional | Google Search Console verification meta tag token |
| `VITE_SUPPORT_EMAIL` | Optional | Support contact email shown on Contact/Legal pages |
| `CONTACT_WEBHOOK_URL` | Optional | Webhook destination for forwarding Contact Us submissions |

*Note:* Any `VITE_*` variable is embedded at Vite build time (`npm run build`), so set those in your CI/build environment before building the container or static bundle.

---

## 3. Firebase Production Configuration Steps
1. Verify `firebase-applet-config.json` matches your production Firebase project (`upbeat-coast-c4cnq` or your dedicated production Firebase project).
2. Deploy Firestore rules, Firestore composite indexes, and Storage rules via Firebase CLI:
   ```bash
   npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project upbeat-coast-c4cnq
   ```
3. In **Firebase Console → Authentication → Settings → Authorized domains**, add your custom production domain (e.g. `kikitech.yourdomain.com`) so Google Sign-In popup works without `auth/unauthorized-domain`.

---

## 4. Production Hosting (Google Cloud Run Recommended)
A multi-stage `Dockerfile` and `.dockerignore` are included in the repository root.

```bash
# Build & deploy to Cloud Run
gcloud run deploy kiki-tech \
  --source . \
  --region asia-northeast1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,APP_URL=https://your-domain.com,ALLOWED_ORIGINS=https://your-domain.com" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
```

Minimum recommended container sizing:
- **Runtime**: Node.js 22 LTS
- **Memory**: `512 MiB` – `1 GiB` (supports concurrent 25 MB in-memory file inspections)
- **CPU**: `1 vCPU`

---

## 5. Custom Domain & Managed HTTPS Setup
1. In **Google Cloud Run → Manage Custom Domains** (or Cloudflare / Load Balancer), map your apex or subdomain (`kikitech.yourdomain.com`) to the Cloud Run service.
2. Add the DNS `CNAME` or `A`/`AAAA` records provided by Cloud Run at your DNS registrar.
3. Cloud Run automatically provisions and renews **managed TLS/SSL certificates (HTTPS)** once DNS propagates.
4. Confirm HTTPS works, then update `APP_URL`, `ALLOWED_ORIGINS`, `VITE_SITE_URL`, and **Firebase Authorized Domains** to match your exact `https://` custom domain.
5. Submit `https://your-domain.com/sitemap.xml` inside **Google Search Console**.
