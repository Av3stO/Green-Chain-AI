"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Handshake,
  Leaf,
  Lock,
  Settings,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { LanguageSwitcher, useI18n } from "@/lib/i18n";

type RoleKey = "sme" | "reviewer" | "investor" | "partner" | "admin";

const ROLE_CONFIG: Record<
  RoleKey,
  {
    icon: any;
    demoEmail: string;
    accentBadge: string;
    accentBorder: string;
    accentBg: string;
    canRegister: boolean;
    previewMetrics: string[];
  }
> = {
  sme: {
    icon: Building2,
    demoEmail: "sme@greenchain.demo",
    accentBadge: "bg-emerald-500/20 text-[#E1F5A9] border-emerald-400/30",
    accentBorder: "border-[#4C8C4A] ring-2 ring-[#4C8C4A]/20",
    accentBg: "bg-[#4C8C4A]/10 text-[#4C8C4A]",
    canRegister: true,
    previewMetrics: ["ESG Readiness & Gap Wizard", "SHA-256 Utility Evidence", "ECO Token Wallet & Partners"],
  },
  reviewer: {
    icon: ShieldCheck,
    demoEmail: "reviewer@greenchain.demo",
    accentBadge: "bg-sky-500/20 text-sky-200 border-sky-400/30",
    accentBorder: "border-sky-600 ring-2 ring-sky-600/20",
    accentBg: "bg-sky-50 text-sky-700",
    canRegister: true,
    previewMetrics: ["Evidence Audit Queue", "Anomaly Flag Inspection", "Credential Hash Anchoring"],
  },
  investor: {
    icon: TrendingUp,
    demoEmail: "investor@greenchain.demo",
    accentBadge: "bg-teal-500/20 text-teal-200 border-teal-400/30",
    accentBorder: "border-teal-600 ring-2 ring-teal-600/20",
    accentBg: "bg-teal-50 text-teal-700",
    canRegister: true,
    previewMetrics: ["Mandate-Based SME Matching", "Explainable Fit Breakdown", "Shortlist & Contact Consent"],
  },
  partner: {
    icon: Handshake,
    demoEmail: "partner@greenchain.demo",
    accentBadge: "bg-lime-500/20 text-lime-200 border-lime-400/30",
    accentBorder: "border-emerald-700 ring-2 ring-emerald-700/20",
    accentBg: "bg-emerald-50 text-emerald-800",
    canRegister: true,
    previewMetrics: ["Verified Partner Profile", "Inbound SME Requests", "Collaborative Impact Tracking"],
  },
  admin: {
    icon: Settings,
    demoEmail: "admin@greenchain.demo",
    accentBadge: "bg-slate-500/20 text-slate-200 border-slate-400/30",
    accentBorder: "border-slate-700 ring-2 ring-slate-700/20",
    accentBg: "bg-slate-100 text-slate-800",
    canRegister: false,
    previewMetrics: ["Partner & Auditor Approvals", "ECO Reward Rules & Claims", "Audit Logs & Chain Monitor"],
  },
};

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score, label: "Weak", color: "bg-red-500" };
  if (score === 2) return { score, label: "Fair", color: "bg-amber-500" };
  if (score === 3) return { score, label: "Good", color: "bg-emerald-500" };
  return { score, label: "Strong", color: "bg-[#4C8C4A]" };
}

