import { GoogleAuthProvider } from 'firebase/auth';
import { app, auth, db, isFirebaseConfigured } from '../../lib/firebase';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || 'treecal-ming-2026',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};

const googleProvider = isFirebaseConfigured ? new GoogleAuthProvider() : null;
export const firebaseVapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim() || '';

export { app, auth, db, googleProvider, firebaseConfig, isFirebaseConfigured };
