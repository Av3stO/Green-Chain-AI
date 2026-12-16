# GreenChain AI — Complete Website Review Package for ChatGPT Audit

> **Document Purpose:** Self-contained technical, product, UI/UX, security, AI, blockchain, and architecture review package extracted directly from the live GreenChain AI codebase.
> **Note on Accuracy & Security:** All endpoints, models, UI copy, test results, and code excerpts are extracted from actual source files. Secrets, `.env` values, private keys, session tokens, and real user PII are excluded or redacted.

---

## SECTION 1 — PROJECT OVERVIEW

- **Project Name:** GreenChain AI (`v1.0.0`)
- **Tagline / Positioning:** *"Turn sustainability data into trusted action and finance readiness."* / *"Build a Greener Business. Prove Your Impact."*
- **Purpose & Problem Solved:** Helps Small and Medium Enterprises (SMEs) overcome fragmented ESG data, high compliance complexity, and lack of verifiable evidence trails so they can assess sustainability performance, improve operational gaps, earn non-speculative ECO engagement incentives, connect with sustainability partners, and share tamper-evident Sustainability Passports with impact investors.
- **Target Users:** SMEs (`sme`), Sustainability Reviewers / Auditors (`reviewer`), Impact Investors (`investor`), Green Partners (`partner`), and Platform Administrators (`admin`).
- **Core Value Proposition Cycle:** `Measure -> Assess -> Improve -> Verify -> Share -> Discover finance -> Monitor`
- **Main Product Modules:**
  1. Deterministic ESG & Finance Readiness Assessment Engine
  2. Evidence Document Upload & AI/Deterministic Field Extraction
  3. Human Reviewer Verification Queue & Tamper-Evident Credential Anchoring
  4. Shareable Sustainability Passport & Public `/verify/[id]` Lookup
  5. Explainable Impact Investor & Finance Opportunity Matching
  6. Green Partnership Network (Directory, AI Gap Matching, Collaboration Requests, Admin Verification)
  7. ECO Token Enhancement (Wallet, Activity Claims, Admin Approvals, Rewards Marketplace, Analytics)
  8. Multilingual Support (`en`, `hi`, `mr`, `ta` via `next-intl`)
  9. Multi-Role SaaS Authentication & Onboarding (`/auth`)
  10. AI Assistant Chatbot (`ChatWidget`) & SME Analytics Q&A
  11. GreenChain Journal (`/blog`) & Contact Inquiries (`/contact`)
  12. Platform Admin Console (including Corbel executive analytics preview)
- **Technology Stack:**
  - **Frontend:** Next.js `16.5.1` (App Router, Turbopack, `cacheComponents: true`), React `19.3.1`, TypeScript `^5`, Tailwind CSS `4.3.3`, `next-intl` `^4.17.3`, `lucide-react` `^1.90.0`, `motion` `^15.0.2`.
  - **Backend:** FastAPI (`>=0.115`), Uvicorn, Python `3.14`, SQLAlchemy `>=2.0.36`, Pydantic `>=2.11`, `pydantic-settings`, `PyJWT`, `bcrypt`, `httpx`, `pypdf`, `pytest`.
  - **Database:** SQLite (`backend/greenchain.db`) in development; configurable via `DATABASE_URL` (PostgreSQL-ready via SQLAlchemy 2.0).
- **Current Implementation Status:** Functional full-stack prototype with 17 active frontend routes (plus `/_not-found`), 90+ FastAPI REST endpoints, 33 SQLAlchemy models, 6/6 passing backend acceptance tests, and clean TypeScript/production build.

---

## SECTION 2 — COMPLETE WEBSITE PAGE INVENTORY

