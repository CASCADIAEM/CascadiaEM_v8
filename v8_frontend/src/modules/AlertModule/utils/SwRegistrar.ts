// -------------------------------------------------------------
// Service Worker & Web Push Registration Utility
// -------------------------------------------------------------

export interface WebPushSubscriptionState {
  isSupported: boolean;
  isSubscribed: boolean;
  token?: string;
  error?: string;
}

/**
 * Registers the background Service Worker for Web Push notifications.
 */
export const registerAlertServiceWorker = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!('serviceWorker' in navigator)) {
    console.warn('⚠️ [PWA ALERT]: Service Worker API not supported in this browser environment.');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw-alert-listener.js', {
      scope: '/',
    });
    console.log('✅ [PWA ALERT]: Service Worker registered successfully with scope:', registration.scope);
    return registration;
  } catch (error) {
    console.error('🚨 [PWA ALERT]: Service Worker registration failed:', error);
    return null;
  }
};

/**
 * Subscribes user browser to Web Push notifications using VAPID key.
 */
export const subscribeUserToWebPush = async (
  registration: ServiceWorkerRegistration,
  vapidPublicKey: string = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-Skv69yViEuiBIa'
): Promise<WebPushSubscriptionState> => {
  try {
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as any,
    });

    const token = JSON.stringify(subscription);
    localStorage.setItem('cem_web_push_token', token);

    return {
      isSupported: true,
      isSubscribed: true,
      token,
    };
  } catch (err: any) {
    return {
      isSupported: true,
      isSubscribed: false,
      error: err.message || 'Push subscription denied',
    };
  }
};

/**
 * Utility helper to convert VAPID public key string to Uint8Array.
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
