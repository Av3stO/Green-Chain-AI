"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, Handshake, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError, User } from "@/lib/api";
import { AppShell, NavItem } from "@/components/AppShell";

const PARTNER_NAV_CONFIG = [
  { id: "requests", key: "requests" as const, icon: Handshake },
  { id: "profile", key: "profile" as const, icon: Building2 },
];

export default function PartnerDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState("requests");
  const [profile, setProfile] = useState<any>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "Renewable Energy Providers",
    services: "",
    expertise: "",
    location: "",
    contact_email: "",
    website: "",
    opportunities: "",
    is_available: true,
  });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const tPt = useTranslations("Partner");
  const navItems: NavItem[] = PARTNER_NAV_CONFIG.map((n) => ({
    id: n.id,
    label: tPt(n.key),
    icon: n.icon,
  }));

  const loadAll = useCallback(async () => {
    try {
      const me = await api.me();
      if (me.role !== "partner") {
        router.push(`/${me.role}`);
        return;
      }
      setUser(me);
      const [pRes, rRes] = await Promise.all([api.partnerProfile(), api.partnerRequests()]);
      setCategories(pRes.categories || []);
      setProfile(pRes.profile);
      setRequests(rRes.requests || []);
      if (pRes.profile) {
        setForm({
          name: pRes.profile.name || "",
          description: pRes.profile.description || "",
          category: pRes.profile.category || "Renewable Energy Providers",
          services: (pRes.profile.services || []).join(", "),
          expertise: (pRes.profile.expertise || []).join(", "),
          location: pRes.profile.location || "",
          contact_email: pRes.profile.contact_email || "",
          website: pRes.profile.website || "",
          opportunities: (pRes.profile.opportunities || []).join(", "),
          is_available: Boolean(pRes.profile.is_available),
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/");
        return;
      }
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load partner dashboard.",
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await api.savePartnerProfile({
        name: form.name,
        description: form.description,
        category: form.category,
        services: form.services.split(",").map((s) => s.trim()).filter(Boolean),
        expertise: form.expertise.split(",").map((s) => s.trim()).filter(Boolean),
        location: form.location,
        contact_email: form.contact_email,
        website: form.website,
        opportunities: form.opportunities.split(",").map((s) => s.trim()).filter(Boolean),
        is_available: form.is_available,
      });
      setNotice({ type: "ok", text: "Partner profile saved." });
      await loadAll();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Failed to save profile." });
    } finally {
      setBusy(false);
    }
  }

  async function updateReq(reqId: string, status: string) {
    setBusy(true);
    setNotice(null);
    try {
      await api.updatePartnerRequest(reqId, status, notes[reqId] || "");
      setNotice({ type: "ok", text: `Request updated to ${status.replace("_", " ")}.` });
      await loadAll();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Update failed." });
    } finally {
      setBusy(false);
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
      title={profile?.name || tPt("title")}
      subtitle={`Verification: ${profile?.verification_status || "uncreated"} • ${profile?.is_available ? "Available for SMEs" : "Paused"}`}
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

      {tab === "requests" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Requests", val: requests.length },
              { label: "Pending / Discussion", val: requests.filter((r) => r.status === "pending" || r.status === "in_discussion").length },
              { label: "Accepted / Completed", val: requests.filter((r) => r.status === "accepted" || r.status === "completed").length },
              { label: "Verification", val: profile?.verification_status || "pending" },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{k.val}</p>
              </div>
            ))}
          </div>

          {requests.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No SME partnership requests received yet.
            </div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{r.company_name}</h2>
                    <p className="text-xs text-slate-500">{r.company_sector} • Requested {new Date(r.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
                    {r.status.replace("_", " ")}
                  </span>
                </div>
                <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{r.requirements}</p>
                <input
                  type="text"
                  value={notes[r.id] ?? r.proposal_note ?? ""}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                  placeholder="Optional proposal / response note for the SME..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => updateReq(r.id, "in_discussion")}
                    disabled={busy}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    In Discussion
                  </button>
                  <button
                    onClick={() => updateReq(r.id, "accepted")}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    onClick={() => updateReq(r.id, "completed")}
                    disabled={busy}
                    className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    Mark Completed
                  </button>
                  <button
                    onClick={() => updateReq(r.id, "rejected")}
                    disabled={busy}
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "profile" && (
        <form onSubmit={saveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Organization Profile</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Organization Name</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Services (comma-separated)</label>
              <input type="text" value={form.services} onChange={(e) => setForm({ ...form, services: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Expertise / Industries</label>
              <input type="text" value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Location</label>
              <input type="text" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Contact Email</label>
              <input type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} />
            <span>Available to receive new SME partnership requests</span>
          </label>
          <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
            {busy ? "Saving..." : "Save Partner Profile"}
          </button>
        </form>
      )}
    </AppShell>
  );
}
