"use client";

import type { AuthCredential, User as FirebaseUser } from "firebase/auth";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { isFirebaseConfigured, firebaseSetupMessage } from "@/lib/firebase/config";
import { toFriendlyAuthError } from "@/lib/auth/errors";
import type { AppUser } from "@/lib/auth/types";
import { DEMO_UID } from "@/lib/auth/types";
import { mergeStoredLearner } from "@/lib/learner/storage";

const AUTH_INIT_TIMEOUT_MS = 12_000;
const DEMO_SESSION_KEY = "linguaforge.session.demo";
const APPLE_ENABLED = process.env.NEXT_PUBLIC_ENABLE_APPLE_AUTH === "true";

export interface AuthConflict {
  message: string;
  provider: "google" | "email";
  guestUid: string;
  pendingEmail?: string;
}

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  isCloudConfigured: boolean;
  appleEnabled: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signInAsGuest: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  secondUpgradeConflict: AuthConflict | null;
  upgradeGuestWithGoogle: () => Promise<void>;
  upgradeGuestWithEmail: (email: string, password: string) => Promise<void>;
  resolveConflictWithExisting: () => Promise<void>;
  dismissConflict: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapFirebaseUser(user: FirebaseUser): AppUser {
  const provider = user.isAnonymous
    ? "anonymous"
    : user.providerData.some((item) => item.providerId === "google.com")
      ? "google"
      : user.providerData.some((item) => item.providerId === "apple.com")
        ? "apple"
        : "password";
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName || (user.isAnonymous ? "Guest" : user.email?.split("@")[0] || "Learner"),
    isAnonymous: user.isAnonymous,
    isDemo: false,
    provider,
  };
}

function demoUser(): AppUser {
  return {
    uid: DEMO_UID,
    email: null,
    displayName: "Guest",
    isAnonymous: true,
    isDemo: true,
    provider: "demo",
  };
}

function setupError(): unknown {
  return Object.assign(new Error(firebaseSetupMessage), { code: "auth/invalid-api-key" });
}

