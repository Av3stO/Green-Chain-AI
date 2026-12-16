"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Handshake,
  Landmark,
  Leaf,
  Mail,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ColdEmailCrowdHero } from "@/components/ui/cold-email-crowd-hero";
import { RuixenGradientFooter } from "@/components/ui/ruixen-gradient-footer";
import { CinematicIntro } from "@/components/CinematicIntro";

const VERDANT_FOOTER_STOPS = [
  { offset: 0, color: "#14261A" },
  { offset: 0.25, color: "#4C8C4A" },
  { offset: 0.5, color: "#A8D8B9" },
  { offset: 0.72, color: "#E1F5A9" },
  { offset: 0.88, color: "#F6E2B5" },
  { offset: 1, color: "#E1F5A900" },
];

const DEMO_ACCOUNTS = [
  {
    role: "sme" as const,
    labelKey: "smeOption" as const,
    email: "sme@greenchain.demo",
    desc: "ABC Sustainable Manufacturing — upload utility bills, run AI extraction, calculate ESG & Finance Readiness, earn ECO tokens & match partners.",
    icon: Building2,
    route: "/sme",
    featured: true,
    tint: "vb-tint-forest",
  },
  {
    role: "reviewer" as const,
    labelKey: "reviewerLabel" as const,
    email: "reviewer@greenchain.demo",
    desc: "Inspect evidence & anomaly flags, record review decisions, anchor credentials.",
    icon: ClipboardCheck,
    route: "/reviewer",
    featured: false,
    tint: "vb-tint-mint",
  },
  {
    role: "investor" as const,
    labelKey: "investorOption" as const,
    email: "investor@greenchain.demo",
    desc: "Configure investment mandate, inspect explainable SME matches & shortlist.",
    icon: Landmark,
    route: "/investor",
    featured: false,
    tint: "vb-tint-sand",
  },
  {
    role: "partner" as const,
    labelKey: "partnerLabel" as const,
    email: "partner@greenchain.demo",
    desc: "SunGrid Solar — manage partner profile, services, and SME collaboration requests.",
    icon: Handshake,
    route: "/partner",
    featured: false,
    tint: "vb-tint-lime",
  },
  {
    role: "admin" as const,
    labelKey: "adminLabel" as const,
    email: "admin@greenchain.demo",
    desc: "Verify partners, configure ECO rules, monitor AI agent runs & audit logs.",
    icon: Settings,
    route: "/admin",
    featured: false,
    tint: "",
  },
];

const WORKFLOW_STEPS = [
  { num: "01", titleKey: "step1Title" as const, descKey: "step1Desc" as const, tint: "vb-tint-mint" },
  { num: "02", titleKey: "step2Title" as const, descKey: "step2Desc" as const, tint: "vb-tint-sand" },
  { num: "03", titleKey: "step3Title" as const, descKey: "step3Desc" as const, tint: "vb-tint-lime" },
  { num: "04", titleKey: "step4Title" as const, descKey: "step4Desc" as const, tint: "vb-tint-mint" },
  { num: "05", titleKey: "step5Title" as const, descKey: "step5Desc" as const, tint: "vb-tint-sand" },
];

