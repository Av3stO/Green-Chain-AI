# GreenChain AI

**Turn sustainability data into trusted action and finance readiness.**

GreenChain AI is a prototype sustainability intelligence and green-finance readiness platform for small and medium-sized enterprises (SMEs). It combines deterministic ESG & Finance Readiness scoring, AI-assisted (with deterministic fallback) document extraction, human-in-the-loop verification, tamper-evident credential anchoring, and explainable investor matching.

> **Disclaimer:** GreenChain AI is an engineering prototype. Scores are not official ESG ratings or legal certifications, matches are informational (not investment advice or loan guarantees), and blockchain anchoring proves post-anchoring manifest integrity—not that underlying claims were originally true.

---

## Architecture

- **Frontend (`frontend/`)**: Next.js 16 (App Router), TypeScript, Tailwind CSS, Lucide icons. Proxies `/api/v1/*` to the FastAPI backend so `gc_session` cookies remain same-origin.
- **Backend (`backend/`)**: FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, bcrypt, pypdf, pytest.
- **Database**: SQLite (`backend/greenchain.db`) by default; configurable to PostgreSQL via `DATABASE_URL`.
- **Blockchain**: Local development simulator (`BLOCKCHAIN_MODE=simulated`) by default, with optional EVM RPC adapter (`BLOCKCHAIN_MODE=rpc`).

---

## Quick Start (Local Development)

### 1. Backend
```powershell
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
*(If multiple Python versions are installed, use the Python environment with `backend/requirements.txt` installed.)*

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Or from the project root:
```powershell
npm run dev:backend
npm run dev:frontend
```
Open **http://localhost:3000** in Google Chrome.

---

## Development Demo Accounts

When `SEED_DEMO=true` and `APP_ENV=development`, the backend seeds fictional demo accounts (password: `GreenChainDemo!2026`):

| Role | Email | Workspace |
| :--- | :--- | :--- |
| **SME Company** | `sme@greenchain.demo` | `/sme` |
| **ESG Reviewer** | `reviewer@greenchain.demo` | `/reviewer` |
| **Impact Investor** | `investor@greenchain.demo` | `/investor` |
| **Platform Admin** | `admin@greenchain.demo` | `/admin` |

---

## Running Tests

```powershell
cd backend
python -m pytest -v
```
```powershell
cd frontend
npm run build
```
