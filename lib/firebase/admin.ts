import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

const APP_NAME = "linguaforge-admin";

export function hasServiceAccount() {
  return Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY,
  );
}

function adminProjectId() {
  return process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "";
}

function getAdminApp(): App | null {
  const projectId = adminProjectId();
  if (!projectId) return null;
  const existing = getApps().find((app) => app.name === APP_NAME);
  if (existing) return existing;
  if (hasServiceAccount()) {
    return initializeApp(
      {
        credential: cert({
          projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
          clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
        }),
        projectId,
      },
      APP_NAME,
    );
  }
  // ID-token verification only needs the project ID: the Admin SDK fetches
  // Google's public signing keys. No service-account secret is required.
  return initializeApp({ projectId }, APP_NAME);
}

/** Null when the deployment has no Firebase project id at all. */
export function getAdminAuth(): Auth | null {
  const app = getAdminApp();
  return app ? getAuth(app) : null;
}

/** Null unless a full service account is configured; used only for flag storage. */
export function getAdminDb(): Firestore | null {
  if (!hasServiceAccount()) return null;
  const app = getAdminApp();
  return app ? getFirestore(app) : null;
}
