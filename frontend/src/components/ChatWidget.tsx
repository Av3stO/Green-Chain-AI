"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

interface Msg {
  id: string;
  role: "user" | "bot";
  text: string;
  mode?: string;
}

const QUICK_PROMPTS = [
  "How does ESG scoring work?",
  "How do ECO tokens work?",
  "How to find Green Partners?",
  "What are the demo logins?",
];

export function ChatWidget() {
  const t = useTranslations("Chat");
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    const userMsg: Msg = { id: `${Date.now()}-u`, role: "user", text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setBusy(true);
    try {
      const res = await api.chat(trimmed, locale);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-b`,
          role: "bot",
          text: res.reply,
          mode: res.mode,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-e`,
          role: "bot",
          text:
            err instanceof ApiError
              ? err.message
              : "Could not reach the assistant right now. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label={t("title")}
          className="flex h-[480px] max-h-[75vh] w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-3xl border border-[#4C8C4A]/30 bg-white shadow-2xl dark:border-[#2C4A39] dark:bg-[#112018]"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-[#4C8C4A] px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E1F5A9] text-[#14261A]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold leading-tight">{t("title")}</p>
                <p className="text-[11px] text-[#E1F5A9]">{t("subtitle")}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("close")}
              className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            <div className="flex flex-col items-start">
              <div className="max-w-[85%] rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed text-slate-800 dark:border-[#243D2F] dark:bg-[#0D1912] dark:text-[#EAF4EC]">
                {t("welcome")}
              </div>
            </div>
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-[#4C8C4A] text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-800 dark:border-[#243D2F] dark:bg-[#0D1912] dark:text-[#EAF4EC]"
                  }`}
                >
                  {m.text}
                </div>
                {m.mode && (
                  <span className="mt-1 px-1 text-[10px] text-slate-400">
                    {m.mode}
                  </span>
                )}
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4C8C4A]" />
                <span>...</span>
              </div>
            )}
          </div>

          {/* Quick Prompts */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-2 dark:border-[#243D2F]">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                disabled={busy}
                className="shrink-0 rounded-full border border-[#B2C8A2]/60 bg-[#E1F5A9]/50 px-2.5 py-1 text-[11px] font-semibold text-[#14261A] hover:bg-[#E1F5A9] dark:border-[#2C4A39] dark:bg-[#193322] dark:text-[#E1F5A9]"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-[#243D2F]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("placeholder")}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#4C8C4A]"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4C8C4A] text-white transition hover:bg-[#3d733b] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? t("close") : t("title")}
        className="flex h-14 items-center gap-2.5 rounded-full bg-[#4C8C4A] px-5 text-sm font-bold text-white shadow-xl transition hover:scale-105 hover:bg-[#3d733b]"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5 text-[#E1F5A9]" />}
        <span className="hidden sm:inline">{open ? t("close") : t("askBtn")}</span>
      </button>
    </div>
  );
}
