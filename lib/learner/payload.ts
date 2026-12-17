import type { LearnerState } from "./state";

/**
 * The document the client writes to `users/{uid}`.
 *
 * `uid` is part of the payload because `firestore.rules` requires
 * `request.resource.data.uid == uid` on create and update. Keeping the shape in
 * one module means the rules tests can write the same object the application
 * writes, instead of a hand-built approximation of it.
 *
 * `updatedAt` is added at the call site because `serverTimestamp()` only makes
 * sense with a live Firestore instance.
 */
export function learnerDocPayload(uid: string, learner: LearnerState) {
  return { learner, uid };
}

export type LearnerDocPayload = ReturnType<typeof learnerDocPayload>;
