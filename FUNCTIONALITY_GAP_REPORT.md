# GreenChain AI — Functionality Gap Report

| Area | Current State | Target State |
|---|---|---|
| **Demo Dataset (`seed.py`)** | Only 1 primary demo SME (`ABC Sustainable Manufacturing`), 1 partner, 1 investor, 2 opportunities | 8+ fictional SMEs across sectors, 12+ deterministic assessments, multi-status reviewer queue, 5+ investors, 10+ partners, consistent ECO wallets/claims/redemptions + Admin demo-reset endpoint |
| **Trust & Verification (`/trust-and-verification`)** | Static 4-card `PublicInfoPage` | Interactive 8-step Trust Centre, live credential lookup, interactive demo integrity check, 5-tier evidence classification, honest blockchain scope |
| **SME Workspace (`/sme`)** | Basic KPI cards, simple wizard, basic document list | Date filters (`7d/30d/90d/12m`), ESG/energy/emissions/water/waste visual charts, drag-and-drop upload, CSV import & export, enriched Sustainability Passport |
| **Reviewer Workspace (`/reviewer`)** | 2-column list + detail | 3-panel audit interface (Company/Metrics/Checklist | Document Preview/Extracted vs Confirmed | Flags/Notes/Decisions) + filterable history |
| **Partner Workspace (`/partner`)** | Basic profile form & request list | Full 5-stage pipeline (`New → Under Discussion → Accepted → In Progress → Completed`), partner analytics, conversion rate |
| **Admin Console (`/admin`)** | Basic overview, raw JSON settings | Grouped System Settings UI, auditor `pending_approval` activation, ECO reconciliation & wallet adjustment audit, demo reset |
| **ECO Token** | Wallet, rules, claims, marketplace, history | Add verifiable Levels (`Green Starter` → `Impact Pioneer`), Achievements, expanded ESG/Social/Governance rules, terms & refund/cancel tracking |
| **SaaS Pricing (`/pricing`)** | Not implemented | Clearly labelled `Starter`, `Growth`, `Enterprise` plan-comparison & entitlement prototype (payment disabled) |
