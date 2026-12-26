# STEPUP Mobile App (`StepUpApp`)

Native Android application for STEPUP built with **React Native + Expo (TypeScript)** against the shared `backend/` Express + PostgreSQL API.

## Setup

```bash
cd StepUpApp
cp .env.example .env
# Edit EXPO_PUBLIC_API_URL for your emulator, LAN device, or Render backend.
npm install
npx expo start
```

## API URL Notes

- **Android Emulator → local backend:** `http://10.0.2.2:5000/api`
- **Physical Android Phone (Expo Go) → local backend:** `http://<YOUR_MAC_LAN_IP>:5000/api`
- **Production Render backend:** `https://step-up-09ee.onrender.com/api`

## Scripts

- `npm start` — Start Expo dev server
- `npx tsc --noEmit` — Type-check TypeScript
- `npx eas-cli build --platform android --profile preview` — Generate installable QA `.apk`
- `npx eas-cli build --platform android --profile production` — Generate release `.aab`

## Architecture

- `src/config/env.ts` — Centralized API base URL and timeout config
- `src/lib/api.ts` — Typed Axios client with `expo-secure-store` Bearer JWT interceptor & 401 session reset
- `src/store/authStore.ts` — Password login, MSG91 OTP login/register, session hydration (`GET /api/auth/me`), forgot password, logout
- `src/store/cartStore.ts` — Server-synced cart operations & coupon validation
- `src/theme/tokens.ts` — Brand tokens aligned with `frontend/tailwind.config.js`
- `src/navigation/RootNavigator.tsx` — 4-tab navigation with live cart badge and stacks
