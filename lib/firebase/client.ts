"use client";

import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { getFirebaseConfig, isFirebaseConfigured } from "@/lib/firebase/config";

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

/**
 * Firebase is loaded on demand. In guest-only builds it is never fetched, so the
 * marketing page and lessons do not pay for an SDK they cannot use.
 */
export async function getFirebaseApp(): Promise<FirebaseApp | null> {
  if (!isFirebaseConfigured) return null;
  if (cachedApp) return cachedApp;
  const config = getFirebaseConfig();
  if (!config) return null;
  const { getApp, getApps, initializeApp } = await import("firebase/app");
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(config);
  return cachedApp;
}

export async function getFirebaseAuth(): Promise<Auth | null> {
  if (cachedAuth) return cachedAuth;
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getAuth } = await import("firebase/auth");
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export async function getFirebaseDb(): Promise<Firestore | null> {
  if (cachedDb) return cachedDb;
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getFirestore } = await import("firebase/firestore");
  cachedDb = getFirestore(app);
  return cachedDb;
}