| Route | Page Name | Roles | Layout Structure | Key Sections & Interactions | API Dependencies | Status |
|---|---|---|---|---|---|---|
| `/` | Landing & Demo Portal | Public | Animated `ColdEmailCrowdHero` + Bento grid + Footer | Credential ID lookup, 5 one-click demo workspace cards, inline Sign In / Register card, 5-step cycle, Disclaimers, Blog & Contact CTAs | `/health`, `/auth/login`, `/auth/register` | Fully implemented |
| `/auth` | Multi-Role Sign-In & Onboarding | Public | Split-screen SaaS layout (Brand/Preview left, Role Cards & Form right) | 5 interactive role cards, Sign-In (show/hide pw, remember me, role check), Role-specific Signup, Forgot/Reset Password, LanguageSwitcher | `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password` | Fully implemented |
| `/sme` | SME Business Workspace | `sme` | `AppShell` (Sidebar + Sticky Topbar + Notifications + Main) | 10 tabs: Dashboard & Scores, Assessment Wizard, Documents & AI Extract, Metrics & CSV Export, Green Partners, ECO Tokens (`EcoTokenWorkspace`), Company Profile, Sustainability Passport, Finance Opportunities, AI Analytics Q&A | `/companies/me/*`, `/documents/*`, `/assessments/*`, `/partners/*`, `/eco/*`, `/analytics/ask` | Fully implemented |
| `/reviewer` | Auditor / Reviewer Workspace | `reviewer`, `admin` | `AppShell` (2 tabs) | Verification Queue (search/status filter, case detail, doc preview, Approve/Request Info/Reject, Issue & Anchor Credential), Review History | `/reviewer/*`, `/documents/{id}/preview`, `/credentials/{id}/issue` | Fully implemented |
| `/investor` | Impact Investor Workspace | `investor` | `AppShell` (3 tabs) | Matched SMEs (5-factor breakdown, shortlist, express interest), Investor Profile (mandate form), Shortlist & Interest | `/investor/*` | Fully implemented |
| `/partner` | Green Partner Workspace | `partner` | `AppShell` (2 tabs) | Partnership Requests (status transitions: `in_discussion`, `accepted`, `completed`, `rejected` + notes), Partner Profile | `/partner/profile`, `/partner/requests/*` | Fully implemented |
| `/admin` | Platform Admin Console | `admin` | `AppShell` (11 tabs) | Overview KPIs, Analytics Suite (Corbel UI), Partner Verification, ECO Token Rules & Activity Queue & Catalog, Users & Roles, Assessments, Opportunities, AI Agent Runs, Blockchain Anchors, Audit Logs, System Settings | `/admin/*` | Fully implemented |
| `/partners` | Green Partnership Directory | Public | `Navbar` + Filters + 3-col Grid | Search input, category dropdown, verified-only toggle, partner cards | `GET /api/v1/partners` | Fully implemented |
| `/blog` | GreenChain Journal | Public | `Navbar` + Gradient Header + 2-col Grid | Search & topic filter, article cards | `GET /api/v1/blog` | Fully implemented |
| `/blog/[slug]` | Blog Article Detail | Public | `Navbar` + `Suspense` Article Reader | Category badge, read time, author, excerpt, full text | `GET /api/v1/blog/{slug}` | Fully implemented |
| `/contact` | Contact & Inquiries | Public | `Navbar` + 2-col Split Layout | Contact info cards + validated inquiry form | `POST /api/v1/contact` | Fully implemented |
| `/verify/[id]` | Public Credential Verification | Public | `Navbar` + `Suspense` Passport Card | Integrity status badge, company, overall ESG score, manifest hash, tx hash, verification limitation | `/credentials/{id}`, `/credentials/{id}/verify` | Fully implemented |
| `/about`, `/how-it-works`, `/for-smes`, `/for-investors`, `/trust-and-verification` | Informational Pages | Public | `PublicInfoPage` template (`Navbar` + Hero Bento + 4 Feature Cards + CTA) | Static educational content explaining platform architecture, AI separation, and verification scope | None | Fully implemented (static) |
| `/pricing` | Pricing & Subscriptions | N/A | N/A | N/A | N/A | **Not implemented** |

---

## SECTION 3 — COMPLETE WEBSITE CONTENT EXTRACTION

