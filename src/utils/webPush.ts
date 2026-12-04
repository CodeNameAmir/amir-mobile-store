import { authApi } from '../lib/authApi';

const SHOWN_PUSH_IDS_KEY = 'amir_shown_push_ids_v1';
const LOCAL_ENDPOINT_KEY = 'amir_local_push_endpoint_v1';

export type BrowserPushPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    typeof window.Notification === 'function'
  );
}

export function getNotificationPermission(): BrowserPushPermission {
  if (!isWebPushSupported()) return 'unsupported';
  return window.Notification.permission;
}

function getOrCreateLocalEndpoint(): string {
  if (typeof window === 'undefined') return 'browser://local-web';
  try {
    const existing = window.localStorage.getItem(LOCAL_ENDPOINT_KEY);
    if (existing) return existing;
    const token =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const endpoint = `browser://amir-mobile/${token}`;
    window.localStorage.setItem(LOCAL_ENDPOINT_KEY, endpoint);
    return endpoint;
  } catch {
    return `browser://amir-mobile/${Date.now()}`;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserPushPermission> {
  if (!isWebPushSupported()) return 'unsupported';
  if (window.Notification.permission === 'granted') return 'granted';
  try {
    const perm = await window.Notification.requestPermission();
    return perm;
  } catch {
    return window.Notification.permission;
  }
}

export async function registerBrowserPushSubscription(): Promise<{
  supported: boolean;
  permission: BrowserPushPermission;
  registered: boolean;
  endpoint?: string;
}> {
  if (!isWebPushSupported()) {
    return { supported: false, permission: 'unsupported', registered: false };
  }

  const permission = await requestBrowserNotificationPermission();
  if (permission !== 'granted') {
    return { supported: true, permission, registered: false };
  }

  let endpoint = getOrCreateLocalEndpoint();
  let keys: { p256dh?: string; auth?: string } | undefined;

  const viteEnv =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env
      ? (import.meta as { env?: Record<string, string | undefined> }).env
      : undefined;
  const vapidPublicKey = viteEnv?.VITE_VAPID_PUBLIC_KEY?.trim();

  if (
    vapidPublicKey &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  ) {
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));
      const json = sub.toJSON();
      if (json.endpoint) {
        endpoint = json.endpoint;
        keys = json.keys;
      }
    } catch {
      // Fall back to local browser notification endpoint when VAPID or PushManager is unavailable
    }
  }

  await authApi.savePushSubscription({ endpoint, keys });
  return {
    supported: true,
    permission: 'granted',
    registered: true,
    endpoint,
  };
}

export async function unregisterBrowserPushSubscription(): Promise<void> {
  const localEndpoint =
    typeof window !== 'undefined' ? window.localStorage.getItem(LOCAL_ENDPOINT_KEY) || undefined : undefined;
  try {
    await authApi.removePushSubscription(localEndpoint);
  } catch {
    // Ignore offline errors
  }
}

function loadShownIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.sessionStorage.getItem(SHOWN_PUSH_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveShownIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = Array.from(ids).slice(-100);
    window.sessionStorage.setItem(SHOWN_PUSH_IDS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors
  }
}

export function markPushIdsAsSeen(ids: string[]): void {
  if (!ids.length) return;
  const shown = loadShownIds();
  let changed = false;
  for (const id of ids) {
    if (!shown.has(id)) {
      shown.add(id);
      changed = true;
    }
  }
  if (changed) saveShownIds(shown);
}

export async function dispatchLocalWebNotification(opts: {
  id: string;
  title: string;
  body: string;
  link?: string | null;
}): Promise<boolean> {
  if (!isWebPushSupported() || window.Notification.permission !== 'granted') {
    return false;
  }

  const shown = loadShownIds();
  if (shown.has(opts.id)) {
    return false;
  }
  shown.add(opts.id);
  saveShownIds(shown);

  const safeUrl =
    typeof opts.link === 'string' && opts.link.startsWith('/')
      ? opts.link
      : '/account?tab=notifications';

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(opts.title, {
          body: opts.body,
          dir: 'rtl',
          lang: 'fa',
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: opts.id,
          data: { url: safeUrl },
        });
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification constructor
  }

  try {
    const notif = new window.Notification(opts.title, {
      body: opts.body,
      dir: 'rtl',
      lang: 'fa',
      icon: '/icons/icon-192.png',
      tag: opts.id,
    });
    notif.onclick = () => {
      window.focus();
      if (safeUrl && window.location.pathname !== safeUrl) {
        window.history.pushState(null, '', safeUrl);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}
