// Cascadia EM v8.0 Unified Offline App Shell & Self-Hosted VAPID Web Push Service Worker
// iOS Safari compliant: every push event immediately shows a visible notification (zero silent pushes).

const SHELL_CACHE = 'cem-v8-shell-v2';
const RUNTIME_CACHE = 'cem-v8-runtime-v2';
const APP_SHELL_URLS = ['/', '/index.html', '/manifest.webmanifest', '/assets/logo/cem_logo.png'];
const DEFAULT_TEST_TITLE = '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL_URLS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Never cache local management API, auth endpoints, PowerSync streams, vault media, or Vite dev HMR modules
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/powersync/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Navigation requests: network-first with cached app-shell fallback for offline resilience
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', clone));
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Same-origin static assets: network-first with offline cache fallback so updates always appear immediately
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
  }
});

// Self-Hosted VAPID Web Push Handler — iOS Safari requires immediate visible notification
self.addEventListener('push', (event) => {
  let payload = {
    title: DEFAULT_TEST_TITLE,
    body: 'Routine Watch Center notification channel verification.',
    isExercise: true,
    url: '/?module=watch-center',
    tag: 'cem-v8-push',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const titlePrefix = payload.isExercise && !String(payload.title).includes('TEST') && !String(payload.title).includes('EXERCISE')
    ? '[EXERCISE] '
    : '';

  const notificationOptions = {
    body: payload.body,
    icon: '/assets/logo/cem_logo.png',
    badge: '/assets/logo/cem_logo.png',
    tag: payload.tag || 'cem-v8-push',
    renotify: true,
    requireInteraction: !payload.isExercise,
    data: {
      url: payload.url || '/?module=watch-center',
      isExercise: Boolean(payload.isExercise),
    },
  };

  event.waitUntil(
    self.registration.showNotification(`${titlePrefix}${payload.title}`, notificationOptions)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow ? self.clients.openWindow(targetUrl) : undefined;
    })
  );
});