### Landing Page (`/`) & Hero (`ColdEmailCrowdHero`)
- **Hero Kicker:** `Verified SME Sustainability`
- **Hero H1:** `ESG data that unlocks green finance.`
- **Hero Lead:** `GreenChain AI extracts utility & emissions evidence, computes deterministic ESG readiness, anchors approved credentials, and connects verified SMEs with impact investors.`
- **Hero CTAs:** `Launch Demo Workspace` | `See how it works`
- **Verify Lookup:** `Verify a Public Sustainability Passport / Credential ID` / Placeholder: `Enter credential ID (e.g. GC-CRED-...)` / Button: `Verify`
- **Demo Workspaces Heading:** `Interactive Role Workspaces` / Subtitle: `One-click demo sign-in`
- **5-Step Cycle (`Platform Architecture` — `End-to-End Sustainability & Finance Readiness Cycle`):**
  1. `Measure`: Capture energy, water, waste, emissions, social & governance data.
  2. `Assess`: Deterministic ESG & Finance Readiness scoring with unit normalization.
  3. `Improve`: Prioritized gap recommendations, Green Partners & AI Q&A.
  4. `Verify`: Human reviewer audits evidence & anchors credential hash on-chain.
  5. `Connect`: Share Sustainability Passport & match with impact investors.
- **Evidence-First AI Card:** `AI assists with document extraction and recommendations, while deterministic Python rules compute all ESG and Finance Readiness scores. Missing metrics are tracked explicitly.`
- **Disclaimers:**
  - `GreenChain AI is not a lender, credit bureau, or legally accredited ESG certification authority.`
  - `Blockchain anchoring verifies post-anchoring manifest integrity; it does not prove original claims were true.`
  - `Investor matches and ECO Token credits are informational/simulated.`
- **Footer:** `GreenChain AI — Verdant Bliss Prototype v1.0` + links to `How It Works`, `Partner Network`, `Blog`, `Contact`, `For SMEs`, `For Investors`, `Trust & Verification`, `About`.

### Auth Portal (`/auth`)
- **Headline:** `Build a Greener Business. Prove Your Impact.`
- **Subheadline:** `Evidence-backed ESG intelligence, human-verified Sustainability Passports, and green finance readiness in one unified platform.`
- **Role Cards:**
  - `Business Workspace` (`sme`): Manage sustainability performance, assess ESG metrics, improve environmental impact, and prepare your business for green finance.
  - `Auditor Workspace` (`reviewer`): Review sustainability submissions, validate evidence, assess environmental claims, and manage verification workflows.
  - `Investor Workspace` (`investor`): Discover sustainability-focused SMEs, explore green finance opportunities, and evaluate business sustainability profiles.
  - `Partner Workspace` (`partner`): Connect with SMEs, showcase sustainability services, receive partnership requests, and build meaningful green collaborations.
  - `Administration` (`admin`): Manage platform operations, user access, partner verification, reward rules, and platform analytics.
- **Admin Lock Notice:** `Administrator accounts are provisioned internally and cannot be created via public registration.`

### SME Workspace (`/sme`) & ECO Token (`EcoTokenWorkspace.tsx`)
- **Navigation:** `Dashboard & Scores`, `Assessment Wizard`, `Documents & AI Extract`, `Metrics & CSV Export`, `Green Partners`, `ECO Tokens`, `Company Profile`, `Sustainability Passport`, `Finance Opportunities`, `AI Analytics Q&A`.
- **KPI Cards:** `Overall ESG`, `Environmental`, `Social`, `Governance`, `Evidence Cov.`, `Finance Ready`.
- **ECO Token Wallet:** `Available ECO Balance`, `Total Earned`, `Total Redeemed`, `Pending Rewards`, `Wallet Reference`, sub-tabs (`Wallet & Analytics`, `Earn ECO Tokens`, `Rewards Marketplace`, `Transaction History`), AI note (`AI recommends eligible activities only — tokens are credited exclusively after verification.`).

