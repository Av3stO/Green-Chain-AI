"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  History,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError, User } from "@/lib/api";
import { AppShell, NavItem } from "@/components/AppShell";

const REV_NAV_CONFIG = [
  { id: "queue", key: "queue" as const, icon: ClipboardCheck },
  { id: "history", key: "history" as const, icon: History },
];

export default function ReviewerPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState("queue");
  const [dash, setDash] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [docPreview, setDocPreview] = useState<{ name: string; text: string } | null>(null);
  const [comment, setComment] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sectorFilter, setSectorFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [issuedCred, setIssuedCred] = useState<string | null>(null);
  const tR = useTranslations("Reviewer");
  const navItems: NavItem[] = REV_NAV_CONFIG.map((n) => ({
    id: n.id,
    label: tR(n.key),
    icon: n.icon,
  }));

  const loadQueue = useCallback(async () => {
    try {
      const me = await api.me();
      if (me.role !== "reviewer" && me.role !== "admin") {
        router.push(`/${me.role}`);
        return;
      }
      setUser(me);
      const [data, hist] = await Promise.all([
        api.reviewerDashboard(),
        api.reviewerHistory().catch(() => ({ history: [] })),
      ]);
      setDash(data);
      setHistory(hist.history || hist.events || []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/");
        return;
      }
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load queue.",
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  async function openCase(caseId: string) {
    setBusy(true);
    setNotice(null);
    setIssuedCred(null);
    setDocPreview(null);
    try {
      const detail = await api.reviewerCase(caseId);
      setSelected(detail);
      setComment(detail.comment || "");
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not load case.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handlePreviewDoc(doc: any) {
    try {
      const res = await api.documentPreview(doc.id);
      setDocPreview({ name: doc.filename, text: res.preview || res.text || JSON.stringify(res, null, 2) });
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Preview unavailable for this file.",
      });
    }
  }

  async function handleDecision(decision: "approve" | "reject" | "request_info") {
    if (!selected?.case?.id) return;
    if (!comment.trim()) {
      setNotice({ type: "err", text: "A reviewer comment is required." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await api.reviewerDecision(selected.case.id, decision, comment);
      setNotice({ type: "ok", text: `Case decision recorded: ${decision}.` });
      await loadQueue();
      await openCase(selected.case.id);
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Decision failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleIssueCredential() {
    if (!selected?.assessment?.id) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.issueCredential(selected.assessment.id);
      setIssuedCred(res.credential_id);
      setNotice({
        type: "ok",
        text: `Credential ${res.credential_id} issued and anchored (${res.adapter}).`,
      });
      await loadQueue();
      await openCase(selected.case.id);
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Credential issuance failed.",
      });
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

  const allCases = dash?.cases || [];
  const sectors = Array.from(new Set(allCases.map((c: any) => c.sector).filter(Boolean))) as string[];
  const cases = allCases.filter((c: any) => {
    const matchStatus = statusFilter === "all" || c.status === statusFilter;
    const matchSector = sectorFilter === "all" || c.sector === sectorFilter;
    const q = search.trim().toLowerCase();
    const matchSearch = !q || c.company_name.toLowerCase().includes(q) || c.sector.toLowerCase().includes(q);
    return matchStatus && matchSector && matchSearch;
  });

  return (
    <AppShell
      user={user}
      title={tR("title")}
      subtitle={`Pending: ${dash?.pending ?? 0} • Total Cases: ${dash?.cases?.length ?? 0}`}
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
          {issuedCred && (
            <Link href={`/verify/${issuedCred}`} className="ml-3 font-semibold underline">
              Open Public Passport →
            </Link>
          )}
        </div>
      )}

      {tab === "queue" && (
        <div className="space-y-4">
          {/* Reviewer KPI Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: "Pending Review", val: allCases.filter((c: any) => c.status === "pending").length },
              { label: "Approved", val: allCases.filter((c: any) => c.status === "approved" || c.status === "anchored").length },
              { label: "Info Requested", val: allCases.filter((c: any) => c.status === "more_info_required").length },
              { label: "Rejected", val: allCases.filter((c: any) => c.status === "rejected").length },
              { label: "Total Cases", val: allCases.length },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{k.val}</p>
              </div>
            ))}
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company or sector..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All Sectors</option>
                {sectors.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="more_info_required">More Info Required</option>
                <option value="rejected">Rejected</option>
                <option value="anchored">Anchored</option>
              </select>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Case List */}
            <div className="lg:col-span-5 space-y-3">
              {cases.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                  No verification cases match your filter.
                </div>
              ) : (
                cases.map((c: any) => (
                  <button
                    key={c.id}
                    onClick={() => openCase(c.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      selected?.case?.id === c.id
                        ? "border-emerald-600 bg-emerald-50/40"
                        : "border-slate-200 bg-white hover:border-emerald-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{c.company_name}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {c.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {c.sector} • {c.reporting_period} • Score:{" "}
                      {c.overall_score !== null ? Math.round(c.overall_score) : "—"} • Flag:{" "}
                      <span className="font-semibold">{c.flag_severity}</span>
                    </p>
                  </button>
                ))
              )}
            </div>

            {/* Case Detail */}
            <div className="lg:col-span-7">
              {!selected ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  Select a verification case on the left to inspect evidence, documents, flags, and record a decision.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{selected.company?.name}</h2>
                      <p className="text-xs text-slate-500">
                        Assessment: {selected.assessment?.status} • Score:{" "}
                        {selected.assessment?.overall_score !== null ? Math.round(selected.assessment.overall_score) : "—"} • Evidence:{" "}
                        {selected.assessment?.evidence_coverage ?? 0}%
                      </p>
                    </div>
                    {(selected.case?.status === "approved" || selected.assessment?.status === "approved") && (
                      <button
                        onClick={handleIssueCredential}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Issue &amp; Anchor Credential</span>
                      </button>
                    )}
                  </div>

                  {/* Anomaly Flags */}
                  {(selected.assessment?.flags || []).length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>Anomaly Flags</span>
                      </h3>
                      {selected.assessment.flags.map((f: any, idx: number) => (
                        <div key={idx} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                          <strong>[{f.severity}]</strong> {f.message}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Documents + Preview */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Source Documents ({selected.documents?.length || 0})
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {(selected.documents || []).map((d: any) => (
                        <button
                          key={d.id}
                          onClick={() => handlePreviewDoc(d)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{d.filename}</span>
                        </button>
                      ))}
                    </div>
                    {docPreview && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                        <p className="font-bold text-slate-800 mb-1">Preview: {docPreview.name}</p>
                        <pre className="whitespace-pre-wrap font-mono text-slate-600 max-h-40 overflow-y-auto">
                          {docPreview.text}
                        </pre>
                      </div>
                    )}
                  </div>

                  {/* Metrics */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Submitted Metrics ({selected.metrics?.length || 0})
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(selected.metrics || []).map((m: any) => (
                        <div key={m.id} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                          <span className="font-semibold text-slate-800">{m.metric_key}: </span>
                          <span className="font-mono text-emerald-800">
                            {m.is_missing ? "Missing" : `${m.value} ${m.unit}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Decision Form */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Reviewer Decision Comment (Required)
                    </label>
                    <textarea
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Document your verification findings..."
                      className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-emerald-600"
                    />
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        onClick={() => handleDecision("approve")}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Approve</span>
                      </button>
                      <button
                        onClick={() => handleDecision("request_info")}
                        disabled={busy}
                        className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Request More Info
                      </button>
                      <button
                        onClick={() => handleDecision("reject")}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-100"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Reviewer Decision History</h2>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">No review decisions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {history.map((h: any, idx: number) => (
                <div key={idx} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900">{h.company_name || h.decision}</p>
                    <p className="text-xs text-slate-600">{h.comment}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold">
                    {h.decision || h.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
