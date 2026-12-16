"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Award,
  BarChart3,
  Bot,
  FileCheck2,
  Handshake,
  Landmark,
  LayoutDashboard,
  Link2,
  Loader2,
  Settings,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError, User } from "@/lib/api";
import { AppShell, NavItem } from "@/components/AppShell";
import CorbelDashboard from "@/components/ui/corbel-sales-dashboard";

const ADMIN_NAV_CONFIG = [
  { id: "overview", key: "overview" as const, icon: LayoutDashboard },
  { id: "analytics", key: "analytics" as const, icon: BarChart3 },
  { id: "partners", key: "partnerVerify" as const, icon: Handshake },
  { id: "eco", key: "ecoRules" as const, icon: Award },
  { id: "users", key: "users" as const, icon: Users },
  { id: "assessments", label: "Assessments", icon: FileCheck2 },
  { id: "opportunities", label: "Finance Opportunities", icon: Landmark },
  { id: "agents", label: "AI Agent Runs", icon: Bot },
  { id: "chain", label: "Blockchain Anchors", icon: Link2 },
  { id: "audit", label: "Audit Logs", icon: Activity },
  { id: "settings", label: "System Settings", icon: Settings },
];

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState("overview");
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [chain, setChain] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [sysSettings, setSysSettings] = useState<any>(null);
  const [partners, setPartners] = useState<any[]>([]);
  const [ecoRules, setEcoRules] = useState<any[]>([]);
  const [ecoOverview, setEcoOverview] = useState<any>(null);
  const [catForm, setCatForm] = useState({ title: "", description: "", category: "Sustainability Consulting", cost_tokens: 50, stock_remaining: 25 });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const tAd = useTranslations("Admin");
  const navItems: NavItem[] = ADMIN_NAV_CONFIG.map((n) => ({
    id: n.id,
    label: "key" in n && n.key ? tAd(n.key) : n.label || n.id,
    icon: n.icon,
  }));

  const loadAll = useCallback(async () => {
    try {
      const me = await api.me();
      if (me.role !== "admin") {
        router.push(`/${me.role}`);
        return;
      }
      setUser(me);
      const [ov, us, as, op, ag, ch, au, st, pt, er, eo] = await Promise.all([
        api.adminOverview(),
        api.adminUsers(),
        api.adminAssessments(),
        api.adminOpportunities(),
        api.adminAgentRuns(),
        api.adminChain(),
        api.adminAuditLogs(),
        api.adminSettings(),
        api.adminPartners().catch(() => ({ partners: [] })),
        api.adminEcoRules().catch(() => ({ rules: [] })),
        api.adminEcoOverview().catch(() => null),
      ]);
      setOverview(ov);
      setUsers(us.users || []);
      setAssessments(as.assessments || []);
      setOpportunities(op.opportunities || []);
      setRuns(ag.runs || []);
      setChain(ch);
      setAuditLogs(au.logs || []);
      setSysSettings(st);
      setPartners(pt.partners || []);
      setEcoRules(er.rules || []);
      setEcoOverview(eo);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/");
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function toggleUserStatus(targetId: string, currentStatus: string) {
    const next = currentStatus === "active" ? "suspended" : "active";
    try {
      await api.adminUpdateUserStatus(targetId, next);
      setNotice({ type: "ok", text: `User status updated to ${next}.` });
      await loadAll();
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not update user status.",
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
      title={tAd("title")}
      subtitle={`Mode: ${overview?.blockchain_mode || "simulated"} • Formula: ${sysSettings?.formula_version || "esg-prototype-v1"}`}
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

      {tab === "overview" && overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Users", val: overview.users },
            { label: "Companies", val: overview.companies },
            { label: "Pending Reviews", val: overview.pending_reviews },
            { label: "Anchored Credentials", val: overview.anchored },
            { label: "Assessments", val: overview.assessments },
            { label: "Opportunities", val: overview.opportunities },
            { label: "Blockchain Mode", val: overview.blockchain_mode },
            { label: "LLM Configured", val: overview.llm_configured ? "Yes" : "Fallback" },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">{k.val}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "analytics" && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950">
            <strong>Demo Analytics Preview (Corbel UI):</strong> Interactive executive analytics view using sample retail/channel metrics alongside live platform administration.
          </div>
          <div className="overflow-hidden rounded-3xl border border-slate-200 shadow-sm">
            <CorbelDashboard
              storeName="GreenChain AI Analytics"
              ownerName={user?.name || "Platform Admin"}
              palette="sage"
              theme="light"
              className="!h-[780px]"
            />
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3 uppercase text-xs font-semibold">{u.role}</td>
                  <td className="px-4 py-3 text-xs">{u.status}</td>
                  <td className="px-4 py-3">
                    {u.id !== user?.id && (
                      <button
                        onClick={() => toggleUserStatus(u.id, u.status)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                      >
                        {u.status === "pending_approval" ? "Approve Auditor" : u.status === "active" ? "Suspend" : "Activate"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "assessments" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Platform Assessments ({assessments.length})</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {assessments.map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between">
                <span className="font-mono text-slate-700">{a.id}</span>
                <span>Score: {a.overall_score ?? "—"} • Status: <strong>{a.status}</strong></span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "opportunities" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Reference Finance Opportunities ({opportunities.length})</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {opportunities.map((o) => (
              <div key={o.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs space-y-1">
                <p className="font-bold text-slate-900">{o.title}</p>
                <p className="text-slate-600">{o.provider} • {o.opportunity_type}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "agents" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">AI &amp; Verification Agent Runs ({runs.length})</h2>
          {runs.length === 0 ? (
            <p className="text-sm text-slate-500">No agent runs recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {runs.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-slate-900">{r.agent_name} — {r.task_type}</p>
                    <p className="text-xs text-slate-500">{r.result_summary}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">{r.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "chain" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Blockchain Anchors ({chain?.mode})</h2>
          {(chain?.credentials || []).length === 0 ? (
            <p className="text-sm text-slate-500">No credentials issued yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {chain.credentials.map((c: any) => (
                <div key={c.credential_id} className="py-2.5 space-y-1">
                  <p className="font-mono font-semibold text-slate-900">{c.credential_id} ({c.status})</p>
                  <p className="font-mono text-slate-500 break-all">TX: {c.tx_hash}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "audit" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Audit Logs ({auditLogs.length})</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {auditLogs.map((l) => (
              <div key={l.id} className="py-2 flex items-center justify-between gap-4">
                <span className="font-mono font-semibold text-slate-800">{l.action}</span>
                <span className="text-slate-500">{l.entity_type} • {new Date(l.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "settings" && sysSettings && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#4C8C4A]">General &amp; Environment</p>
              <p className="text-sm font-semibold text-slate-900">Environment: <span className="font-mono">{sysSettings.app_env}</span></p>
              <p className="text-xs text-slate-500">Max Upload: {Math.round((sysSettings.max_upload_bytes || 0) / (1024 * 1024))} MB</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#4C8C4A]">ESG Methodology &amp; AI</p>
              <p className="text-sm font-semibold text-slate-900">Formula: <span className="font-mono">{sysSettings.formula_version}</span></p>
              <p className="text-xs text-slate-500">LLM Configured: {sysSettings.llm_configured ? "Yes (OpenAI-compatible)" : "Deterministic Fallback"}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#4C8C4A]">Blockchain &amp; Demo Data</p>
              <p className="text-sm font-semibold text-slate-900">Mode: <span className="font-mono">{sysSettings.blockchain_mode}</span></p>
              <button
                type="button"
                onClick={async () => {
                  const res = await api.adminResetDemo();
                  setNotice({ type: "ok", text: res.message || "Demo dataset refreshed." });
                  await loadAll();
                }}
                className="mt-1 rounded-xl bg-[#14261A] px-3.5 py-2 text-xs font-bold text-[#E1F5A9] hover:bg-[#23412D]"
              >
                Refresh Demo Dataset
              </button>
            </div>
          </div>
          <p className="text-xs text-slate-500">{sysSettings.note}</p>
        </div>
      )}

      {tab === "partners" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Partner Verification Queue ({partners.length})</h2>
          <div className="divide-y divide-slate-100 text-sm">
            {partners.map((p) => (
              <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">{p.name} <span className="text-xs font-normal text-slate-500">({p.category})</span></p>
                  <p className="text-xs text-slate-600">{p.location} • Status: <strong>{p.verification_status}</strong></p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await api.adminVerifyPartner(p.id, "verified", "Verified by platform administrator.");
                      setNotice({ type: "ok", text: `Verified ${p.name}.` });
                      await loadAll();
                    }}
                    className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Approve
                  </button>
                  <button
                    onClick={async () => {
                      await api.adminVerifyPartner(p.id, "rejected", "Verification declined by administrator.");
                      setNotice({ type: "ok", text: `Rejected ${p.name}.` });
                      await loadAll();
                    }}
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "eco" && (
        <div className="space-y-6">
          {ecoOverview?.totals && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "Total Earned", val: `${ecoOverview.totals.total_earned} ECO` },
                { label: "Total Redeemed", val: `${ecoOverview.totals.total_redeemed} ECO` },
                { label: "Circulating Balance", val: `${ecoOverview.totals.circulating_balance} ECO` },
                { label: "Pending Claims", val: ecoOverview.totals.pending_activities },
                { label: "Active Wallets", val: ecoOverview.totals.active_wallets },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{s.label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{s.val}</p>
                </div>
              ))}
            </div>
          )}

          {/* Reward Activity Approval Queue */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Reward Activity Verification Queue</h2>
            {(ecoOverview?.activities || []).length === 0 ? (
              <p className="text-xs text-slate-500">No reward claims recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {(ecoOverview?.activities || []).map((a: any) => (
                  <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {a.company_name || a.company_id} — {a.title} (+{a.reward_amount} ECO)
                      </p>
                      <p className="text-slate-500">
                        Ref: <span className="font-mono">{a.evidence_ref}</span> • Status: <strong>{a.verification_status}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {a.verification_status === "pending" && (
                        <>
                          <button
                            onClick={async () => {
                              await api.adminReviewEcoActivity(a.id, "approve");
                              setNotice({ type: "ok", text: `Approved ${a.title} (+${a.reward_amount} ECO).` });
                              await loadAll();
                            }}
                            className="rounded-xl bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
                          >
                            Approve
                          </button>
                          <button
                            onClick={async () => {
                              await api.adminReviewEcoActivity(a.id, "reject");
                              setNotice({ type: "ok", text: `Rejected ${a.title}.` });
                              await loadAll();
                            }}
                            className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-700"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {a.verification_status !== "suspended" && (
                        <button
                          onClick={async () => {
                            await api.adminReviewEcoActivity(a.id, "suspend");
                            setNotice({ type: "ok", text: `Suspended activity ${a.evidence_ref}.` });
                            await loadAll();
                          }}
                          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800"
                        >
                          Suspend
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Configurable Rules */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Configurable ECO Token Reward Rules</h2>
            <div className="divide-y divide-slate-100 text-sm">
              {ecoRules.map((r) => (
                <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {r.description} {r.requires_verification ? "• Requires Verification" : ""} • Max/period: {r.max_per_period || "Unlimited"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      defaultValue={r.reward_amount}
                      onBlur={async (e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val) && val !== r.reward_amount) {
                          await api.adminUpdateEcoRule(r.activity_key, val, r.enabled);
                          setNotice({ type: "ok", text: `Updated ${r.activity_key} reward to ${val} ECO.` });
                          await loadAll();
                        }
                      }}
                      className="w-20 rounded-xl border border-slate-200 px-2.5 py-1 text-xs font-mono"
                    />
                    <button
                      onClick={async () => {
                        await api.adminUpdateEcoRule(r.activity_key, r.reward_amount, !r.enabled);
                        setNotice({ type: "ok", text: `${r.title} ${!r.enabled ? "enabled" : "disabled"}.` });
                        await loadAll();
                      }}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                        r.enabled ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {r.enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Redemption Catalog Manager */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.adminCreateEcoCatalog(catForm);
              setCatForm({ title: "", description: "", category: "Sustainability Consulting", cost_tokens: 50, stock_remaining: 25 });
              setNotice({ type: "ok", text: "Added reward item to ECO Marketplace." });
              await loadAll();
            }}
            className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">Add Redemption Catalog Item</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                value={catForm.title}
                onChange={(e) => setCatForm({ ...catForm, title: e.target.value })}
                placeholder="Reward title"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
              />
              <input
                type="number"
                min={1}
                value={catForm.cost_tokens}
                onChange={(e) => setCatForm({ ...catForm, cost_tokens: Number(e.target.value) })}
                placeholder="Cost ECO"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                Add Reward
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
