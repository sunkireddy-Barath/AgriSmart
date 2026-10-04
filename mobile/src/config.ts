/**
 * Only public configuration lives in the app. Every secret (weather, market, speech, AI
 * keys) stays on the backend — the app talks to AgriSmart's API and nothing else.
 */
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

export const config = {
  apiUrl: apiUrl.replace(/\/$/, ''),
  apiPrefix: '/api/v1',
  requestTimeoutMs: 30_000,
  maxRecordingSeconds: 30,
} as const;
