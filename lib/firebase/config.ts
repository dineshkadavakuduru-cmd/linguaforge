import type { FirebaseOptions } from "firebase/app";

const raw = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

// A config is usable only when every required client field is present and the API key
// shape is plausible. We never fall back to a fake key: a fake key is the bug that
// produced "auth/api-key-not-valid" in the first place.
export const isFirebaseConfigured = Boolean(
  raw.apiKey.startsWith("AIza") &&
    raw.apiKey.length > 20 &&
    raw.authDomain.includes(".firebaseapp.com") &&
    raw.projectId.length > 0 &&
    raw.appId.includes(":web:"),
);

export const firebaseSetupMessage =
  "Cloud accounts are not configured on this deployment. Add the six NEXT_PUBLIC_FIREBASE_* variables from .env.example, then restart the app. You can keep learning as a guest right now.";

export function getFirebaseConfig(): FirebaseOptions | null {
  if (!isFirebaseConfigured) return null;
  return {
    apiKey: raw.apiKey,
    authDomain: raw.authDomain,
    projectId: raw.projectId,
    storageBucket: raw.storageBucket,
    messagingSenderId: raw.messagingSenderId,
    appId: raw.appId,
  };
}

export const firebaseProjectId = raw.projectId;
