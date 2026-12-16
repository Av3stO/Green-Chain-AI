"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileCheck2,
  Landmark,
  Leaf,
  Lock,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { LanguageSwitcher } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";

const PROGRESS_METRICS = [
  { label: "Renewable Energy", value: 68, color: "bg-[#4C8C4A]" },
  { label: "Waste Reduction", value: 42, color: "bg-teal-600" },
  { label: "Water Efficiency", value: 76, color: "bg-emerald-700" },
];

export function EnterpriseHero() {
  const tNav = useTranslations("Navigation");
  const tLand = useTranslations("Landing");
  const reduceMotion = useReducedMotion();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const scrollToHowItWorks = () => {
    const el = document.getElementById("how-it-works-section");
    if (el) {
      el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    }
  };

  return (
    <section className="relative overflow-hidden border-b border-[#B2C8A2]/40 bg-gradient-to-b from-[#F5FAF5] via-white to-[#EEF6EE] dark:border-[#223B2D] dark:from-[#08110C] dark:via-[#0C1811] dark:to-[#08110C]">
      {/* Faint architectural grid + soft ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.12]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(76,140,74,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(76,140,74,0.08) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-6%] top-16 h-[420px] w-[420px] rounded-full bg-[#A8D8B9]/30 blur-3xl dark:bg-[#4C8C4A]/15"
      />

      {/* Top Navigation */}
      <header className="relative z-20 mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4C8C4A] text-white shadow-xs">
            <Leaf className="h-5 w-5" />
          </span>
          <span className="text-lg font-extrabold tracking-tight text-[#14261A] dark:text-[#EAF4EC]">
            GreenChain AI
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-[#B8D4BE]">
          <Link href="/how-it-works" className="hover:text-[#4C8C4A] transition-colors">{tNav("howItWorks")}</Link>
          <Link href="/partners" className="hover:text-[#4C8C4A] transition-colors">{tNav("partners")}</Link>
          <Link href="/trust-and-verification" className="hover:text-[#4C8C4A] transition-colors">{tNav("trust")}</Link>
          <Link href="/pricing" className="hover:text-[#4C8C4A] transition-colors">Pricing</Link>
          <Link href="/blog" className="hover:text-[#4C8C4A] transition-colors">{tNav("blog")}</Link>
          <Link href="/contact" className="hover:text-[#4C8C4A] transition-colors">{tNav("contact")}</Link>
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          <ThemeToggle />
          <Link
            href="/auth"
            className="hidden sm:inline-flex items-center rounded-xl border border-[#B2C8A2]/70 bg-white px-3.5 py-2 text-xs font-bold text-[#14261A] hover:bg-slate-50 transition dark:border-[#2C4A39] dark:bg-[#14251C] dark:text-[#EAF4EC]"
          >
            {tNav("signIn")}
          </Link>
          <a
            href="#demo-accounts"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#4C8C4A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#3d733b] transition"
          >
            <span>{tNav("tryDemo")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#B2C8A2]/60 bg-white text-slate-700 lg:hidden dark:border-[#2C4A39] dark:bg-[#14251C] dark:text-[#EAF4EC]"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="relative z-20 border-t border-slate-200 bg-white/95 px-4 py-3 space-y-1.5 lg:hidden dark:border-[#223B2D] dark:bg-[#0D1912]">
          <Link href="/how-it-works" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 dark:text-[#D5E6DA]">{tNav("howItWorks")}</Link>
          <Link href="/partners" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 dark:text-[#D5E6DA]">{tNav("partners")}</Link>
          <Link href="/trust-and-verification" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 dark:text-[#D5E6DA]">{tNav("trust")}</Link>
          <Link href="/pricing" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 dark:text-[#D5E6DA]">Pricing</Link>
          <Link href="/blog" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 dark:text-[#D5E6DA]">{tNav("blog")}</Link>
          <Link href="/contact" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 dark:text-[#D5E6DA]">{tNav("contact")}</Link>
          <div className="flex gap-2 pt-2">
            <Link href="/auth" className="flex-1 rounded-xl border border-slate-200 py-2 text-center text-xs font-bold text-slate-800 dark:border-[#2C4A39] dark:text-[#EAF4EC]">
              {tNav("signIn")}
            </Link>
            <a href="#demo-accounts" onClick={() => setMobileNavOpen(false)} className="flex-1 rounded-xl bg-[#4C8C4A] py-2 text-center text-xs font-bold text-white">
              {tNav("tryDemo")}
            </a>
          </div>
        </div>
      )}

      {/* Two-Column Hero Content */}
      <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-16 grid gap-10 lg:grid-cols-12 lg:items-center">
        {/* LEFT COLUMN — Messaging & Conversion */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="lg:col-span-6 space-y-6"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#4C8C4A]/25 bg-[#E1F5A9]/70 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#1F4A23] dark:border-[#2C4A39] dark:bg-[#193322] dark:text-[#E1F5A9]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{tLand("kicker")}</span>
          </span>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-[#14261A] dark:text-[#EAF4EC] leading-[1.06]">
            {tLand("heroTitlePre")}{" "}
            <span className="bg-gradient-to-r from-[#4C8C4A] to-[#1D6B48] bg-clip-text text-transparent dark:from-[#A8D8B9] dark:to-[#E1F5A9]">
              {tLand("heroTitlePost")}
            </span>
          </h1>

          <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-[#B8D4BE] max-w-xl">
            {tLand("heroLead")}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#demo-accounts"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14261A] px-5 py-3 text-sm font-bold text-[#E1F5A9] shadow-sm hover:bg-[#23412D] hover:-translate-y-0.5 transition dark:bg-[#E1F5A9] dark:text-[#14261A] dark:hover:bg-[#F6E2B5]"
            >
              <span>{tLand("ctaPrimary")}</span>
              <ArrowRight className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={scrollToHowItWorks}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#4C8C4A]/35 bg-white px-5 py-3 text-sm font-bold text-[#14261A] hover:bg-slate-50 transition dark:border-[#2C4A39] dark:bg-[#14251C] dark:text-[#EAF4EC]"
            >
              <span>{tLand("ctaSecondary")}</span>
            </button>
          </div>

          {/* 3 Trust Statements */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-semibold text-slate-600 dark:text-[#B8D4BE]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#4C8C4A] dark:text-[#A8D8B9] shrink-0" />
              <span>{tLand("trust1")}</span>
            </span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
            <span className="inline-flex items-center gap-1.5">
              <FileCheck2 className="h-4 w-4 text-[#4C8C4A] dark:text-[#A8D8B9] shrink-0" />
              <span>{tLand("trust2")}</span>
            </span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-[#4C8C4A] dark:text-[#A8D8B9] shrink-0" />
              <span>{tLand("trust3")}</span>
            </span>
          </div>
        </motion.div>

        {/* RIGHT COLUMN — Cohesive SaaS Dashboard Preview */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}
          className="lg:col-span-6"
        >
          <div className="rounded-2xl border border-[#B2C8A2]/70 bg-white/95 shadow-2xl overflow-hidden dark:border-[#243D2F] dark:bg-[#101E16]">
            {/* Window Chrome */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#F7FAF7] px-4 py-2.5 dark:border-[#223B2D] dark:bg-[#0D1912]">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-slate-800 dark:text-[#EAF4EC]">
                  GreenChain AI Workspace
                </span>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                Sample Workspace • Demo Data
              </span>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Row 1: ESG Score Card + Sustainability Progress */}
              <div className="grid gap-3.5 sm:grid-cols-12">
                {/* 1. ESG Score Card */}
                <div className="sm:col-span-5 rounded-xl border border-slate-200/80 bg-[#F4F9F4] p-3.5 space-y-2.5 dark:border-[#223B2D] dark:bg-[#14241B]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Overall ESG Score</span>
                    <Leaf className="h-3.5 w-3.5 text-[#4C8C4A]" />
                  </div>
                  <p className="text-3xl font-extrabold text-[#14261A] dark:text-[#EAF4EC]">
                    82<span className="text-sm font-semibold text-slate-500">/100</span>
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 pt-1 text-center text-[11px]">
                    <div className="rounded-lg bg-white px-1.5 py-1 border border-slate-100 dark:bg-[#0D1912] dark:border-[#223B2D]">
                      <p className="text-slate-500 text-[10px]">Env</p>
                      <p className="font-bold text-[#4C8C4A] dark:text-[#A8D8B9]">86</p>
                    </div>
                    <div className="rounded-lg bg-white px-1.5 py-1 border border-slate-100 dark:bg-[#0D1912] dark:border-[#223B2D]">
                      <p className="text-slate-500 text-[10px]">Soc</p>
                      <p className="font-bold text-slate-800 dark:text-[#EAF4EC]">78</p>
                    </div>
                    <div className="rounded-lg bg-white px-1.5 py-1 border border-slate-100 dark:bg-[#0D1912] dark:border-[#223B2D]">
                      <p className="text-slate-500 text-[10px]">Gov</p>
                      <p className="font-bold text-slate-800 dark:text-[#EAF4EC]">81</p>
                    </div>
                  </div>
                </div>

                {/* 2. Sustainability Progress */}
                <div className="sm:col-span-7 rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-2.5 dark:border-[#223B2D] dark:bg-[#14241B]">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Sustainability Progress
                  </span>
                  <div className="space-y-2.5">
                    {PROGRESS_METRICS.map((m) => (
                      <div key={m.label} className="space-y-1 text-xs">
                        <div className="flex justify-between font-semibold text-slate-700 dark:text-[#D5E6DA]">
                          <span>{m.label}</span>
                          <span className="font-mono">{m.value}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden dark:bg-[#0D1912]">
                          <motion.div
                            initial={reduceMotion ? { width: `${m.value}%` } : { width: 0 }}
                            animate={{ width: `${m.value}%` }}
                            transition={{ duration: 0.8, delay: 0.15, ease: "easeOut" }}
                            className={`h-full rounded-full ${m.color}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: Evidence Verification + Green Finance Readiness */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                {/* 3. Evidence Verification Card */}
                <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-2 dark:border-[#223B2D] dark:bg-[#14241B]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Evidence Verification</span>
                    <FileCheck2 className="h-3.5 w-3.5 text-[#4C8C4A]" />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                    <div className="rounded-lg bg-slate-50 p-1.5 dark:bg-[#0D1912]">
                      <p className="font-extrabold text-slate-900 dark:text-[#EAF4EC]">12</p>
                      <p className="text-[10px] text-slate-500 leading-tight">Docs Submitted</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-1.5 dark:bg-[#0D1912]">
                      <p className="font-extrabold text-slate-900 dark:text-[#EAF4EC]">9</p>
                      <p className="text-[10px] text-slate-500 leading-tight">AI Extracted</p>
                    </div>
                    <div className="rounded-lg bg-emerald-50 p-1.5 dark:bg-[#193322]">
                      <p className="font-extrabold text-[#4C8C4A] dark:text-[#E1F5A9]">6</p>
                      <p className="text-[10px] text-emerald-800 dark:text-[#A8D8B9] leading-tight">Confirmed</p>
                    </div>
                  </div>
                </div>

                {/* 4. Green Finance Readiness */}
                <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-2 dark:border-[#223B2D] dark:bg-[#14241B]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Green Finance Readiness</span>
                    <Landmark className="h-3.5 w-3.5 text-[#4C8C4A]" />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-[#EAF4EC]">Status: In Progress</span>
                    <span className="font-mono font-bold text-[#4C8C4A] dark:text-[#A8D8B9]">72%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden dark:bg-[#0D1912]">
                    <motion.div
                      initial={reduceMotion ? { width: "72%" } : { width: 0 }}
                      animate={{ width: "72%" }}
                      transition={{ duration: 0.85, delay: 0.25, ease: "easeOut" }}
                      className="h-full rounded-full bg-gradient-to-r from-[#4C8C4A] to-[#226B46]"
                    />
                  </div>
                </div>
              </div>

              {/* Row 3: Sustainability Passport + ECO Token Preview */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                {/* 5. Sustainability Passport */}
                <div className="rounded-xl border border-emerald-200/80 bg-[#14261A] p-3.5 text-white space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E1F5A9]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Sustainability Passport</span>
                    </span>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-[#E1F5A9]">
                      Demo
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-white/90">ID: GC-CRED-DEMO-2026</p>
                  <p className="flex items-center gap-1.5 text-[10px] text-[#A8D8B9]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E1F5A9] animate-pulse" />
                    <span>Manifest Hash Integrity (Local Simulator)</span>
                  </p>
                </div>

                {/* 6. ECO Token Preview */}
                <div className="rounded-xl border border-slate-200/80 bg-[#F6E2B5]/35 p-3.5 space-y-1.5 dark:border-[#223B2D] dark:bg-[#19281F]">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14261A] dark:text-[#E1F5A9]">
                      <Award className="h-3.5 w-3.5 text-[#4C8C4A]" />
                      <span>ECO Token Wallet</span>
                    </span>
                    <span className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300">
                      Demo Data
                    </span>
                  </div>
                  <p className="text-lg font-extrabold text-[#14261A] dark:text-[#EAF4EC]">165 ECO</p>
                  <p className="text-[11px] text-slate-600 dark:text-[#B8D4BE] truncate">
                    +50 ECO • Verified Energy Report (Non-Tradable)
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