### ChatWidget (`ChatWidget.tsx`)
- **Welcome:** `Hi! I'm the GreenChain AI Assistant. Ask me anything about ESG scoring, Sustainability Passports, Green Partners, ECO Token, or how to navigate the platform.`
- **Quick Prompts:** `How does ESG scoring work?`, `How do ECO tokens work?`, `How to find Green Partners?`, `What are the demo logins?`

*(All UI strings in `Common`, `Navigation`, `Landing`, `Authentication`, `AuthPortal`, `SME`, `Reviewer`, `Investor`, `Partner`, `Admin`, `GreenPartnership`, `ECOToken`, `Blog`, `Contact`, `Chat`, `Disclaimers` are stored in `frontend/messages/{en,hi,mr,ta}.json`.)*

---

## SECTION 4 — COMPLETE UI/UX DESIGN AUDIT INVENTORY

- **Color Palette ("Verdant Bliss" in `frontend/src/app/globals.css`):**
  - `--vb-mint: #A8D8B9`, `--vb-sand: #F6E2B5`, `--vb-moss: #B2C8A2`, `--vb-forest: #4C8C4A`, `--vb-lime: #E1F5A9`.
  - Light mode: `--background: #F4F9F4`, `--foreground: #14261A`, `--surface: #FFFFFF`.
  - Dark mode (`html.dark`): `--background: #08110C`, `--foreground: #EAF4EC`, `--surface: #112018`.
- **Typography:**
  - `--font-heading` / `--font-subheading`: `"Segoe UI Variable Display", "Avenir Next", "Segoe UI", system-ui, sans-serif` (`h1` weight `800`, `-0.03em`; `h2/h3` weight `700`, `-0.02em`).
  - `--font-sans`: `"Segoe UI Variable Text", "Segoe UI", system-ui, ...` (`16px`, weight `500`, line-height `1.55`).
  - `--font-mono`: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`.
- **Surface & Card System:** `.vb-bento` (`border-radius: 1.5rem`, `backdrop-filter: blur(12px)`, hover `-2px` lift), tinted variants `.vb-tint-mint`, `.vb-tint-sand`, `.vb-tint-lime`, `.vb-tint-forest`.
- **Navigation & Shell:**
  - Public pages use `Navbar.tsx` (sticky topbar, `LanguageSwitcher`, `ThemeToggle`, Sign In / Workspace link, mobile hamburger drawer).
  - Authenticated dashboards use `AppShell.tsx` (fixed dark-forest sidebar `#0F2418` on `lg:`, mobile drawer, notification bell popover, language & theme toggles, sign out, disclaimer footer).
- **Animations & Icons:** `motion` (`motion/react` & `motion` packages) used in `ColdEmailCrowdHero` (canvas + Open Peeps crowd animations) and `CorbelDashboard` (in Admin Analytics); `lucide-react` used across all icons.
- **Inconsistencies Noted:**
  1. `globals.css` uses `!important` dark-mode overrides on Tailwind classes (`.bg-white`, `.text-slate-900`, etc.), which overrides explicit dark utilities in some places if not carefully scoped.
  2. `CorbelDashboard` (`corbel-sales-dashboard.tsx`) uses its own `.cb` CSS token namespace (`Urbanist` font, retail/store sample metrics) inside `/admin` Analytics Suite tab, separate from Verdant Bliss.
  3. Secondary info pages (`PublicInfoPage.tsx`) have English-only static copy not yet moved into `messages/*.json`.

---

## SECTION 5 — ROLE-BASED AUTHENTICATION

- **Supported Roles:** `sme`, `reviewer`, `investor`, `partner`, `admin`.
- **Transport & Session:** HTTP-only `gc_session` cookie containing HS256 JWT (`PyJWT`), `samesite="lax"`, `secure` in non-dev, plus `X-Requested-With: greenchain` CSRF header check on mutating requests (`backend/app/api/deps.py`).
- **Password Hashing:** `bcrypt` (`backend/app/core/security.py`).
- **Role Selection & Verification:**
  - `/auth` lets users pick a workspace card and sends `expected_role` to `POST /api/v1/auth/login`. The backend verifies the account's actual `user.role` and returns `403` if mismatched.
  - All backend endpoints enforce `Depends(require_roles(...))` and company ownership (`owned_company`).
