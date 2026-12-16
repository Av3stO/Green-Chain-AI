"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Landmark, Loader2, Send, SlidersHorizontal, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError, User } from "@/lib/api";
import { AppShell, NavItem } from "@/components/AppShell";

const INV_NAV_CONFIG = [
  { id: "matches", key: "matches" as const, icon: Sparkles },
  { id: "profile", key: "profile" as const, icon: SlidersHorizontal },
  { id: "shortlist", key: "shortlist" as const, icon: Bookmark },
];

export default function InvestorPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState("matches");
  const [dash, setDash] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [shortlist, setShortlist] = useState<any[]>([]);
  const [interests, setInterests] = useState<any[]>([]);
  const [profileForm, setProfileForm] = useState<any>({
    organization: "",
    investor_type: "impact_fund",
    sectors: "Manufacturing, Clean Energy",
    geographies: "India",
    min_ticket: 1000000,
    max_ticket: 25000000,
    currency: "INR",
    impact_themes: "energy efficiency, waste circularity",
    min_esg_score: 40,
    min_verification: "none",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const tI = useTranslations("Investor");
  const navItems: NavItem[] = INV_NAV_CONFIG.map((n) => ({
    id: n.id,
    label: tI(n.key),
    icon: n.icon,
  }));

  const loadAll = useCallback(async () => {
    try {
      const me = await api.me();
      if (me.role !== "investor") {
        router.push(`/${me.role}`);
        return;
      }
      setUser(me);
      const [d, m, sl, intr] = await Promise.all([
        api.investorDashboard(),
        api.investorMatches(),
        api.investorShortlist().catch(() => ({ shortlist: [] })),
        api.investorInterests().catch(() => ({ interests: [] })),
      ]);
      setDash(d);
      setMatches(m.matches || []);
      setShortlist(sl.shortlist || []);
      setInterests(intr.interests || []);

      if (d?.profile) {
        setProfileForm({
          organization: d.profile.organization || "",
          investor_type: d.profile.investor_type || "impact_fund",
          sectors: (d.profile.sectors || []).join(", "),
          geographies: (d.profile.geographies || []).join(", "),
          min_ticket: d.profile.min_ticket ?? 1000000,
          max_ticket: d.profile.max_ticket ?? 25000000,
          currency: d.profile.currency || "INR",
          impact_themes: (d.profile.impact_themes || []).join(", "),
          min_esg_score: d.profile.min_esg_score ?? 40,
          min_verification: d.profile.min_verification || "none",
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/");
        return;
      }
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load investor portal.",
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await api.saveInvestorProfile({
        organization: profileForm.organization,
        investor_type: profileForm.investor_type,
        sectors: String(profileForm.sectors).split(",").map((s) => s.trim()).filter(Boolean),
        geographies: String(profileForm.geographies).split(",").map((s) => s.trim()).filter(Boolean),
        min_ticket: Number(profileForm.min_ticket),
        max_ticket: Number(profileForm.max_ticket),
        currency: profileForm.currency,
        impact_themes: String(profileForm.impact_themes).split(",").map((s) => s.trim()).filter(Boolean),
        min_esg_score: Number(profileForm.min_esg_score),
        min_verification: profileForm.min_verification,
      });
      setNotice({ type: "ok", text: "Investor profile saved and matches refreshed." });
      await loadAll();
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not save profile.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function toggleShortlist(companyId: string, shortlisted: boolean) {
    try {
      if (shortlisted) await api.removeShortlist(companyId);
      else await api.addShortlist(companyId);
      await loadAll();
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Shortlist update failed.",
      });
    }
  }

  async function handleInterest(companyId: string, name: string) {
    try {
      await api.expressInterest(companyId, `Interested in discussing green financing for ${name}.`);
      setNotice({ type: "ok", text: `Interest sent to ${name}.` });
      await loadAll();
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not send interest.",
      });
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
      </div>
    );
  }

  return (
    <AppShell
      user={user}
      title={tI("title")}
      subtitle={`${dash?.profile?.organization || "Impact Investor"} • Profile Complete: ${dash?.profile_complete ? "Yes" : "No"} • Shortlisted: ${dash?.shortlist_count ?? 0}`}
      navItems={navItems}
      activeNav={tab}
      onNavChange={setTab}
    >
      {notice && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      {tab === "matches" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Matched SMEs", val: matches.length },
              { label: "Shortlisted", val: shortlist.length },
              { label: "Expressed Interests", val: interests.length },
              { label: "Min ESG Filter", val: `${profileForm.min_esg_score ?? 0}/100` },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Prototype Weights:</strong> Sector 30% • ESG Compatibility 25% • Ticket Size 20% • Impact Themes 15% • Geography 10%
            </span>
            <span className="text-slate-500">Informational matching only — not investment advice</span>
          </div>

          {matches.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No SMEs currently pass all of your hard investment filters. Adjust your Investor Profile criteria to broaden results.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {matches.map((m) => (
                <div key={m.company_id} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{m.company_name}</h2>
                        {m.is_demo && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
                            Demo
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {m.sector} • Verification: {m.verification_status}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                      <Landmark className="h-3.5 w-3.5" />
                      Match {Math.round(m.match_score ?? 0)}%
                    </span>
                  </div>

                  {m.score_breakdown && (
                    <div className="grid grid-cols-5 gap-1.5 text-center text-[10px]">
                      {Object.entries(m.score_breakdown).map(([k, v]: [string, any]) => (
                        <div key={k} className="rounded-lg bg-slate-50 p-1.5">
                          <p className="uppercase text-slate-400">{k.replace("_fit", "")}</p>
                          <p className="font-bold text-slate-800">{Math.round(Number(v) || 0)}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.explanation && (
                    <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                      {m.explanation}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => toggleShortlist(m.company_id, m.shortlisted)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        m.shortlisted ? "bg-amber-100 text-amber-900" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      <span>{m.shortlisted ? "Shortlisted" : "Shortlist"}</span>
                    </button>
                    <button
                      onClick={() => handleInterest(m.company_id, m.company_name)}
                      disabled={Boolean(m.interest_status)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{m.interest_status ? `Interest: ${m.interest_status}` : "Express Interest"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "profile" && (
        <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Investment Mandate &amp; Hard Filters</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Organization</label>
              <input
                type="text"
                value={profileForm.organization}
                onChange={(e) => setProfileForm({ ...profileForm, organization: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Investor Type</label>
              <select
                value={profileForm.investor_type}
                onChange={(e) => setProfileForm({ ...profileForm, investor_type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="impact_fund">Impact Fund</option>
                <option value="green_bank">Green Bank / NBFC</option>
                <option value="angel">Climate Angel</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Sectors (comma-separated)</label>
              <input
                type="text"
                value={profileForm.sectors}
                onChange={(e) => setProfileForm({ ...profileForm, sectors: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Geographies (comma-separated)</label>
              <input
                type="text"
                value={profileForm.geographies}
                onChange={(e) => setProfileForm({ ...profileForm, geographies: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Min Ticket ({profileForm.currency})</label>
              <input
                type="number"
                value={profileForm.min_ticket}
                onChange={(e) => setProfileForm({ ...profileForm, min_ticket: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Max Ticket ({profileForm.currency})</label>
              <input
                type="number"
                value={profileForm.max_ticket}
                onChange={(e) => setProfileForm({ ...profileForm, max_ticket: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Minimum ESG Score</label>
              <input
                type="number"
                min={0}
                max={100}
                value={profileForm.min_esg_score}
                onChange={(e) => setProfileForm({ ...profileForm, min_esg_score: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Minimum Verification</label>
              <select
                value={profileForm.min_verification}
                onChange={(e) => setProfileForm({ ...profileForm, min_verification: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="none">Any (Including Unverified)</option>
                <option value="submitted">Submitted for Review</option>
                <option value="approved">Reviewer Approved</option>
                <option value="anchored">Blockchain Anchored</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            {busy ? "Saving..." : "Save Profile & Refresh Matches"}
          </button>
        </form>
      )}

      {tab === "shortlist" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Shortlisted SMEs ({shortlist.length})</h2>
            {shortlist.length === 0 ? (
              <p className="text-sm text-slate-500">No shortlisted SMEs yet.</p>
            ) : (
              shortlist.map((s) => (
                <div key={s.company_id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.sector} • {s.city}</p>
                  </div>
                  <button
                    onClick={() => toggleShortlist(s.company_id, true)}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Sent Interest Requests ({interests.length})</h2>
            {interests.length === 0 ? (
              <p className="text-sm text-slate-500">No interest requests sent yet.</p>
            ) : (
              interests.map((i: any) => (
                <div key={i.id} className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
                  <p className="font-semibold text-slate-900">{i.company_name || i.company_id}</p>
                  <p className="text-slate-600">Status: {i.status}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
