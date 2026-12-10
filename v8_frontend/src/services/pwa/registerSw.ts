export const DEFAULT_DIAGNOSTIC_PUSH_TITLE = '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL';

export async function registerPwaServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return registration;
  } catch (err) {
    console.warn('[PWA SW]: Service Worker registration skipped:', err);
    return null;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeToWebPush(apiBaseUrl: string, tenantId: string, actorId: string): Promise<{ ok: boolean; message: string }> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, message: 'Web Push is not supported in this browser.' };
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, message: 'Notification permission was not granted.' };
  }

  const keyRes = await fetch(`${apiBaseUrl}/api/v1/push/vapid-public-key`);
  if (!keyRes.ok) {
    return { ok: false, message: 'Could not retrieve VAPID public key from local management API.' };
  }
  const { publicKey } = (await keyRes.json()) as { publicKey: string };
  if (!publicKey) {
    return { ok: false, message: 'VAPID public key not configured on appliance.' };
  }

  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
  });

  const saveRes = await fetch(`${apiBaseUrl}/api/v1/push/subscriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenant_id: tenantId, actor_id: actorId, subscription: sub.toJSON() }),
  });

  return saveRes.ok
    ? { ok: true, message: 'Subscribed to local VAPID Web Push notifications.' }
    : { ok: false, message: 'Failed to persist Web Push subscription on appliance.' };
}