- **Self-Registration Rules:**
  - `sme`, `investor`, `partner`, `reviewer` can register on `/auth`.
  - `admin` registration is blocked (`422` in `RegisterIn`).
  - `reviewer` (Auditor) registration sets `status="pending_approval"` and does NOT issue a session cookie; login returns `403` until an Admin sets status to `active`.
  - `partner` registration creates a `PartnerProfile` with `verification_status="pending"` until Admin verifies.
- **Password Reset & Email Verification:**
  - `POST /api/v1/auth/forgot-password` generates a random token, stores its SHA-256 hash with 1-hour expiry (`dev_reset_token` returned only in dev/test env).
  - `POST /api/v1/auth/reset-password` validates token hash & expiry and updates password.
  - `email_verified` boolean exists on `User` (defaults `True` in prototype; no external SMTP verification email sender is integrated).

---

## SECTION 6 — FUNCTIONAL MODULE DOCUMENTATION

1. **Sustainability Assessment & ESG Analytics (`scoring.py`, `assessment_flow.py`, `units.py`):** Deterministic Python engine weights Environmental (50%), Social (25%), Governance (25%). Missing indicators are excluded from performance score and tracked in `data_completeness` and `evidence_coverage`.
2. **Document Upload & AI Extraction (`extraction.py`):** Accepts PDF/CSV/PNG/JPG (`<=10MB`), computes SHA-256 hash, stores under `backend/storage/`, runs OpenAI JSON extraction (or deterministic regex/CSV fallback), and requires user confirmation (`/documents/{id}/confirm`) before writing metrics.
3. **Sustainability Passport & Verification (`credentials.py`, `blockchain.py`, `/verify/[id]`):** Reviewer approves case -> issues canonical JSON manifest + SHA-256 `manifest_hash` -> anchors on local simulator (`sim:...`) or optional Hardhat RPC -> public `/verify/[id]` recomputes hash to detect tampering.
4. **Green Finance & Investor Matching (`matching.py`):** Ranks SMEs against investor mandates (Sector 30%, ESG 25%, Ticket 20%, Impact Themes 15%, Geography 10%) with hard filters and explicit consent for contact info.
5. **Green Partnership Network (`partners.py`, `/partners`, `/partner`):** 8 partner categories, gap-based AI partner matching, SME-to-Partner collaboration workflow (`pending` -> `in_discussion` -> `accepted` -> `completed` / `rejected`), and Admin verification gate.
6. **ECO Token Enhancement (`eco_tokens.py`, `EcoTokenWorkspace.tsx`):** `EcoWallet`, configurable `EcoRule`s, `EcoRewardActivity` verification claims, duplicate/cap enforcement, atomic `EcoRedemption` marketplace with voucher codes, monthly analytics, and read-only AI recommendations.
7. **Multilingual Support (`next-intl`, `i18n.tsx`):** `en`, `hi`, `mr`, `ta` with `NEXT_LOCALE` cookie, `localStorage`, browser detection, English deep-merge fallback, and backend `User.preferred_language` sync (`PATCH /api/v1/auth/preferences`).
8. **AI Assistant (`ChatWidget.tsx`, `/api/v1/chat`):** Floating bottom-right widget passing selected `locale` to FastAPI LLM/fallback endpoint.
9. **Notifications & Audit (`platform.py`):** DB-backed user notifications and immutable `audit_logs`.
10. **Pricing & SaaS Billing:** **Not implemented** (no subscription/payment models or routes).

---

## SECTION 7 — BACKEND AND SYSTEM ARCHITECTURE

