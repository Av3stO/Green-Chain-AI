"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Navbar } from "@/components/Navbar";

const TRUST_STEPS = [
  {
    step: "STEP 1 — Data Submission",
    summary: "SME submits sustainability metrics and supporting evidence.",
    detail: "Companies record electricity, renewable share, water, waste, emissions, safety training, and governance policies per reporting period.",
  },
  {
    step: "STEP 2 — Evidence Extraction",
    summary: "AI assists in extracting information from supported documents.",
    detail: "PDFs and CSVs are stored privately off-chain with SHA-256 checksums. AI or deterministic parsers extract candidate fields with confidence scores.",
  },
  {
    step: "STEP 3 — Data Confirmation",
    summary: "The SME reviews and confirms extracted information.",
    detail: "Extracted fields never enter ESG calculations automatically; an authorized SME user must review, correct if needed, and confirm each metric.",
  },
  {
    step: "STEP 4 — Deterministic Calculation",
    summary: "The scoring engine calculates ESG results using a versioned methodology.",
    detail: "Python rules (esg-prototype-v1) compute Environmental (50%), Social (25%), and Governance (25%) scores separately from Data Completeness and Evidence Coverage.",
  },
  {
    step: "STEP 5 — Human Review",
    summary: "An authorised reviewer inspects claims, supporting evidence and anomalies.",
    detail: "Reviewers examine anomaly flags, document previews, and completeness before recording Approve, Request Info, or Reject with a logged reason.",
  },
  {
    step: "STEP 6 — Credential Issuance",
    summary: "An approved record produces a canonical credential manifest.",
    detail: "GreenChain AI builds a deterministic JSON manifest containing only approved summary fields and computes its SHA-256 manifest_hash.",
  },
  {
    step: "STEP 7 — Blockchain Anchoring",
    summary: "The manifest hash and credential reference are anchored using the configured network mode.",
    detail: "Only the credential ID and manifest hash are written to the local blockchain simulator or configured local RPC contract—never raw bills or PII.",
  },
  {
    step: "STEP 8 — Public Verification",
    summary: "Anyone with an authorised public credential ID can verify the record's integrity and status.",
    detail: "The verifier recomputes the manifest hash and compares it against the anchored record to detect tampering or revocation.",
  },
];

const EVIDENCE_TIERS = [
  { name: "Self-reported", desc: "Entered manually by the SME without an attached file yet." },
  { name: "AI-extracted", desc: "Parsed by an LLM or deterministic extractor; marked unconfirmed until reviewed." },
  { name: "User-confirmed", desc: "Reviewed and explicitly confirmed by an authorized SME user." },
  { name: "Document-supported", desc: "Linked to a SHA-256 hashed PDF/CSV evidence file in off-chain storage." },
  { name: "Reviewer-confirmed", desc: "Audited and approved by an independent Sustainability Reviewer." },
];

