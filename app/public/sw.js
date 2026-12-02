// Minimal service worker: makes Claim installable (and so shareable-to on Android).
// It never caches pages or API calls, so a deploy is live immediately and prices are never stale.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
