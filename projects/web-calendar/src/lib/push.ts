import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { app, db, firebaseVapidKey, isFirebaseConfigured } from './firebase';
import type { UserProfile } from '../types/calendar';

const LOCAL_TOKEN_KEY = 'treecal_fcm_token_v1';

export type PushStatus =
  | 'enabled'
  | 'prompt'
  | 'denied'
  | 'ios-needs-pwa'
  | 'unsupported';

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function hashTokenId(token: string): string {
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    hash = (hash * 31 + token.charCodeAt(i)) | 0;
  }
  return `tok_${Math.abs(hash).toString(36)}_${token.slice(0, 10).replace(/[^a-zA-Z0-9]/g, '')}`;
}

export function getPushStatus(): PushStatus {
  if (typeof window === 'undefined') return 'unsupported';
  if (isIosDevice() && !isStandalonePwa()) return 'ios-needs-pwa';
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'granted' && localStorage.getItem(LOCAL_TOKEN_KEY)) {
    return 'enabled';
  }
  return 'prompt';
}

async function getPushSwRegistration(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register('/firebase-messaging-sw.js', {
    scope: '/firebase-cloud-messaging-push-scope',
  });
}

export async function enablePushNotifications(user: UserProfile): Promise<void> {
  if (!isFirebaseConfigured || !app || !db) {
    throw new Error('Firebase 尚未設定，無法啟用雲端推播');
  }
  if (!firebaseVapidKey) {
    throw new Error('尚未設定 VAPID Key');
  }
  if (isIosDevice() && !isStandalonePwa()) {
    throw new Error('iPhone / iPad 請先點「分享 → 加入主畫面」，再從主畫面開啟 TreeCal 才能啟用推播。');
  }
  const supported = await isSupported();
  if (!supported) {
    throw new Error('目前瀏覽器不支援背景推播通知');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('您未允許通知權限，請到瀏覽器或系統設定開啟通知。');
  }

  const registration = await getPushSwRegistration();
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: firebaseVapidKey,
    serviceWorkerRegistration: registration,
  });

  if (!token) {
    throw new Error('無法取得裝置推播 Token，請稍後再試。');
  }

  const tokenId = hashTokenId(token);
  await setDoc(
    doc(db, 'users', user.uid, 'fcmTokens', tokenId),
    {
      token,
      uid: user.uid,
      deviceLabel: /iPhone/i.test(navigator.userAgent)
        ? 'iPhone'
        : /iPad/i.test(navigator.userAgent)
          ? 'iPad'
          : 'Desktop',
      updatedAt: Date.now(),
    },
    { merge: true }
  );

  localStorage.setItem(LOCAL_TOKEN_KEY, token);
}

export async function disablePushNotifications(user: UserProfile): Promise<void> {
  const savedToken = localStorage.getItem(LOCAL_TOKEN_KEY);
  localStorage.removeItem(LOCAL_TOKEN_KEY);
  if (savedToken && isFirebaseConfigured && db) {
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'fcmTokens', hashTokenId(savedToken)));
    } catch {
      // ignore if already deleted
    }
  }
}

export async function sendLocalTestNotification(): Promise<void> {
  if (!('Notification' in window)) {
    throw new Error('此裝置不支援系統通知');
  }
  if (Notification.permission !== 'granted') {
    throw new Error('請先開啟推播通知權限');
  }
  const title = 'TreeCal 測試通知';
  const options: NotificationOptions = {
    body: '推播通知運作正常！時間一到手機與電腦都會準時提醒你。',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
  };

  if ('serviceWorker' in navigator) {
    const reg = await getPushSwRegistration();
    await reg.showNotification(title, options);
    return;
  }
  new Notification(title, options);
}

export function subscribeForegroundPush(
  onReceive: (title: string, body: string) => void
): () => void {
  if (!isFirebaseConfigured || !app) return () => {};
  let unsub: (() => void) | null = null;
  let cancelled = false;

  isSupported()
    .then((ok) => {
      if (!ok || cancelled || !app) return;
      const messaging = getMessaging(app);
      unsub = onMessage(messaging, (payload) => {
        const title = payload.notification?.title || payload.data?.title || 'TreeCal 行程提醒';
        const body = payload.notification?.body || payload.data?.body || '';
        onReceive(title, body);
        if (Notification.permission === 'granted') {
          try {
            new Notification(title, { body, icon: '/favicon.svg' });
          } catch {
            // Safari PWA may require SW showNotification
          }
        }
      });
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    unsub?.();
  };
}
