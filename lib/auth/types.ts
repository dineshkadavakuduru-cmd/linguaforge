export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  isAnonymous: boolean;
  /** True when the app is running without Firebase configuration. */
  isDemo: boolean;
  provider: "demo" | "anonymous" | "password" | "google" | "apple";
}

export const DEMO_UID = "local-guest";