async function ensureUserProfile(user: FirebaseUser) {
  try {
    const db = await getFirebaseDb();
    if (!db) return;
    const { doc, getDoc, setDoc, serverTimestamp } = await import("firebase/firestore");
    const reference = doc(db, "users", user.uid);
    const existing = await getDoc(reference);
    if (existing.exists()) return;
    await setDoc(reference, {
      uid: user.uid,
      email: user.email ?? "",
      displayName: user.displayName || (user.isAnonymous ? "Guest" : "Learner"),
      activeLanguages: ["es"],
      isAnonymous: user.isAnonymous,
      createdAt: serverTimestamp(),
    });
  } catch {
    // A profile write must never block a successful sign-in.
  }
}

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [conflict, setConflict] = useState<AuthConflict | null>(null);
  const pendingCredential = useRef<AuthCredential | null>(null);
  const guestUidBeforeUpgrade = useRef<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    async function start() {
      const auth = await getFirebaseAuth();
      if (cancelled) return;

      if (!auth) {
        try {
          const signedIn = window.localStorage.getItem(DEMO_SESSION_KEY) === "1";
          if (signedIn && !cancelled) setUser(demoUser());
        } catch {
          // Storage can be unavailable; the sign-in page still works.
        }
        setLoading(false);
        return;
      }

      const { browserLocalPersistence, onAuthStateChanged, setPersistence } = await import("firebase/auth");
      if (cancelled) return;

      setLoading(true);
      setError(null);
      void setPersistence(auth, browserLocalPersistence).catch(() => undefined);

      timeoutId = setTimeout(() => {
        setLoading(false);
        setError("Sign-in is taking longer than expected. Check your connection, then retry. Guest mode is still available.");
      }, AUTH_INIT_TIMEOUT_MS);

      unsubscribe = onAuthStateChanged(
        auth,
        (nextUser) => {
          if (timeoutId) clearTimeout(timeoutId);
          if (nextUser) {
            setUser(mapFirebaseUser(nextUser));
            void ensureUserProfile(nextUser);
          } else {
            setUser(null);
          }
          setLoading(false);
          setError(null);
        },
        (authError) => {
          if (timeoutId) clearTimeout(timeoutId);
          setLoading(false);
          setError(toFriendlyAuthError(authError).message);
        },
      );
    }

    void start().catch((initError: unknown) => {
      if (cancelled) return;
      setLoading(false);
      setError(toFriendlyAuthError(initError).message);
    });

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      unsubscribe?.();
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  const signIn = useCallback(async (email: string, password: string) => {
    const auth = await getFirebaseAuth();
    if (!auth) throw setupError();
    const { signInWithEmailAndPassword } = await import("firebase/auth");
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserProfile(credential.user);
  }, []);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    const auth = await getFirebaseAuth();
    if (!auth) throw setupError();
    const { createUserWithEmailAndPassword } = await import("firebase/auth");
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserProfile(credential.user);
    if (displayName.trim()) {
      try {
        const { updateProfile } = await import("firebase/auth");
        await updateProfile(credential.user, { displayName: displayName.trim() });
        setUser((current) => (current ? { ...current, displayName: displayName.trim() } : current));
      } catch {
        // The name is cosmetic; the account still works.
      }
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const auth = await getFirebaseAuth();
    if (!auth) throw setupError();
    const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const credential = await signInWithPopup(auth, provider);
    await ensureUserProfile(credential.user);
  }, []);

  const signInWithApple = useCallback(async () => {
    const auth = await getFirebaseAuth();
    if (!auth) throw setupError();
    if (!APPLE_ENABLED) {
      throw Object.assign(new Error("Apple sign-in is turned off on this deployment."), { code: "auth/operation-not-allowed" });
    }
    const { OAuthProvider, signInWithPopup } = await import("firebase/auth");
    const credential = await signInWithPopup(auth, new OAuthProvider("apple.com"));
    await ensureUserProfile(credential.user);
  }, []);

  const signInAsGuest = useCallback(async () => {
    if (!isFirebaseConfigured) {
      window.localStorage.setItem(DEMO_SESSION_KEY, "1");
      setUser(demoUser());
      return;
    }
    const auth = await getFirebaseAuth();
    if (!auth) throw setupError();
    const { signInAnonymously } = await import("firebase/auth");
    const credential = await signInAnonymously(auth);
    guestUidBeforeUpgrade.current = credential.user.uid;
    await ensureUserProfile(credential.user);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const auth = await getFirebaseAuth();
    if (!auth) throw setupError();
    const { sendPasswordResetEmail } = await import("firebase/auth");
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const upgradeGuestWithGoogle = useCallback(async () => {
    const auth = await getFirebaseAuth();
    if (!auth?.currentUser) throw setupError();
    guestUidBeforeUpgrade.current = auth.currentUser.uid;
    const { GoogleAuthProvider, linkWithPopup } = await import("firebase/auth");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await linkWithPopup(auth.currentUser, provider);
    } catch (upgradeError) {
      const code = typeof upgradeError === "object" && upgradeError && "code" in upgradeError ? String((upgradeError as { code: unknown }).code) : "";
      if (code === "auth/credential-already-in-use") {
        const credential = (upgradeError as { credential?: AuthCredential }).credential ?? null;
        pendingCredential.current = credential;
        setConflict({
          message: "That Google account already has a LinguaForge history. Sign in to it and we will merge this guest progress into it.",
          provider: "google",
          guestUid: auth.currentUser.uid,
        });
        return;
      }
      throw upgradeError;
    }
  }, []);

  const upgradeGuestWithEmail = useCallback(async (email: string, password: string) => {
    const auth = await getFirebaseAuth();
    if (!auth?.currentUser) throw setupError();
    guestUidBeforeUpgrade.current = auth.currentUser.uid;
    const { EmailAuthProvider, linkWithCredential } = await import("firebase/auth");
    const credential = EmailAuthProvider.credential(email.trim(), password);
    try {
      await linkWithCredential(auth.currentUser, credential);
      await ensureUserProfile(auth.currentUser);
    } catch (upgradeError) {
      const code = typeof upgradeError === "object" && upgradeError && "code" in upgradeError ? String((upgradeError as { code: unknown }).code) : "";
      if (code === "auth/credential-already-in-use" || code === "auth/email-already-in-use") {
        pendingCredential.current = credential;
        setConflict({
          message: "That email already has a LinguaForge account. Sign in to it and we will merge this guest progress into it.",
          provider: "email",
          guestUid: auth.currentUser.uid,
          pendingEmail: email.trim(),
        });
        return;
      }
      throw upgradeError;
    }
  }, []);

  const resolveConflictWithExisting = useCallback(async () => {
    const auth = await getFirebaseAuth();
    const credential = pendingCredential.current;
    if (!auth || !credential || !conflict) return;
    const { signInWithCredential, signOut: firebaseSignOut } = await import("firebase/auth");
    const guestUid = conflict.guestUid;
    await firebaseSignOut(auth);
    const result = await signInWithCredential(auth, credential);
    mergeStoredLearner(guestUid, result.user.uid);
    pendingCredential.current = null;
    guestUidBeforeUpgrade.current = null;
    setConflict(null);
    router.replace("/dashboard");
  }, [conflict, router]);

  const dismissConflict = useCallback(() => {
    pendingCredential.current = null;
    setConflict(null);
  }, []);

  const signOut = useCallback(async () => {
    if (!isFirebaseConfigured) {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
      setUser(null);
      return;
    }
    const auth = await getFirebaseAuth();
    if (auth) {
      const { signOut: firebaseSignOut } = await import("firebase/auth");
      await firebaseSignOut(auth);
    }
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      error,
      retry,
      isCloudConfigured: isFirebaseConfigured,
      appleEnabled: APPLE_ENABLED,
      signIn,
      signUp,
      signInWithGoogle,
      signInWithApple,
      signInAsGuest,
      resetPassword,
      secondUpgradeConflict: conflict,
      upgradeGuestWithGoogle,
      upgradeGuestWithEmail,
      resolveConflictWithExisting,
      dismissConflict,
      signOut,
    }),
    [
      user,
      loading,
      error,
      retry,
      signIn,
      signUp,
      signInWithGoogle,
      signInWithApple,
      signInAsGuest,
      resetPassword,
      conflict,
      upgradeGuestWithGoogle,
      upgradeGuestWithEmail,
      resolveConflictWithExisting,
      dismissConflict,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

/**
 * Guards pages that require a learner (permanent, guest, or demo guest).
 * loading → skeleton; init error → retry card; resolved without user → /auth.
 */
export function useRequireAuth() {
  const router = useRouter();
  const { user, loading, error, retry } = useAuth();
  const shouldRedirect = !loading && !error && !user;

  useEffect(() => {
    if (shouldRedirect) router.replace("/auth");
  }, [router, shouldRedirect]);

  return { user, loading, error, retry, shouldRedirect };
}
