"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import { Navbar } from "@/components/Navbar";

const PLANS = [
  {
    name: "Starter",
    price: "Prototype Free",
    desc: "For single-site SMEs beginning structured ESG measurement and evidence collection.",
    features: [
      "1 SME Organization",
      "2 ESG Assessments per year",
      "100 MB Evidence Storage",
      "Deterministic ESG & Readiness Scoring",
      "Public Sustainability Passport Link",
      "ECO Token Wallet & Marketplace Access",
    ],
    cta: "Launch in Demo Mode",
    highlighted: false,
  },
  {
    name: "Growth",
    price: "Proposed Tier",
    desc: "For growing SMEs preparing for green loans, investor discovery, and multi-period audits.",
    features: [
      "Up to 3 Organizations / Facilities",
      "Unlimited Assessments & CSV Import",
      "1 GB Evidence Storage + AI Extraction",
      "Up to 5 Team Seats",
      "Priority Green Partner Matching",
      "Reviewer Verification & Anchoring",
    ],
    cta: "Preview Growth Workflow",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Proposed Tier",
    desc: "For supply-chain anchors, impact funds, and multi-entity sustainability programs.",
    features: [
      "Unlimited Organizations & Portfolios",
      "Dedicated Reviewer & Auditor Queues",
      "Custom ESG Methodology Versioning",
      "Unlimited Team Seats & Audit Exports",
      "Investor Discovery & Mandate Filters",
      "Configurable Local / Testnet RPC Anchoring",
    ],
    cta: "Contact Prototype Team",
    highlighted: false,
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={null} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 space-y-10">
        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E1F5A9] px-3 py-1 text-xs font-bold text-[#14261A]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>SaaS Plan Architecture (Prototype)</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900">
            Transparent Sustainability Readiness Plans
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Compare proposed Starter, Growth, and Enterprise entitlements for SMEs, investors, and partners.
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            <strong>Prototype Notice:</strong> Payment processing and automated billing are intentionally disabled in this evaluation build. All core workflows are testable via the Demo Portal.
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-3xl border p-6 sm:p-8 flex flex-col justify-between space-y-6 ${
                plan.highlighted
                  ? "border-[#4C8C4A] bg-gradient-to-b from-[#14261A] to-[#1D3827] text-white shadow-xl"
                  : "border-slate-200 bg-white text-slate-900"
              }`}
            >
              <div className="space-y-4">
                <div>
                  <p className={`text-xs font-bold uppercase tracking-wider ${plan.highlighted ? "text-[#E1F5A9]" : "text-[#4C8C4A]"}`}>
                    {plan.name}
                  </p>
                  <p className="mt-1 text-2xl font-extrabold">{plan.price}</p>
                  <p className={`mt-2 text-xs leading-relaxed ${plan.highlighted ? "text-white/80" : "text-slate-600"}`}>
                    {plan.desc}
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className={`h-4 w-4 shrink-0 ${plan.highlighted ? "text-[#E1F5A9]" : "text-[#4C8C4A]"}`} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href={plan.name === "Enterprise" ? "/contact" : "/auth"}
                className={`block w-full rounded-xl py-2.5 text-center text-xs font-bold transition ${
                  plan.highlighted
                    ? "bg-[#E1F5A9] text-[#14261A] hover:bg-[#F6E2B5]"
                    : "bg-[#14261A] text-[#E1F5A9] hover:bg-[#23412D]"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
