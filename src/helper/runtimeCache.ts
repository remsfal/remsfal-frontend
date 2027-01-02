// Shared between the app (clientDataCleanup.ts) and the service worker (src/sw.ts), which owns
// the runtime cache itself. Kept in its own module so that the service worker does not pull in
// app-only code such as the Capacitor plugins.
export const RUNTIME_CACHE_PREFIX = 'remsfal-runtime-';