export default function HomePage() {
  const router = useRouter();
  const { syncFromUser } = useI18n();
  const tL = useTranslations("Landing");
  const tA = useTranslations("Authentication");
  const tC = useTranslations("Common");
  const tN = useTranslations("Navigation");
  const tD = useTranslations("Disclaimers");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("sme@greenchain.demo");
  const [password, setPassword] = useState("GreenChainDemo!2026");
  const [role, setRole] = useState<"sme" | "investor" | "partner">("sme");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<any>(null);
  const [credentialQuery, setCredentialQuery] = useState("");

  useEffect(() => {
    api
      .health()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user =
        mode === "login"
          ? await api.login(email, password)
          : await api.register(name, email, password, role);
      syncFromUser(user.preferred_language);
      router.push(`/${user.role}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to reach API server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail: string, route: string) {
    setError(null);
    setLoading(true);
    try {
      const user = await api.login(demoEmail, "GreenChainDemo!2026");
      syncFromUser(user.preferred_language);
      router.push(route);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Demo login failed.");
    } finally {
      setLoading(false);
    }
  }

  function handleVerifySearch(e: React.FormEvent) {
    e.preventDefault();
    const id = credentialQuery.trim();
    if (id) router.push(`/verify/${encodeURIComponent(id)}`);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <CinematicIntro />
      <ColdEmailCrowdHero brand="GreenChain AI" />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:py-16 space-y-16">
        {/* Asymmetric Bento Grid: Demo Workspaces + Auth Card */}
        <section className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Public Credential Lookup Bento */}
            <form onSubmit={handleVerifySearch} className="vb-bento vb-tint-sand p-5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#2F4D37] dark:text-[#F6E2B5] mb-2">
                {tL("verifyLabel")}
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={credentialQuery}
                    onChange={(e) => setCredentialQuery(e.target.value)}
                    placeholder={tL("verifyPlaceholder")}
                    className="w-full rounded-xl border border-[#B2C8A2]/60 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-[#4C8C4A]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#14261A] px-5 py-2.5 text-sm font-semibold text-[#E1F5A9] transition hover:bg-[#23412D]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{tC("verify")}</span>
                </button>
              </div>
            </form>

            {/* Bento Demo Accounts */}
            <div id="demo-accounts" className="space-y-4 scroll-mt-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {tL("workspacesTitle")}
                  </h2>
                  <p className="text-sm font-medium text-slate-500 mt-0.5">
                    {tL("workspacesSub")}: <code className="font-mono font-bold">GreenChainDemo!2026</code>
                  </p>
                </div>
                {health && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E1F5A9] px-3 py-1 text-xs font-semibold text-[#14261A] dark:bg-[#193322] dark:text-[#E1F5A9]">
                    <span className="h-2 w-2 rounded-full bg-[#4C8C4A]" />
                    {tC("apiOnline")} ({health.blockchain_mode})
                  </span>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((acc) => {
                  const Icon = acc.icon;
                  const roleLabel =
                    acc.labelKey === "smeOption"
                      ? tA("smeOption")
                      : acc.labelKey === "investorOption"
                        ? tA("investorOption")
                        : acc.labelKey === "reviewerLabel"
                          ? tL("reviewerRole")
                          : acc.labelKey === "partnerLabel"
                            ? tL("partnerRole")
                            : tL("adminRole");
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoLogin(acc.email, acc.route)}
                      className={`vb-bento ${acc.tint} group flex flex-col justify-between p-5 text-left disabled:opacity-60 ${
                        acc.featured ? "sm:col-span-2" : ""
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2.5 text-lg font-extrabold">
                            <span
                              className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                                acc.featured
                                  ? "bg-[#E1F5A9] text-[#14261A]"
                                  : "bg-[#4C8C4A]/12 text-[#4C8C4A] dark:bg-[#A8D8B9]/15 dark:text-[#A8D8B9]"
                              }`}
                            >
                              <Icon className="h-5 w-5" />
                            </span>
                            <span>{roleLabel}</span>
                            {acc.featured && (
                              <span className="rounded-full bg-[#E1F5A9] px-3 py-0.5 text-xs font-bold text-[#14261A]">
                                {tL("primaryFlow")}
                              </span>
                            )}
                          </span>
                          <ArrowRight className="h-4 w-4 opacity-60 transition group-hover:translate-x-1 group-hover:opacity-100" />
                        </div>
                        <p
                          className={`text-sm font-medium leading-relaxed ${
                            acc.featured ? "text-white/95" : "text-slate-600"
                          }`}
                        >
                          {acc.desc}
                        </p>
                      </div>
                      <p
                        className={`mt-4 font-mono text-xs font-semibold ${
                          acc.featured ? "text-[#E1F5A9]" : "text-slate-500"
                        }`}
                      >
                        {acc.email}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Elevated Auth Bento */}
          <div id="auth-portal" className="lg:col-span-5 scroll-mt-8">
            <div className="vb-bento p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6E2B5] px-3 py-1 text-xs font-bold text-[#3B2E12] dark:bg-[#2F2817] dark:text-[#F6E2B5]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{tA("badge")}</span>
                </span>
                <span className="text-xs text-slate-500">{tA("securityNote")}</span>
              </div>

              <div className="flex rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`flex-1 rounded-xl py-2 text-sm font-semibold transition ${
                    mode === "login"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tA("signInTab")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setEmail("");
                    setPassword("");
                    setError(null);
                  }}
                  className={`flex-1 rounded-xl py-2 text-sm font-semibold transition ${
                    mode === "register"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tA("registerTab")}
                </button>
              </div>

              <form onSubmit={handleAuth} className="space-y-4">
                {mode === "register" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        {tA("fullName")}
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Priya Sharma"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#4C8C4A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        {tA("accountType")}
                      </label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as "sme" | "investor" | "partner")}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#4C8C4A]"
                      >
                        <option value="sme">{tA("smeOption")}</option>
                        <option value="investor">{tA("investorOption")}</option>
                        <option value="partner">{tA("partnerOption")}</option>
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {tA("email")}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#4C8C4A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {tA("password")}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tA("passwordHint")}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#4C8C4A]"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#4C8C4A] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3d733b] disabled:opacity-60"
                >
                  {loading
                    ? tA("signingIn")
                    : mode === "login"
                      ? tA("signInBtn")
                      : tA("registerBtn")}
                </button>
              </form>

              <div className="space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#4C8C4A] dark:text-[#A8D8B9] shrink-0" />
                  <span>{tA("bullet1")}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Leaf className="h-4 w-4 text-[#4C8C4A] dark:text-[#A8D8B9] shrink-0" />
                  <span>{tA("bullet2")}</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Bento Strip */}
        <section id="how-it-works-section" className="space-y-5 scroll-mt-8">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#4C8C4A] dark:text-[#A8D8B9]">
                {tL("cycleEyebrow")}
              </p>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {tL("cycleTitle")}
              </h2>
            </div>
            <Link
              href="/how-it-works"
              className="text-xs font-semibold text-[#4C8C4A] dark:text-[#A8D8B9] hover:underline"
            >
              {tL("exploreWorkflow")}
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WORKFLOW_STEPS.map((w) => (
              <div key={w.num} className={`vb-bento ${w.tint} p-5 space-y-2.5`}>
                <span className="inline-block rounded-lg bg-[#14261A]/10 px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#14261A] dark:bg-white/10 dark:text-[#E1F5A9]">
                  {w.num}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">{tL(w.titleKey)}</h3>
                <p className="text-sm font-medium leading-relaxed text-slate-600">{tL(w.descKey)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Editorial Bento: Trust + Disclaimers + Journal & Contact */}
        <section className="grid gap-5 lg:grid-cols-3">
          <div className="vb-bento vb-tint-mint p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <FileSearch className="h-5 w-5 text-[#4C8C4A] dark:text-[#A8D8B9]" />
              <span>{tL("evidenceTitle")}</span>
            </h2>
            <p className="text-sm font-medium leading-relaxed text-slate-600">
              {tL("evidenceDesc")}
            </p>
            <Link
              href="/trust-and-verification"
              className="inline-block text-sm font-bold text-[#4C8C4A] dark:text-[#A8D8B9] hover:underline"
            >
              {tL("evidenceLink")}
            </Link>
          </div>

          <div className="vb-bento vb-tint-sand p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-slate-900">
              {tD("title")}
            </h2>
            <ul className="space-y-2 text-sm font-medium leading-relaxed text-slate-600">
              <li>• {tD("line1")}</li>
              <li>• {tD("line2")}</li>
              <li>• {tD("line3")}</li>
            </ul>
          </div>

          <div className="vb-bento vb-tint-lime p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <h2 className="text-xl font-extrabold text-slate-900">
                {tL("journalTitle")}
              </h2>
              <p className="text-sm font-medium text-slate-600">
                {tL("journalDesc")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/blog"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#14261A] px-4 py-2.5 text-sm font-bold text-[#E1F5A9] hover:bg-[#23412D]"
              >
                <BookOpen className="h-4 w-4" />
                <span>{tL("readBlog")}</span>
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#4C8C4A]/40 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-slate-50"
              >
                <Mail className="h-4 w-4" />
                <span>{tL("contactUs")}</span>
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="vb-bento p-6 sm:p-8 space-y-5">
          <h2 className="text-xl font-extrabold text-slate-900">Frequently Asked Questions</h2>
          <div className="grid gap-4 md:grid-cols-3 text-xs sm:text-sm">
            <div className="space-y-1">
              <p className="font-bold text-slate-900">Does AI compute ESG scores?</p>
              <p className="text-slate-600">No. AI only assists with document extraction and Q&amp;A. Deterministic Python rules compute all ESG and Finance Readiness scores.</p>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-slate-900">Are ECO Tokens a cryptocurrency?</p>
              <p className="text-slate-600">No. ECO Tokens are non-tradable, simulated sustainability engagement credits with no monetary value or exchange.</p>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-slate-900">What is stored on the blockchain?</p>
              <p className="text-slate-600">Only credential IDs and SHA-256 manifest hashes (using the local simulator by default). All bills and PII stay off-chain.</p>
            </div>
          </div>
        </section>
      </main>

      <RuixenGradientFooter
        gradientHeight="26vh"
        stops={VERDANT_FOOTER_STOPS}
        className="relative z-10 border-t border-[#B2C8A2]/40 bg-white/80 pt-8 px-4 sm:px-6 dark:border-[#223B2D] dark:bg-[#0E1B14]"
      >
        <div className="mx-auto max-w-7xl flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500">
          <p className="font-semibold text-slate-700">
            GreenChain AI — Verdant Bliss Prototype v1.0
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/how-it-works" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              {tN("howItWorks")}
            </Link>
            <Link href="/partners" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              {tN("partners")}
            </Link>
            <Link href="/blog" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              {tN("blog")}
            </Link>
            <Link href="/contact" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              {tN("contact")}
            </Link>
            <Link href="/for-smes" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              {tN("forSmes")}
            </Link>
            <Link href="/for-investors" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              {tN("forInvestors")}
            </Link>
            <Link href="/pricing" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              Pricing
            </Link>
            <Link href="/trust-and-verification" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              {tN("trust")}
            </Link>
            <Link href="/about" className="hover:text-[#4C8C4A] dark:hover:text-[#A8D8B9]">
              {tN("about")}
            </Link>
          </div>
        </div>
      </RuixenGradientFooter>
    </div>
  );
}
