import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

/**
 * Next 16 removed `next lint`, so this project runs the ESLint CLI directly with
 * the same rule set the old command used. The lint script keeps the same scope
 * (app, components, lib) rather than suddenly linting scripts, tests and the
 * generated content JSON.
 */
export default [
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts", "functions/**"],
  },
  ...nextCoreWebVitals,
  {
    // eslint-config-next 16 pulls react-hooks v6, which adds this rule. Ten
    // existing mount-time effects deliberately read localStorage and then set
    // state (theme, dismissal flags, onboarding language) to avoid hydration
    // mismatch; rewriting them would change behaviour in a dependency-upgrade
    // commit. Off by name so the rest of the v6 rules stay active. See
    // docs/DEPENDENCY-RISK.md.
    rules: {
      "react-hooks/set-state-in-effect": "off",
    },
  },
];