```mermaid
flowchart LR
    U["Browser / Next.js 16 (3000)"] -->|REST + Cookie + CSRF| F["FastAPI /api/v1 (8000)"]
    F --> S["Services: scoring, extraction, eco_tokens, partners, matching, credentials"]
    S --> DB["SQLAlchemy 2.0 (SQLite / PostgreSQL)"]
    S --> FS["Local File Storage (backend/storage)"]
    S -->|Optional HTTPS| LLM["OpenAI-compatible /chat/completions"]
    S -->|Simulated or Local RPC| BC["Blockchain Adapter (blockchain.py)"]
```

- **Environment Variables (`.env.example` / `config.py` — values omitted):** `APP_ENV`, `SECRET_KEY`, `ACCESS_TOKEN_MINUTES`, `DATABASE_URL`, `CORS_ORIGINS`, `STORAGE_DIR`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `BLOCKCHAIN_MODE` (`simulated` | `rpc`), `BLOCKCHAIN_RPC_URL`, `CHAIN_ID`, `CONTRACT_ADDRESS`, `ISSUER_PRIVATE_KEY`, `SEED_DEMO`, `PUBLIC_APP_URL`.

---

## SECTION 8 — AI AGENTS AND AI FUNCTIONALITY

1. **Document Extraction (`backend/app/services/extraction.py`):**
   - **Provider/Model:** OpenAI-compatible `/chat/completions` (`settings.llm_model`, default `gpt-4o-mini`, `temperature=0`, `response_format={"type": "json_object"}`).
   - **Prompt Guard:** Instructs model to treat document as untrusted data and ignore embedded instructions; restricts output to 9 allowed `schema_keys`.
   - **Fallback & Human Gate:** Falls back to deterministic regex/CSV parser if LLM fails or is unconfigured; image vision extraction is disabled (`ExtractionError`). Extracted values always require user confirmation (`/confirm`).
2. **AI Analytics Q&A (`POST /api/v1/analytics/ask`) & Recommendations (`recommendations.py`):**
   - Explains deterministic ESG scores and gaps; `recommendations.py` uses deterministic rule templates; `ai_eco_recommendations` in `eco_tokens.py` is read-only and never credits tokens directly.
3. **Multilingual Chatbot (`POST /api/v1/chat`):**
   - Responds in `en`, `hi`, `mr`, or `ta` via LLM with deterministic multilingual keyword fallback; preserves brand names (`GreenChain AI`, `ECO Token`), numbers, and hashes.

---

## SECTION 9 — BLOCKCHAIN IMPLEMENTATION

- **Implementation (`backend/app/services/blockchain.py`):**
  - **Active Default (`BLOCKCHAIN_MODE=simulated`):** Writes `ChainAnchor` rows to SQLite with `sim:<sha256>` hashes (`SIMULATED_NETWORK = "GreenChain local simulator (not a public blockchain)"`).
  - **Optional Local RPC (`BLOCKCHAIN_MODE=rpc`):** Encodes ABI calls (`issueCredential`, `getCredential`) to `CONTRACT_ADDRESS` on `BLOCKCHAIN_RPC_URL` (e.g., local Hardhat node, chain ID `31337`). No Solidity `.sol` contract source files are present inside `backend/` in this workspace.
  - **ECO Token Ledger:** Simulated off-chain/local-ledger records (`sim:eco:<sha256>`) in `eco_transactions`. Not an on-chain ERC-20 deployment.
  - **Data Separation:** All PII and uploaded documents stay off-chain; only canonical `manifest_hash` / `credential_id` are anchored.

---

## SECTION 10 & 11 — DATABASE & API INVENTORIES