export default function TrustAndVerificationPage() {
  const [openStep, setOpenStep] = useState<number>(0);
  const [health, setHealth] = useState<any>(null);
  const [credId, setCredId] = useState("");
  const [lookup, setLookup] = useState<{ cred: any; verify: any } | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.health().then(setHealth).catch(() => {});
  }, []);

  async function runLookup(targetId: string) {
    const clean = targetId.trim();
    if (!clean) return;
    setBusy(true);
    setLookupErr(null);
    setLookup(null);
    try {
      const [cred, verify] = await Promise.all([api.getCredential(clean), api.verifyCredential(clean)]);
      setLookup({ cred, verify });
    } catch (err) {
      setLookupErr(err instanceof ApiError ? err.message : "Credential not found or unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={null} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 space-y-12">
        {/* 1. Trust Centre Hero */}
        <section className="vb-bento vb-tint-forest p-8 sm:p-12 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#E1F5A9]">
            <ShieldCheck className="h-4 w-4" />
            <span>GreenChain Trust Centre • {health?.blockchain_mode === "rpc" ? "Local RPC Chain" : "Local Blockchain Simulation — Not a Public Blockchain"}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Trust every record. Understand every claim.
          </h1>
          <p className="max-w-3xl text-sm sm:text-base leading-relaxed text-[#D5E6DA]">
            GreenChain AI combines evidence-backed sustainability data, deterministic calculations, independent human review and tamper-evident credential records to help businesses share sustainability information more transparently.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a href="#verify-lookup" className="rounded-xl bg-[#E1F5A9] px-5 py-2.5 text-sm font-bold text-[#14261A] hover:bg-[#F6E2B5]">
              Verify a Credential
            </a>
            <a href="#trust-architecture" className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20">
              Explore the Verification Process
            </a>
            <Link href="/auth" className="rounded-xl border border-white/25 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
              Open Interactive Demo
            </Link>
          </div>
        </section>

        {/* 2. Interactive 8-Step Trust Architecture */}
        <section id="trust-architecture" className="space-y-5 scroll-mt-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#4C8C4A]">End-to-End Integrity Pipeline</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">8-Step Verification Architecture</h2>
          </div>
          <div className="space-y-2.5">
            {TRUST_STEPS.map((item, idx) => {
              const open = openStep === idx;
              return (
                <div key={item.step} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenStep(open ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#4C8C4A]">{item.step}</p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">{item.summary}</p>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 text-sm text-slate-600">
                      {item.detail}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. Credential Lookup & Interactive Verification Demo */}
        <section id="verify-lookup" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5 scroll-mt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Public Credential Lookup &amp; Integrity Check</h2>
              <p className="text-xs text-slate-500">
                Enter an issued Credential ID to verify its manifest SHA-256 hash and revocation status against the backend.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runLookup(credId);
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={credId}
                onChange={(e) => setCredId(e.target.value)}
                placeholder="Enter Credential ID (e.g. GC-CRED-...)"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#4C8C4A]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#4C8C4A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#3d733b] disabled:opacity-50"
            >
              {busy ? "Verifying..." : "Verify Integrity"}
            </button>
          </form>

          {lookupErr && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{lookupErr}</span>
            </div>
          )}

          {lookup && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">
                  {lookup.cred?.manifest?.company?.name || "Verified SME"} — <span className="font-mono">{lookup.cred?.credential_id}</span>
                </p>
                <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold ${lookup.verify?.verified ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-800"}`}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {lookup.verify?.verified ? "Verified (Integrity Match)" : `Failed / ${lookup.cred?.status}`}
                </span>
              </div>
              <p className="font-mono break-all text-slate-600">Manifest Hash: {lookup.cred?.manifest_hash}</p>
              <p className="font-mono break-all text-slate-600">TX Hash: {lookup.cred?.tx_hash} ({lookup.cred?.network_label})</p>
              <Link href={`/verify/${lookup.cred?.credential_id}`} className="inline-flex items-center gap-1 font-bold text-[#4C8C4A] hover:underline">
                <span>Open Full Public Certificate</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </section>

        {/* 4. Honest Blockchain Explanation + 5-Tier Evidence Classification */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="vb-bento vb-tint-sand p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-700" />
              <span>What blockchain proves — and what it does not</span>
            </h2>
            <p className="text-sm font-medium text-slate-700 leading-relaxed">
              Blockchain anchoring can demonstrate that a recorded manifest has not changed since it was anchored. It does not independently prove that the original sustainability claims were accurate.
            </p>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li>• Only canonical SHA-256 manifest hashes and credential IDs are anchored.</li>
              <li>• Private company utility bills, employee records, and PII stay strictly off-chain.</li>
              <li>• Active network mode: <strong>{health?.blockchain_mode === "rpc" ? "Local RPC Chain" : "Local blockchain simulation — not a public blockchain"}</strong>.</li>
            </ul>
          </div>

          <div className="vb-bento vb-tint-mint p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-[#4C8C4A]" />
              <span>5-Tier Evidence Classification</span>
            </h2>
            <div className="space-y-2 text-xs">
              {EVIDENCE_TIERS.map((tier) => (
                <div key={tier.name} className="rounded-xl bg-white/80 p-2.5 border border-emerald-200/60">
                  <span className="font-bold text-slate-900">{tier.name}: </span>
                  <span className="text-slate-600">{tier.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Trust & Security Controls */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Lock className="h-5 w-5 text-[#4C8C4A]" />
            <span>Security, Privacy &amp; Governance Safeguards</span>
          </h2>
          <div className="grid gap-4 sm:grid-cols-3 text-xs text-slate-600">
            <div className="rounded-2xl bg-slate-50 p-4 space-y-1">
              <p className="font-bold text-slate-900">Role-Based Access &amp; Audit</p>
              <p>SMEs cannot self-approve credentials. Every review, issuance, revocation, and ECO transaction is recorded in immutable audit logs.</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 space-y-1">
              <p className="font-bold text-slate-900">Methodology Versioning</p>
              <p>Assessments store the exact formula version (`esg-prototype-v1`), keeping historical scores reproducible.</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 space-y-1">
              <p className="font-bold text-slate-900">Revocation &amp; Corrections</p>
              <p>Authorized reviewers can revoke compromised or corrected credentials, immediately surfacing revoked status on public verification.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
