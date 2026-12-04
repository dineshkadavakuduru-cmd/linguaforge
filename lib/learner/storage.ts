import { mergeStates, sanitizeState, type LearnerState } from "@/lib/learner/state";

const PREFIX = "linguaforge.learner.v1.";

export function learnerStorageKey(uid: string) {
  return `${PREFIX}${uid}`;
}

export function readStoredLearner(uid: string): LearnerState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(learnerStorageKey(uid));
    if (!raw) return null;
    return sanitizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeStoredLearner(uid: string, state: LearnerState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(learnerStorageKey(uid), JSON.stringify(state));
  } catch {
    // Private mode or quota exhaustion: the session still works in memory.
  }
}

export function clearStoredLearner(uid: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(learnerStorageKey(uid));
  } catch {
    // Ignore storage failures.
  }
}

/**
 * Merge a guest's device data into an existing account after an account-conflict
 * upgrade. Both histories survive; identical skills keep the more recently reviewed card.
 */
export function mergeStoredLearner(guestUid: string, targetUid: string): LearnerState | null {
  if (guestUid === targetUid) return readStoredLearner(targetUid);
  const guest = readStoredLearner(guestUid);
  const target = readStoredLearner(targetUid);
  if (!guest && !target) return null;
  const merged = guest && target ? mergeStates(target, guest) : (target ?? guest);
  if (!merged) return null;
  writeStoredLearner(targetUid, merged);
  return merged;
}