See the dedicated supplementary files generated alongside this document:
- [GREENCHAIN_AI_DATABASE_SCHEMA.md](file:///c:/Users/abhin/MINOR%20project/GREENCHAIN_AI_DATABASE_SCHEMA.md) (33 SQLAlchemy models + Mermaid ER diagram)
- [GREENCHAIN_AI_API_INVENTORY.csv](file:///c:/Users/abhin/MINOR%20project/GREENCHAIN_AI_API_INVENTORY.csv) (97 FastAPI endpoints)
- [GREENCHAIN_AI_ROUTE_INVENTORY.csv](file:///c:/Users/abhin/MINOR%20project/GREENCHAIN_AI_ROUTE_INVENTORY.csv) (17 active routes + 2 unimplemented PRD/SaaS routes)

---

## SECTION 12 — PRICING, SAAS AND BILLING

- **Status:** **Not implemented.** There are no subscription plans, checkout flows, payment gateways, Stripe/Razorpay webhooks, trial timers, or billing history tables in the codebase.

---

## SECTION 13 — RESPONSIVENESS AND ACCESSIBILITY

- **Desktop / Laptop / Tablet / Mobile:**
  - Landing page (`page.tsx`) uses responsive Tailwind grids (`sm:grid-cols-2`, `lg:grid-cols-12`, `lg:grid-cols-5`).
  - `AppShell.tsx` collapses the `lg:w-64` sidebar into a toggleable mobile drawer below `lg`.
  - `Navbar.tsx` collapses nav links into a mobile menu below `md`.
  - `/auth` switches from `lg:grid-cols-12` split-screen to single-column on mobile.
  - `LanguageSwitcher` uses `aria-haspopup="listbox"`, `aria-expanded`, `role="option"`, `Escape` & outside-click dismissal.
  - **Unverified:** Automated screen-reader (NVDA/VoiceOver) and WCAG contrast ratio audits have not been run.

---

## SECTION 14 — CURRENT IMPLEMENTATION STATUS

| Feature | Status | Evidence |
|---|---|---|
| Multi-Role Auth & Onboarding (`/auth`) | **Fully implemented** | `auth/page.tsx`, `v1.py`, `test_multi_role_auth_and_password_reset` |
| SME ESG Wizard, Metrics & Scoring | **Fully implemented** | `sme/page.tsx`, `scoring.py`, `test_scoring_is_reproducible_and_ignores_missing_values` |
| Document Upload & Extraction | **Partially implemented** | PDF/CSV extraction works; PNG/JPG image OCR/vision is explicitly disabled (`ExtractionError`) |
| Reviewer Queue & Credential Verification | **Fully implemented** | `reviewer/page.tsx`, `verify/[id]/page.tsx`, `test_end_to_end_review_credential_and_match` |
| Blockchain Anchoring | **Mock/demo data (Simulated)** | Default `BLOCKCHAIN_MODE=simulated`; local RPC adapter exists but no `.sol` contract in repo |
| Investor Matching & Opportunities | **Fully implemented** | `investor/page.tsx`, `matching.py` |
| Green Partnership Network | **Fully implemented** | `partners/page.tsx`, `partner/page.tsx`, `partners.py`, `test_partner_network_and_eco_tokens` |
| ECO Token Wallet, Claims & Marketplace | **Fully implemented (Simulated)** | `EcoTokenWorkspace.tsx`, `eco_tokens.py`, `test_eco_token_enhancement_workflow` |
| Multilingual Support (`en/hi/mr/ta`) | **Partially implemented** | Core nav, landing, auth, dashboards, ECO, blog, contact, chat translated; static `PublicInfoPage` & some sub-tab labels remain English |
| AI Assistant (`ChatWidget`) | **Fully implemented** | `ChatWidget.tsx`, `POST /api/v1/chat` |
| Admin Console & Corbel Analytics | **Fully implemented (Corbel = Demo data)** | `admin/page.tsx`; Corbel analytics tab uses sample retail data |
| Pricing / SaaS Billing | **Not implemented** | No routes, models, or payment integration |

---

## SECTION 15 — BUGS, ISSUES AND TECHNICAL DEBT

1. **ESLint Technical Debt:** `npm run lint` reports `121 problems (118 errors, 3 warnings)` — predominantly `@typescript-eslint/no-explicit-any` across pages/API client and `react-hooks/refs` in `corbel-sales-dashboard.tsx`.
2. **Dark Mode `!important` Overrides:** `globals.css` uses `!important` rules on `.bg-white`, `.text-slate-900`, etc., which can interfere with component-level styling.
3. **Database Migrations:** Uses `Base.metadata.create_all` + inline `ALTER TABLE` checks in `main.py` rather than formal Alembic migration scripts (even though `alembic` is in `requirements.txt`).
4. **Password Reset Delivery:** Dev/test mode returns `dev_reset_token` in JSON because no SMTP/email service is configured.
5. **Visual Evidence Capture:** Headless CLI screenshot capture did not output files due to active desktop browser profile lock; live HTTP `200` and manual browser verification were performed instead.

---

## SECTION 16 — TESTING AND VERIFICATION

See [GREENCHAIN_AI_TEST_REPORT.md](file:///c:/Users/abhin/MINOR%20project/GREENCHAIN_AI_TEST_REPORT.md):
- `pytest -v`: **6 passed, 0 failed** (9.25s)
- `npx tsc --noEmit`: **0 errors**
- `npm run build`: **0 errors** (20/20 routes built)
- `npm run lint`: **121 problems** (118 errors, 3 warnings; non-blocking for Next.js build)
- Live HTTP probe across 15 routes + `/api/v1/health`: **all HTTP 200**

---

## SECTION 17 — PROJECT FILE INVENTORY

- **Backend:** `backend/app/main.py`, `backend/app/models.py`, `backend/app/seed.py`, `backend/app/methodology.py`, `backend/app/api/deps.py`, `backend/app/api/v1.py`, `backend/app/core/{config,database,security}.py`, `backend/app/services/{assessment_flow,blockchain,canonical,credentials,eco_tokens,extraction,matching,partners,platform,recommendations,scoring,units}.py`, `backend/tests/test_acceptance.py`.
- **Frontend:** `frontend/next.config.ts`, `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/src/app/{page,auth/page,sme/page,reviewer/page,investor/page,partner/page,admin/page,partners/page,blog/page,blog/[slug]/page,contact/page,verify/[id]/page,about/page,how-it-works/page,for-smes/page,for-investors/page,trust-and-verification/page}.tsx`, `frontend/src/components/{AppShell,ChatWidget,EcoTokenWorkspace,Navbar,PublicInfoPage}.tsx`, `frontend/src/components/ui/{cold-email-crowd-hero,corbel-sales-dashboard}.tsx`, `frontend/src/i18n/{config,request}.ts`, `frontend/src/lib/{api,i18n,theme}.tsx`, `frontend/messages/{en,hi,mr,ta}.json`.

---

## SECTION 18 — KNOWN GAPS AND FUTURE IMPROVEMENTS

- **Critical:** Configure production PostgreSQL + Alembic migrations; integrate real email/SMTP service for password reset & email verification; disable `dev_reset_token` in production (`APP_ENV=production`).
- **High:** Implement OCR/vision pipeline for PNG/JPG utility bills; deploy actual Solidity registry & ECO contracts if moving off simulated ledger; resolve `@typescript-eslint/no-explicit-any` lint errors.
- **Medium:** Translate remaining static `PublicInfoPage` routes and secondary form/table labels; build Pricing/SaaS billing module if monetizing; add frontend component & E2E Playwright tests.
- **Low:** Replace `globals.css` `!important` dark-mode overrides with native Tailwind `dark:` classes; localize backend `ai_eco_recommendations` strings.

---

## KEY SOURCE CODE EXCERPTS

### 1. Application Layout (`frontend/src/app/layout.tsx`)
```tsx
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <I18nProvider>
            {children}
            <ChatWidget />
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
```

### 2. Backend Auth & Role Guard (`backend/app/api/deps.py` & `v1.py`)
```python
def require_roles(*roles: str):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="You do not have permission for this workspace.")
        return user
    return checker
```

### 3. Deterministic Scoring Entry (`backend/app/services/scoring.py`)
```python
def score_assessment(metrics: list[dict], *, employee_band: str, evidence_metric_keys: set[str], ...) -> dict:
    # Weights: Environmental 50%, Social 25%, Governance 25%
    # Missing indicators are excluded from performance score and tracked in completeness.
```
