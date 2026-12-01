import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { soleUpdateClient } from './updatePolicy';

// A first installation has no predecessor. Claim its already loaded r2 pages
// without reloading so subsequent replacements cannot bypass waiting merely
// because the first page was still uncontrolled. Replacements never claim.
const firstInstallation = !self.registration.active;
if (firstInstallation) self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')));

// No clientsClaim and no unconditional skipWaiting. The historical client cannot
// be trusted to defer its reload when a replacement activates.
self.addEventListener('message', event => {
  if (event.data?.type !== 'MELIPONI_ACTIVATE_SINGLE_CLIENT') return;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const allowed = soleUpdateClient(clients, event.source?.id);
    if (!allowed) { event.ports[0]?.postMessage({ ok: false, reason: 'other-tabs' }); return; }
    event.ports[0]?.postMessage({ ok: true });
    await self.skipWaiting();
  })());
});
