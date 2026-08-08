// -------------------------------------------------------------
// CascadiaEM Background Service Worker Alert Listener
// -------------------------------------------------------------

self.addEventListener('install', (event) => {
  console.log('[PWA SW]: Service Worker installing...');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[PWA SW]: Service Worker activated.');
  event.waitUntil(self.clients.claim());
});

// Handle Background Web Push Notifications
self.addEventListener('push', (event) => {
  console.log('[PWA SW]: Push Notification Received:', event);

  let data = {
    title: 'CASCADIA EMERGENCY ALERT',
    body: 'A public emergency warning has been issued for your area.',
    icon: '/assets/logo/cem_logo.png',
    badge: '/assets/logo/cem_logo.png',
    tag: 'cascadia-alert',
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon,
    badge: data.badge,
    tag: data.tag,
    vibrate: [300, 100, 300, 100, 300],
    data: {
      url: self.location.origin + '?pwa=alert',
    },
    actions: [
      { action: 'open', title: 'View Safety Map' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// Notification Click Handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'open' || !event.action) {
    const targetUrl = event.notification.data?.url || '/';
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        for (const client of clientList) {
          if (client.url === targetUrl && 'focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
    );
  }
});
