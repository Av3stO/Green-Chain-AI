# GreenChain AI — UI/UX Audit

## Current Findings
1. **Landing Page Positioning:** The current `ColdEmailCrowdHero` uses a cartoon Open Peeps crowd animation designed for cold-email marketing rather than an enterprise ESG & green-finance intelligence platform. Replacing it with a clean, interactive Verdant Bliss SaaS product preview strengthens B2B credibility and eliminates external SVG asset dependencies.
2. **Dark Mode Fragility:** `frontend/src/app/globals.css` uses `!important` overrides (e.g. `html.dark .bg-white`, `html.dark .text-slate-900`) which can clash with intentional dark-surface styling. Components should use consistent semantic surface tokens and clean `dark:` classes.
3. **AppShell & Navigation:** `AppShell.tsx` has a fixed `lg:w-64` sidebar without collapse toggle, breadcrumbs, or quick role/profile context. Adding collapsible sidebar state, breadcrumbs, and cleaner responsive spacing improves usability across desktop, tablet, and mobile.
4. **Workspace Density & Empty States:**
   - `/partner` and `/reviewer` feel sparse when only 1–2 seeded items exist.
   - `/admin` displays raw JSON in System Settings instead of grouped SaaS configuration panels.
   - `/trust-and-verification` uses the generic 4-card `PublicInfoPage` template despite trust & verification being GreenChain AI's primary differentiator.
5. **Type Safety & Lint:** `eslint` reports 118 errors (mostly `@typescript-eslint/no-explicit-any` and 2 `react-hooks/refs` errors in `corbel-sales-dashboard.tsx`).
