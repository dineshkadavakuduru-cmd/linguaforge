// Build-time environment validation.
//
// Cloud accounts are optional: with no Firebase config the app runs in a clearly
// labelled local mode, so a missing public config must not break `npm run build`
// during design review. It DOES fail a production/preview deployment, where
// running without auth would be a silent downgrade.
//
// Server secrets (OpenRouter, Admin) are strictly optional because the teaching
// corpus is static and the server fallbacks are discontinued.

const vercelEnv = process.env.VERCEL_ENV;
const isProduction = vercelEnv === "production";
const isPreview = vercelEnv === "preview";
// ENFORCE_ENV_VALIDATION=0 is the documented guest-only opt-out, so it has to be
// able to win over the Vercel environment. =1 forces the check anywhere.
const optedOut = process.env.ENFORCE_ENV_VALIDATION === "0";
const enforce = process.env.ENFORCE_ENV_VALIDATION === "1" || (!optedOut && (isProduction || isPreview));

const publicFirebase = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
];

const missing = publicFirebase.filter((key) => !process.env[key]?.trim());
const partial = missing.length > 0 && missing.length < publicFirebase.length;

const placeholder = (value) => /your-|example|changeme|placeholder|local-preview|^AIzaSyA-linguaforge/i.test(value || "");
const suspicious = publicFirebase.filter((key) => {
  const value = process.env[key]?.trim();
  return value && placeholder(value);
});

if (missing.length > 0) {
  const scope = partial ? "partially configured" : "not configured";
  console.warn(`\n[env] Firebase web config is ${scope}. Guest mode will still work.`);
  console.warn(`[env] Missing: ${missing.join(", ")}`);
  console.warn("[env] Copy .env.example to .env.local and paste the values from Firebase Console → Project settings → Your apps.\n");
}

if (suspicious.length > 0) {
  console.warn(`\n[env] These variables still contain template or placeholder text: ${suspicious.join(", ")}`);
}

if (enforce) {
  if (missing.length > 0 || suspicious.length > 0) {
    console.error("[env] Refusing to deploy cloud sign-in without a complete, real Firebase web config.");
    console.error("[env] Set every NEXT_PUBLIC_FIREBASE_* variable in the hosting provider, or intentionally deploy guest-only by setting ENFORCE_ENV_VALIDATION=0.");
    process.exit(1);
  }
} else if (optedOut && (isProduction || isPreview) && (missing.length > 0 || suspicious.length > 0)) {
  console.warn("[env] ENFORCE_ENV_VALIDATION=0: deploying guest-only on purpose. Accounts and cloud sync stay hidden on this deployment.");
}

if (process.env.OPENROUTER_API_KEY && !process.env.OPENROUTER_MODEL) {
  console.warn("[env] OPENROUTER_API_KEY is set but OPENROUTER_MODEL is empty; the server will use its default model.");
}

console.log(`[env] Checked environment for "${vercelEnv ?? "local"}". Auth mode: ${missing.length === 0 ? "cloud + guest" : "guest only"}.`);
