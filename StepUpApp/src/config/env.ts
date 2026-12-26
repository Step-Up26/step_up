/**
 * Centralized API environment configuration.
 *
 * Set EXPO_PUBLIC_API_URL in StepUpApp/.env (gitignored):
 * - Android Emulator (local backend): http://10.0.2.2:5000/api
 * - Physical Android phone (Expo Go): http://<YOUR_MAC_LAN_IP>:5000/api
 * - Hosted Render backend:            https://step-up-09ee.onrender.com/api
 */
const DEFAULT_API_URL = 'https://step-up-09ee.onrender.com/api';

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

export const API_BASE_URL = normalizeBaseUrl(
  process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL
);

// 25s timeout accommodates Render free-tier cold starts without failing too early.
export const API_TIMEOUT_MS = 25_000;
