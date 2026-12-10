"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { getFirebaseDb } from "@/lib/firebase/client";
import type { Exercise } from "@/lib/content/exercises";
import type { LanguageId } from "@/lib/content/packs";
import {
  applyAnswer,
  applyLessonComplete,
  applySettings,
  createInitialState,
  getDueSkills,
  getNewSkills,
  getNextSkill,
  languageProgress,
  sanitizeState,
  useFreeze as applyFreeze,
  type LearnerSettings,
  type LearnerState,
} from "@/lib/learner/state";
import { readStoredLearner, writeStoredLearner } from "@/lib/learner/storage";
import { learnerDocPayload } from "@/lib/learner/payload";

interface LearnerContextValue {
  state: LearnerState;
  ready: boolean;
  syncing: "idle" | "syncing" | "synced" | "error";
  isGuest: boolean;
  recordAnswer: (exercise: Pick<Exercise, "lang" | "skillId" | "itemIds">, correct: boolean, responseTimeMs: number) => void;
  finishLesson: (secondsSpent?: number) => void;
  updateSettings: (settings: Partial<LearnerSettings>) => void;
  toggleLanguage: (lang: LanguageId) => void;
  freezeToday: () => void;
  resetProgress: () => void;
  dueSkills: ReturnType<typeof getDueSkills>;
  newSkills: ReturnType<typeof getNewSkills>;
  nextSkill: ReturnType<typeof getNextSkill>;
  progressFor: (lang: LanguageId) => number;
}

const LearnerContext = createContext<LearnerContextValue | undefined>(undefined);

function withName(state: LearnerState, name: string | null | undefined) {
  if (!name || name === "Guest" || state.settings.name !== "Learner") return state;
  return { ...state, settings: { ...state.settings, name } };
}

export function LearnerProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<LearnerState>(() => createInitialState());
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState<LearnerContextValue["syncing"]>("idle");
  const loadedUid = useRef<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      loadedUid.current = null;
      setState(createInitialState());
      setReady(true);
      return;
    }
    if (loadedUid.current === user.uid) {
      setReady(true);
      return;
    }
    const activeUser = user;
    loadedUid.current = activeUser.uid;
    setReady(false);
    let active = true;
    const local = readStoredLearner(activeUser.uid);
    const base = withName(local ?? createInitialState(), activeUser.displayName);
    setState(base);

    async function loadCloud() {
      if (activeUser.isDemo) {
        if (active) setReady(true);
        return;
      }
      try {
        const db = await getFirebaseDb();
        if (!db) return;
        const { doc, getDoc } = await import("firebase/firestore");
        const snapshot = await getDoc(doc(db, "users", activeUser.uid));
        const cloud = sanitizeState(snapshot.data()?.learner);
        if (active && cloud) {
          const localTime = local ? Date.parse(local.savedAt) : 0;
          const cloudTime = Date.parse(cloud.savedAt);
          if (cloudTime > localTime) {
            setState(withName(cloud, activeUser.displayName));
          } else {
            writeStoredLearner(activeUser.uid, base);
          }
        } else if (active && local) {
          writeStoredLearner(activeUser.uid, local);
        }
      } catch {
        // Offline or rules denial: the local cache remains authoritative.
      } finally {
        if (active) setReady(true);
      }
    }

    void loadCloud();
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  // Persist locally on every change, and sync to Firestore for cloud accounts with a debounce.
  useEffect(() => {
    if (!ready || !user) return;
    writeStoredLearner(user.uid, state);
    if (user.isDemo) {
      setSyncing("idle");
      return;
    }
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      const db = await getFirebaseDb();
      if (!db || cancelled) return;
      setSyncing("syncing");
      timeout = setTimeout(() => {
        void import("firebase/firestore")
          .then(({ doc, setDoc, serverTimestamp }) =>
            setDoc(
              doc(db, "users", user.uid),
              { ...learnerDocPayload(user.uid, state), updatedAt: serverTimestamp() },
              { merge: true },
            ),
          )
          .then(() => setSyncing("synced"))
          .catch(() => setSyncing("error"));
      }, 1200);
    })().catch(() => {
      if (!cancelled) setSyncing("error");
    });
    return () => {
      cancelled = true;
      if (timeout) clearTimeout(timeout);
    };
  }, [state, ready, user]);

  const recordAnswer = useCallback((exercise: Pick<Exercise, "lang" | "skillId" | "itemIds">, correct: boolean, responseTimeMs: number) => {
    setState((current) => applyAnswer(current, exercise, correct, responseTimeMs).state);
  }, []);

  const finishLesson = useCallback((secondsSpent = 0) => {
    setState((current) => applyLessonComplete(current, new Date(), secondsSpent));
  }, []);

  const updateSettings = useCallback((settings: Partial<LearnerSettings>) => {
    setState((current) => applySettings(current, settings));
  }, []);

  const toggleLanguage = useCallback((lang: LanguageId) => {
    setState((current) => {
      const active = current.settings.activeLanguages;
      const next = active.includes(lang)
        ? active.length === 1
          ? active
          : active.filter((item) => item !== lang)
        : [...active, lang];
      return applySettings(current, { activeLanguages: next });
    });
  }, []);

  const freezeToday = useCallback(() => {
    setState((current) => applyFreeze(current));
  }, []);

  const resetProgress = useCallback(() => {
    setState((current) => ({
      ...createInitialState(),
      settings: { ...current.settings, onboardingComplete: current.settings.onboardingComplete },
    }));
  }, []);

  const dueSkills = useMemo(() => getDueSkills(state), [state]);
  const newSkills = useMemo(() => getNewSkills(state), [state]);
  const nextSkill = useMemo(() => getNextSkill(state), [state]);

  const value = useMemo<LearnerContextValue>(
    () => ({
      state,
      ready,
      syncing,
      isGuest: Boolean(user?.isAnonymous),
      recordAnswer,
      finishLesson,
      updateSettings,
      toggleLanguage,
      freezeToday,
      resetProgress,
      dueSkills,
      newSkills,
      nextSkill,
      progressFor: (lang) => languageProgress(state, lang),
    }),
    [state, ready, syncing, user?.isAnonymous, recordAnswer, finishLesson, updateSettings, toggleLanguage, freezeToday, resetProgress, dueSkills, newSkills, nextSkill],
  );

  return <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>;
}

export function useLearner() {
  const context = useContext(LearnerContext);
  if (!context) throw new Error("useLearner must be used within LearnerProvider");
  return context;
}
