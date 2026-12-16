"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Leaf, LogOut, Menu, X } from "lucide-react";
import { api, User } from "@/lib/api";
import { LanguageSwitcher } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";

export function Navbar({
  user,
  activeRole,
}: {
  user: User | null;
  activeRole?: string;
}) {
  const router = useRouter();
  const tNav = useTranslations("Navigation");
  const tCommon = useTranslations("Common");
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#B2C8A2]/40 bg-white/90 backdrop-blur-md dark:border-[#243D2F] dark:bg-[#0E1B14]/90">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-5">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4C8C4A] text-white shadow-sm transition group-hover:bg-[#3d733b]">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                GreenChain <span className="text-[#4C8C4A] dark:text-[#A8D8B9]">AI</span>
              </span>
              <span className="ml-2 hidden rounded-full bg-[#E1F5A9] px-2 py-0.5 text-[11px] font-semibold text-[#1E3B1D] sm:inline-block dark:bg-[#1D3526] dark:text-[#E1F5A9]">
                Verdant ESG
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <Link
              href="/partners"
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeRole === "partners"
                  ? "bg-[#A8D8B9]/30 text-[#1F4A23] dark:text-[#E1F5A9]"
                  : "text-slate-600 hover:bg-[#A8D8B9]/15"
              }`}
            >
              {tNav("partners")}
            </Link>
            <Link
              href="/blog"
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeRole === "blog"
                  ? "bg-[#A8D8B9]/30 text-[#1F4A23] dark:text-[#E1F5A9]"
                  : "text-slate-600 hover:bg-[#A8D8B9]/15"
              }`}
            >
              {tNav("blog")}
            </Link>
            <Link
              href="/contact"
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeRole === "contact"
                  ? "bg-[#A8D8B9]/30 text-[#1F4A23] dark:text-[#E1F5A9]"
                  : "text-slate-600 hover:bg-[#A8D8B9]/15"
              }`}
            >
              {tNav("contact")}
            </Link>
            {user && (
              <Link
                href={`/${user.role}`}
                className="rounded-lg bg-[#4C8C4A]/10 px-3 py-1.5 text-sm font-semibold text-[#4C8C4A] dark:text-[#A8D8B9]"
              >
                {tCommon("workspace")}
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          <ThemeToggle />
          {user ? (
            <button
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{tNav("signOut")}</span>
            </button>
          ) : (
            <Link
              href="/auth"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#4C8C4A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3d733b]"
            >
              <span>{tNav("signIn")}</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle mobile navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-700 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 space-y-1 md:hidden dark:bg-[#0E1B14]">
          <Link href="/" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700">
            {tNav("home")}
          </Link>
          <Link href="/partners" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700">
            {tNav("partners")}
          </Link>
          <Link href="/blog" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700">
            {tNav("blog")}
          </Link>
          <Link href="/contact" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700">
            {tNav("contact")}
          </Link>
          {user && (
            <>
              <Link href={`/${user.role}`} onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-semibold text-[#4C8C4A]">
                {tCommon("workspace")} ({user.role})
              </Link>
              <button onClick={handleLogout} className="w-full text-left rounded-lg px-3 py-2 text-sm font-medium text-red-600">
                {tNav("signOut")}
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}
