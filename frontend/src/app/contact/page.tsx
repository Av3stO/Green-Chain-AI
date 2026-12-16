"use client";

import { useState } from "react";
import { CheckCircle2, Mail, MapPin, MessageSquare, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError } from "@/lib/api";
import { Navbar } from "@/components/Navbar";

export default function ContactPage() {
  const tC = useTranslations("Contact");
  const tA = useTranslations("Authentication");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [topic, setTopic] = useState("SME Onboarding");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSent(null);
    try {
      const res = await api.submitContact({ name, email, organization, topic, message });
      setSent(res.message);
      setName("");
      setEmail("");
      setOrganization("");
      setMessage("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit your message.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={null} activeRole="contact" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl border border-[#B2C8A2]/50 bg-gradient-to-br from-[#A8D8B9]/30 via-[#F6E2B5]/30 to-[#E1F5A9]/25 p-6 space-y-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4C8C4A] dark:text-[#A8D8B9]">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>{tC("eyebrow")}</span>
              </p>
              <h1 className="text-3xl font-bold text-slate-900">
                {tC("title")}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600">
                {tC("subtitle")}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-sm">
              <p className="flex items-center gap-2.5 text-slate-700">
                <Mail className="h-4 w-4 text-[#4C8C4A] shrink-0" />
                <span>hello@greenchain.demo</span>
              </p>
              <p className="flex items-center gap-2.5 text-slate-700">
                <MapPin className="h-4 w-4 text-[#4C8C4A] shrink-0" />
                <span>Pune, Maharashtra, India (Prototype Pilot)</span>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4 shadow-xs">
              <h2 className="text-xl font-bold text-slate-900">{tC("formTitle")}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{tA("fullName")}</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Priya Sharma"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#4C8C4A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{tA("email")}</label>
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
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Organization (Optional)</label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="ABC Manufacturing"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#4C8C4A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Topic</label>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#4C8C4A]"
                  >
                    <option value="SME Onboarding">SME Onboarding</option>
                    <option value="Green Partnership Network">Green Partnership Network</option>
                    <option value="Investor Matching">Investor Matching</option>
                    <option value="Reviewer / Audit">Reviewer / Audit</option>
                    <option value="General Inquiry">General Inquiry</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Message</label>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us how we can help..."
                  className="w-full rounded-xl border border-slate-200 p-3.5 text-sm outline-none focus:border-[#4C8C4A]"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              {sent && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-[#4C8C4A] shrink-0" />
                  <span>{sent}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#4C8C4A] py-3 text-sm font-semibold text-white transition hover:bg-[#3d733b] disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>{busy ? "Sending..." : "Send Message"}</span>
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
