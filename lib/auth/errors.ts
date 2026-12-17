/**
 * Firebase Auth error copy. The user should never see the SDK's raw message or an
 * error code. Every branch names what happened and what the person can do next.
 */
export interface FriendlyAuthError {
  code: string;
  title: string;
  message: string;
  field?: "email" | "password" | "name";
}

const byCode: Record<string, Omit<FriendlyAuthError, "code">> = {
  "auth/invalid-api-key": {
    title: "Sign-in is not configured",
    message: "This deployment is missing its Firebase web key. You can continue as a guest while the site owner fixes it.",
  },
  "auth/api-key-not-valid": {
    title: "Sign-in is not configured",
    message: "This deployment's Firebase web key is not valid. You can continue as a guest while the site owner fixes it.",
  },
  "auth/email-already-in-use": {
    title: "That email already has an account",
    message: "Sign in instead, or use another email address. If you started as a guest, sign in to the existing account to keep both histories.",
    field: "email",
  },
  "auth/invalid-email": {
    title: "Check the email address",
    message: "That email address doesn't look complete. It should look like you@example.com.",
    field: "email",
  },
  "auth/missing-email": {
    title: "Enter your email",
    message: "We need an email address to sign you in.",
    field: "email",
  },
  "auth/missing-password": {
    title: "Enter your password",
    message: "Type your password to continue.",
    field: "password",
  },
  "auth/weak-password": {
    title: "Choose a longer password",
    message: "Use at least 6 characters. A short phrase you can remember is stronger than a single word.",
    field: "password",
  },
  "auth/wrong-password": {
    title: "That password didn't match",
    message: "Try again, or use “Forgot password” to reset it.",
    field: "password",
  },
  "auth/invalid-credential": {
    title: "Email or password is incorrect",
    message: "Check both fields and try again. “Forgot password” can reset the password if you need it.",
  },
  "auth/user-not-found": {
    title: "No account with that email",
    message: "Check the spelling, create an account, or continue as a guest.",
    field: "email",
  },
  "auth/user-disabled": {
    title: "This account is disabled",
    message: "The account owner has disabled sign-in. Contact support if you think this is a mistake.",
  },
  "auth/too-many-requests": {
    title: "Too many attempts",
    message: "Wait a minute, then try again. This protects your account from guessing.",
  },
  "auth/network-request-failed": {
    title: "We can't reach the sign-in service",
    message: "Check your connection and try again. Guest mode still works offline on this device.",
  },
  "auth/popup-closed-by-user": {
    title: "Sign-in window closed",
    message: "The Google window closed before it finished. Try again, or use email instead.",
  },
  "auth/cancelled-popup-request": {
    title: "Sign-in was cancelled",
    message: "Only one sign-in window can be open at a time. Try again.",
  },
  "auth/popup-blocked": {
    title: "Your browser blocked the sign-in window",
    message: "Allow pop-ups for this site, then try again. Email sign-in is also available.",
  },
  "auth/operation-not-allowed": {
    title: "This sign-in method is turned off",
    message: "The site owner needs to enable it in Firebase Console → Authentication → Sign-in method. Guest learning still works.",
  },
  "auth/configuration-not-found": {
    title: "Anonymous sign-in is not enabled",
    message: "The site owner needs to enable Anonymous in Firebase Console → Authentication → Sign-in method.",
  },
  "auth/unauthorized-domain": {
    title: "This domain isn't authorised",
    message: "The site owner needs to add this domain under Firebase Console → Authentication → Settings → Authorized domains.",
  },
  "auth/credential-already-in-use": {
    title: "That account already has progress",
    message: "Sign in to the existing account instead. You can choose to keep both histories on the next screen.",
  },
  "auth/requires-recent-login": {
    title: "Please sign in again",
    message: "For security, this change needs a recent sign-in. Sign out and back in, then retry.",
  },
  "auth/internal-error": {
    title: "Sign-in hit an unexpected problem",
    message: "Try once more. If it keeps happening, continue as a guest and let the site owner know.",
  },
  "auth/invalid-verification-code": {
    title: "That code didn't match",
    message: "Check the code and try again.",
  },
  "auth/quota-exceeded": {
    title: "Daily sign-in limit reached",
    message: "Firebase has paused sign-in for today. Guest practice still works.",
  },
  "auth/admin-restricted-operation": {
    title: "Sign-up is restricted",
    message: "This deployment does not allow that kind of account yet. Continue as a guest instead.",
  },
};

const fallback: Omit<FriendlyAuthError, "code"> = {
  title: "We couldn't complete that",
  message: "Something interrupted sign-in. Try again, or continue as a guest — guest progress is saved on this device.",
};

export function toFriendlyAuthError(error: unknown): FriendlyAuthError {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  const known = byCode[code];
  return { code: code.replace(/^auth\//, "") || "unknown", ...(known ?? fallback) };
}

export function friendlyAuthMessage(error: unknown) {
  return toFriendlyAuthError(error).message;
}
