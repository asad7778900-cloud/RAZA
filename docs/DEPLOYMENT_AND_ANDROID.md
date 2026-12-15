# NEXORA AI — Deployment, Security & Android Packaging Guide

## 1. Architecture Overview

NEXORA AI runs as a unified full-stack TypeScript application:
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, and `vite-plugin-pwa` (Workbox service worker + Web App Manifest).
- **Backend**: Express (`server.ts` + `server/app.ts`) serving authenticated API routes, SSE Gemini streaming (`@google/genai`), `scrypt` password hashing, HMAC-SHA256 `HttpOnly` session cookies, server-enforced daily quotas, and atomic persistent storage (`data/nexora-store.json`).

---

## 2. Environment Variables (Server-Side Only)

Configure these in your hosting environment or **Settings > Secrets** (never commit real secrets):

- `GEMINI_API_KEY`: Required for Universal AI Chat, Content Writer, Study Assistant, Video Pre-Production, and Productivity Tools (`gemini-4-hydrogen`).
- `SESSION_SECRET`: Recommended 32+ character random secret for HMAC session signing in production.
- `NEXORA_ADMIN_PASSCODE`: Optional server passcode for promoting or claiming administrator access after initial setup.
- `IMAGE_PROVIDER_API_KEY`: Optional key to unlock external cloud image generation.
- `VIDEO_PROVIDER_API_KEY`: Optional key to unlock external cloud video generation.

---

## 3. First-Run Administrator Bootstrap

1. Start the application and open `/login` (or `/register`).
2. When zero active administrators exist in the database, the **First-Run Admin Setup Available** panel appears on `/login`.
3. Click **Configure Admin**, enter the initial administrator display name, email, and password (8+ chars), and submit.
4. The server atomically creates the `admin` account, records an `ADMIN_BOOTSTRAPPED` audit log entry, and locks out unauthenticated future bootstrap claims.

---

## 4. Web Production Deployment (Cloud Run / Node.js)

```bash
# 1. Install dependencies
npm install

# 2. Build frontend & PWA assets into dist/
npm run build

# 3. Start production server on port 3000 (or $PORT)
npm start
```

Verify:
- `GET /api/health` returns `200 OK`
- `npm test` passes all automated security, RBAC, quota, and ownership tests.

---

## 5. Android Packaging via Capacitor

NEXORA AI is an installable PWA out of the box and is structured for native Android packaging with Capacitor:

### Prerequisites
- Node.js 20+
- Android Studio (with Android SDK & Gradle)
- Java JDK 17+

### Packaging Steps

```bash
# 1. Build the production web bundle
npm run build

# 2. Install Capacitor dependencies
npm install @capacitor/core @capacitor/cli @capacitor/android

# 3. Initialize Capacitor pointing to dist/
npx cap init "NEXORA AI" "com.nexora.ai" --web-dir=dist

# 4. Add Android platform
npx cap add android

# 5. Sync web assets into Android project
npx cap sync android
```

### Pointing to Live Hosted Backend
Because NEXORA AI relies on server-side Gemini routes (`/api/*`), configure `capacitor.config.ts` with your production HTTPS Cloud Run URL (`server.url`) or bundle API requests to your production origin with HTTPS + CORS configured for your app origin.

### Generating a Signed Release Keystore & AAB

```bash
keytool -genkey -v -keystore nexora-release.keystore \
  -alias nexora_key -keyalg RSA -keysize 2048 -validity 10000
```

Open `android/` in Android Studio (`npx cap open android`), select **Build > Generate Signed Bundle / APK**, choose **Android App Bundle (.aab)**, select `nexora-release.keystore`, and test the signed APK on an emulator or physical device via `adb install app-release.apk`.