export default function AuthPortalPage() {
  const router = useRouter();
  const { syncFromUser } = useI18n();
  const tP = useTranslations("AuthPortal");
  const tA = useTranslations("Authentication");
  const tC = useTranslations("Common");

  const [selectedRole, setSelectedRole] = useState<RoleKey>("sme");
  const [view, setView] = useState<"login" | "register" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Role-specific registration fields
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("Manufacturing");
  const [location, setLocation] = useState("");
  const [companySize, setCompanySize] = useState("11-50");
  const [contactInfo, setContactInfo] = useState("");
  const [organization, setOrganization] = useState("");
  const [expertise, setExpertise] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [investorCategory, setInvestorCategory] = useState("impact_fund");
  const [areasOfInterest, setAreasOfInterest] = useState("");
  const [partnerCategory, setPartnerCategory] = useState("Sustainability Consultants");
  const [services, setServices] = useState("");
  const [description, setDescription] = useState("");

  // Forgot / reset password
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetStep, setResetStep] = useState<"request" | "confirm">("request");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const roleMeta = ROLE_CONFIG[selectedRole];
  const RoleIcon = roleMeta.icon;
  const strength = useMemo(() => passwordStrength(view === "forgot" ? newPassword : password), [view, newPassword, password]);

  const roleCards: { key: RoleKey; title: string; desc: string; cta: string }[] = [
    { key: "sme", title: tP("smeTitle"), desc: tP("smeDesc"), cta: tP("smeCta") },
    { key: "reviewer", title: tP("reviewerTitle"), desc: tP("reviewerDesc"), cta: tP("reviewerCta") },
    { key: "investor", title: tP("investorTitle"), desc: tP("investorDesc"), cta: tP("investorCta") },
    { key: "partner", title: tP("partnerTitle"), desc: tP("partnerDesc"), cta: tP("partnerCta") },
    { key: "admin", title: tP("adminTitle"), desc: tP("adminDesc"), cta: tP("adminCta") },
  ];

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const user = await api.login(email, password, selectedRole, rememberMe);
      syncFromUser(user.preferred_language);
      router.push(`/${user.role}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (selectedRole === "admin") return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const user = await api.register(name, email, password, selectedRole, {
        company_name: companyName,
        industry,
        location,
        company_size: companySize,
        contact_info: contactInfo,
        organization,
        expertise,
        qualifications,
        investor_category: investorCategory,
        areas_of_interest: areasOfInterest,
        partner_category: partnerCategory,
        services,
        description,
      });
      if (user.approval_required) {
        setNotice(
          "Auditor account registered and is pending Platform Administrator approval. You will be able to sign in once approved."
        );
        setView("login");
        return;
      }
      syncFromUser(user.preferred_language);
      router.push(`/${user.role}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (resetStep === "request") {
        const res = await api.forgotPassword(email);
        if (res.dev_reset_token) {
          setResetToken(res.dev_reset_token);
        }
        setNotice(res.message);
        setResetStep("confirm");
      } else {
        const res = await api.resetPassword(resetToken, newPassword);
        setNotice(res.message);
        setView("login");
        setResetStep("request");
        setPassword("");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Password reset failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F7FAF7] dark:bg-[#0B1610]">
      {/* LEFT SECTION — BRAND & WORKSPACE PREVIEW */}
      <aside className="relative lg:col-span-5 flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#14261A] via-[#1B3524] to-[#0F1F15] p-8 sm:p-10 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#4C8C4A]/25 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-[#A8D8B9]/15 blur-3xl" />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E1F5A9] text-[#14261A]">
              <Leaf className="h-5 w-5" />
            </span>
            <span>GreenChain AI</span>
          </Link>
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#E1F5A9]">
            v1.0
          </span>
        </div>

        <div className="relative z-10 my-10 space-y-6">
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight text-white">
              {tP("headline")}
            </h1>
            <p className="text-sm leading-relaxed text-[#D5E6DA]">
              {tP("subheadline")}
            </p>
          </div>

          {/* Dynamic Role Preview Card */}
          <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${roleMeta.accentBadge}`}>
                <RoleIcon className="h-3.5 w-3.5" />
                <span>{roleCards.find((r) => r.key === selectedRole)?.title}</span>
              </span>
              <span className="text-[11px] text-white/60">/{selectedRole}</span>
            </div>
            <ul className="space-y-2 text-xs text-white/90">
              {roleMeta.previewMetrics.map((m) => (
                <li key={m} className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#E1F5A9] shrink-0" />
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative z-10 space-y-1.5 border-t border-white/10 pt-5 text-xs text-white/70">
          <p className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#A8D8B9]" />
            <span>{tA("bullet1")}</span>
          </p>
          <p className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#A8D8B9]" />
            <span>{tA("bullet2")}</span>
          </p>
        </div>
      </aside>

      {/* RIGHT SECTION — INTERACTIVE ROLE SELECTION + AUTH CARD */}
      <main className="lg:col-span-7 flex flex-col justify-center p-6 sm:p-10 lg:p-12">
        <div className="mx-auto w-full max-w-2xl space-y-6">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#4C8C4A] dark:text-[#B8D4BE]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{tC("backToHome")}</span>
            </Link>
            <LanguageSwitcher />
          </div>

          {/* Interactive Role Selector */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#4C8C4A] dark:text-[#A8D8B9]">
              {tP("chooseWorkspace")}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {roleCards.map((card) => {
                const cfg = ROLE_CONFIG[card.key];
                const Icon = cfg.icon;
                const active = selectedRole === card.key;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => {
                      setSelectedRole(card.key);
                      setError(null);
                      if (card.key === "admin" && view === "register") {
                        setView("login");
                      }
                    }}
                    className={`group rounded-2xl border bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-sm dark:bg-[#122119] ${
                      active ? cfg.accentBorder : "border-slate-200 dark:border-[#223B2D]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${cfg.accentBg}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <ArrowRight className={`h-3.5 w-3.5 transition ${active ? "opacity-100 text-[#4C8C4A]" : "opacity-30 group-hover:opacity-70"}`} />
                    </div>
                    <p className="text-xs font-bold text-slate-900 dark:text-[#EAF4EC]">{card.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-[#B8D4BE]">{card.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auth Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5 dark:border-[#223B2D] dark:bg-[#122119]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-[#EAF4EC]">
                  {view === "login"
                    ? tP("welcomeBack")
                    : view === "register"
                      ? tP("createWorkspace")
                      : tP("resetTitle")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#B8D4BE]">
                  {roleCards.find((r) => r.key === selectedRole)?.cta}
                </p>
              </div>
              {view !== "forgot" && (
                <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-[#0F1F15]">
                  <button
                    type="button"
                    onClick={() => {
                      setView("login");
                      setError(null);
                    }}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      view === "login" ? "bg-white text-slate-900 shadow-2xs dark:bg-[#1B3124] dark:text-white" : "text-slate-600"
                    }`}
                  >
                    {tA("signInTab")}
                  </button>
                  {roleMeta.canRegister && (
                    <button
                      type="button"
                      onClick={() => {
                        setView("register");
                        setError(null);
                      }}
                      className={`rounded-lg px-3 py-1.5 transition ${
                        view === "register" ? "bg-white text-slate-900 shadow-2xs dark:bg-[#1B3124] dark:text-white" : "text-slate-600"
                      }`}
                    >
                      {tA("registerTab")}
                    </button>
                  )}
                </div>
              )}
            </div>

            {selectedRole === "admin" && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-[#223B2D] dark:bg-[#16281E] dark:text-[#B8D4BE]">
                {tP("adminLocked")}
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                {notice}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            {/* SIGN IN FORM */}
            {view === "login" && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{tA("email")}</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={roleMeta.demoEmail}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#4C8C4A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{tA("password")}</label>
                  <div className="relative">
                    <input
                      type={showPw ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={tA("passwordHint")}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[#4C8C4A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>{tP("rememberMe")}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setView("forgot");
                      setError(null);
                      setNotice(null);
                    }}
                    className="font-semibold text-[#4C8C4A] hover:underline"
                  >
                    {tP("forgotPassword")}
                  </button>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 rounded-xl bg-[#4C8C4A] py-2.5 text-sm font-bold text-white hover:bg-[#3d733b] disabled:opacity-60"
                  >
                    {busy ? tA("signingIn") : roleCards.find((r) => r.key === selectedRole)?.cta}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(roleMeta.demoEmail);
                      setPassword("GreenChainDemo!2026");
                    }}
                    className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Fill Demo
                  </button>
                </div>
              </form>
            )}

            {/* ROLE-SPECIFIC REGISTRATION FORM */}
            {view === "register" && roleMeta.canRegister && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {selectedRole === "partner" ? "Contact Person Name" : tA("fullName")}
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">{tA("email")}</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {selectedRole === "sme" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Company Name"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="Industry (e.g. Manufacturing)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Location (City, Country)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <select
                      value={companySize}
                      onChange={(e) => setCompanySize(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="1-10">1-10 employees</option>
                      <option value="11-50">11-50 employees</option>
                      <option value="51-200">51-200 employees</option>
                      <option value="201-500">201-500 employees</option>
                    </select>
                  </div>
                )}

                {selectedRole === "reviewer" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Audit Organization"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={qualifications}
                      onChange={(e) => setQualifications(e.target.value)}
                      placeholder="Qualifications / Credentials"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={expertise}
                      onChange={(e) => setExpertise(e.target.value)}
                      placeholder="Areas of Expertise (e.g. GHG, ISO 14001)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
                    />
                  </div>
                )}

                {selectedRole === "investor" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Organization / Institution"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <select
                      value={investorCategory}
                      onChange={(e) => setInvestorCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="impact_fund">Impact Fund</option>
                      <option value="green_bank">Green Bank / NBFC</option>
                      <option value="climate_vc">Climate VC</option>
                    </select>
                    <input
                      type="text"
                      value={areasOfInterest}
                      onChange={(e) => setAreasOfInterest(e.target.value)}
                      placeholder="Areas of Interest (comma-separated)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
                    />
                  </div>
                )}

                {selectedRole === "partner" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Partner Organization Name"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <select
                      value={partnerCategory}
                      onChange={(e) => setPartnerCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Sustainability Consultants">Sustainability Consultants</option>
                      <option value="Renewable Energy Providers">Renewable Energy Providers</option>
                      <option value="Environmental Auditors">Environmental Auditors</option>
                      <option value="Waste Management Organizations">Waste Management Organizations</option>
                    </select>
                    <input
                      type="text"
                      value={services}
                      onChange={(e) => setServices(e.target.value)}
                      placeholder="Sustainability Services (comma-separated)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Location"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Organization Description"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{tA("password")}</label>
                  <div className="relative">
                    <input
                      type={showPw ? "text" : "password"}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={tA("passwordHint")}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 pr-10 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {password && (
                    <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full ${strength.color}`} style={{ width: `${strength.score * 25}%` }} />
                      </div>
                      <span className="font-semibold text-slate-600">{tP("passwordStrength")}: {strength.label}</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#4C8C4A] py-2.5 text-sm font-bold text-white hover:bg-[#3d733b] disabled:opacity-60"
                >
                  {busy ? "..." : tA("registerBtn")}
                </button>
              </form>
            )}

            {/* FORGOT & RESET PASSWORD */}
            {view === "forgot" && (
              <form onSubmit={handleForgot} className="space-y-4">
                {resetStep === "request" ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">{tA("email")}</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Reset Token</label>
                      <input
                        type="text"
                        required
                        value={resetToken}
                        onChange={(e) => setResetToken(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">New Password</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setView("login");
                      setResetStep("request");
                    }}
                    className="text-xs font-semibold text-slate-600 hover:underline"
                  >
                    {tP("backToSignIn")}
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-[#4C8C4A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#3d733b]"
                  >
                    {resetStep === "request" ? tP("sendReset") : tP("completeReset")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
