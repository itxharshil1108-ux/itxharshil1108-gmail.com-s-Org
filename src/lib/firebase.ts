import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGooglePopup() {
  return signInWithPopup(firebaseAuth, googleProvider);
}

export async function sendFirebasePasswordReset(email: string) {
  return sendPasswordResetEmail(firebaseAuth, email);
}

export async function signOutFirebase() {
  return signOut(firebaseAuth);
}
