# GreenChain AI — Product Improvement Plan

## Vision & Architecture Preservation
GreenChain AI is a sustainability intelligence and green-finance readiness SaaS platform for SMEs (`Measure → Assess → Improve → Verify → Connect → Monitor`). This plan upgrades the existing Next.js 16 + FastAPI + SQLAlchemy platform without rebuilding or breaking existing APIs, deterministic scoring, or role-based access control.

## Execution Roadmap
1. **Priority 1 — Foundation & Central Demo Dataset:**
   - Refine Verdant Bliss enterprise SaaS design tokens in `globals.css`, replace fragile dark-mode `!important` overrides where needed, and upgrade `AppShell` with collapsible sidebar, breadcrumbs, global search/filter support, and user profile menu.
   - Expand `backend/app/seed.py` into a central, idempotent, clearly labelled **DEMO DATA** dataset: 8+ fictional SMEs across sectors, 12+ deterministic assessments, sample evidence files, reviewer cases (pending/approved/rejected/more_info), 5+ investors, 10+ green partners, partnership requests, and consistent ECO wallets/claims/redemptions. Add an admin-only `POST /api/v1/admin/demo/reset` endpoint that preserves real user records.
2. **Priority 2 — SME & Reviewer Workspaces:**
   - Upgrade `/sme` with date range filters (`7d`, `30d`, `90d`, `12m`), visual ESG/energy/carbon/water/waste trend charts, drag-and-drop document upload with AI vs. user-confirmed badges, CSV import/export, digital Sustainability Passport card, and Finance Opportunity save/interest tracking.
   - Upgrade `/reviewer` with a 3-panel inspection interface (Left: company & metrics/checklist, Centre: document preview & extracted vs. confirmed values, Right: anomaly flags, validation, notes & decision controls) plus searchable history.
3. **Priority 3 — Trust & Verification Centre (`/trust-and-verification` & `/verify/[id]`):**
   - Transform `/trust-and-verification` into an interactive Trust Centre with an 8-step expandable architecture diagram, live credential lookup, interactive demo credential integrity check, honest blockchain scope explanation, and 5-tier evidence classification.
   - Upgrade `/verify/[id]` into a clean public verification certificate hiding private PII/documents.
4. **Priority 4 — ECO Token Ecosystem:**
   - Add ECO levels (`Green Starter` → `Impact Pioneer`) and verifiable achievements, expand activity rules across Environmental, Social, Governance, and Platform Engagement, and enhance the Rewards Marketplace & Admin reconciliation/adjustment controls.
5. **Priority 5 & 6 — Investor, Partner & Admin Consoles:**
   - Upgrade `/investor` with rich filters (sector, geography, ESG score, verification, themes) and detailed SME drawer/view.
   - Upgrade `/partner` into a full collaboration pipeline (`New → Under Discussion → Accepted → In Progress → Completed`) with analytics.
   - Upgrade `/admin` with grouped System Settings UI (replacing raw JSON), user/auditor approval controls, AI job & blockchain anchor monitors, and ECO reconciliation.
6. **Priority 7 — Public Website & SaaS Readiness:**
   - Upgrade `/` Landing Page with a sleek enterprise SaaS product dashboard preview (replacing the cartoon crowd hero) while keeping `"ESG data that unlocks green finance."`, FAQ, role previews, and CTAs.
   - Add `/pricing` (`Starter`, `Growth`, `Enterprise` plan-comparison prototype with payment activation explicitly disabled).
7. **Priority 8 — QA, Lint Debt & Verification:**
   - Fix `npm run lint` errors (`no-explicit-any` & hook issues), run `tsc --noEmit`, `npm run build`, and `pytest -v`.
