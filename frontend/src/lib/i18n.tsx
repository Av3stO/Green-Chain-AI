"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { NextIntlClientProvider } from "next-intl";
import { Check, ChevronDown, Globe } from "lucide-react";
import { api } from "@/lib/api";
import { DEFAULT_LOCALE, isSupportedLocale, LOCALE_LABELS, LOCALES, type Locale } from "@/i18n/config";
import enMessages from "../../messages/en.json";
import hiMessages from "../../messages/hi.json";
import mrMessages from "../../messages/mr.json";
import taMessages from "../../messages/ta.json";

export { LOCALE_LABELS, LOCALES, type Locale };

const MESSAGES: Record<Locale, typeof enMessages> = {
  en: enMessages,
  hi: hiMessages,
  mr: mrMessages,
  ta: taMessages,
};

function deepMergeFallback(base: any, override: any): any {
  const out: Record<string, any> = { ...base };
  for (const key of Object.keys(override || {})) {
    if (
      typeof override[key] === "object" &&
      override[key] !== null &&
      typeof base[key] === "object" &&
      base[key] !== null
    ) {
      out[key] = deepMergeFallback(base[key], override[key]);
    } else if (override[key] !== undefined && override[key] !== "") {
      out[key] = override[key];
    }
  }
  return out;
}

function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)NEXT_LOCALE=([^;]+)/);
  const val = match?.[1] ? decodeURIComponent(match[1]) : null;
  return isSupportedLocale(val) ? val : null;
}

function writeCookieLocale(loc: Locale) {
  if (typeof document === "undefined") return;
  document.cookie = `NEXT_LOCALE=${encodeURIComponent(loc)}; path=/; max-age=31536000; SameSite=Lax`;
}

interface I18nCtx {
  locale: Locale;
  setLocale: (loc: Locale, syncBackend?: boolean) => void;
  syncFromUser: (preferred?: string | null) => void;
}

const Ctx = createContext<I18nCtx>({
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  syncFromUser: () => {},
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    // 1. Cookie or localStorage
    const fromCookie = readCookieLocale();
    let saved: Locale | null = fromCookie;
    if (!saved) {
      try {
        const ls = window.localStorage.getItem("gc_locale");
        if (isSupportedLocale(ls)) saved = ls;
      } catch {
        // ignore
      }
    }
    // 2. Browser language detection on first visit
    if (!saved && typeof navigator !== "undefined") {
      const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
      for (const l of langs) {
        const base = l?.split("-")[0]?.toLowerCase();
        if (isSupportedLocale(base)) {
          saved = base;
          break;
        }
      }
    }
    const chosen = saved || DEFAULT_LOCALE;
    queueMicrotask(() => {
      setLocaleState(chosen);
      writeCookieLocale(chosen);
      document.documentElement.lang = chosen;
    });
  }, []);

  function setLocale(loc: Locale, syncBackend = true) {
    setLocaleState(loc);
    writeCookieLocale(loc);
    document.documentElement.lang = loc;
    try {
      window.localStorage.setItem("gc_locale", loc);
    } catch {
      // ignore
    }
    if (syncBackend) {
      api.updateLanguagePreference(loc).catch(() => {
        // Visitor not logged in; cookie persistence still applies
      });
    }
  }

  function syncFromUser(preferred?: string | null) {
    if (isSupportedLocale(preferred) && preferred !== locale) {
      setLocale(preferred, false);
    }
  }

  const mergedMessages = useMemo(
    () => (locale === "en" ? enMessages : deepMergeFallback(enMessages, MESSAGES[locale])),
    [locale]
  );

  return (
    <Ctx.Provider value={{ locale, setLocale, syncFromUser }}>
      <NextIntlClientProvider locale={locale} messages={mergedMessages} timeZone="Asia/Kolkata">
        {children}
      </NextIntlClientProvider>
    </Ctx.Provider>
  );
}

export function useI18n() {
  return useContext(Ctx);
}

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Select language (current: ${LOCALE_LABELS[locale]})`}
        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#B2C8A2]/60 bg-white/90 px-2.5 text-xs font-semibold text-[#14261A] shadow-2xs transition hover:bg-[#E1F5A9]/50 dark:border-[#2C4A39] dark:bg-[#14251C] dark:text-[#EAF4EC] dark:hover:bg-[#1E3528]"
      >
        <Globe className="h-3.5 w-3.5 text-[#4C8C4A] dark:text-[#A8D8B9] shrink-0" />
        <span className={compact ? "hidden sm:inline" : "inline"}>{LOCALE_LABELS[locale]}</span>
        <ChevronDown className={`h-3 w-3 opacity-70 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Supported languages"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-40 overflow-hidden rounded-2xl border border-[#B2C8A2]/50 bg-white p-1.5 shadow-xl dark:border-[#2C4A39] dark:bg-[#122119]"
        >
          {LOCALES.map((code) => {
            const active = code === locale;
            return (
              <li key={code} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    setLocale(code, true);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? "bg-[#4C8C4A] text-white"
                      : "text-slate-700 hover:bg-[#E1F5A9]/50 dark:text-[#EAF4EC] dark:hover:bg-[#1E3528]"
                  }`}
                >
                  <span>{LOCALE_LABELS[code]}</span>
                  {active && <Check className="h-3.5 w-3.5" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
