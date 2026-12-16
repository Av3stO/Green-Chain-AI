"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  FileText,
  Handshake,
  Landmark,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError, User } from "@/lib/api";
import { AppShell, NavItem } from "@/components/AppShell";
import { EcoTokenWorkspace } from "@/components/EcoTokenWorkspace";

const SME_NAV_CONFIG = [
  { id: "overview", key: "overview" as const, icon: LayoutDashboard },
  { id: "wizard", key: "wizard" as const, icon: ClipboardList },
  { id: "documents", key: "documents" as const, icon: FileText },
  { id: "metrics", key: "metrics" as const, icon: Calculator },
  { id: "partners", key: "partners" as const, icon: Handshake },
  { id: "eco", key: "eco" as const, icon: Award },
  { id: "profile", key: "profile" as const, icon: Building2 },
  { id: "passport", key: "passport" as const, icon: ShieldCheck },
  { id: "finance", key: "finance" as const, icon: Landmark },
  { id: "copilot", key: "copilot" as const, icon: MessageSquare },
];

const WIZARD_STEPS = [
  {
    title: "Energy & Emissions",
    fields: [
      { key: "electricity_kwh", label: "Electricity Consumption", unit: "kWh", help: "Total grid + captive electricity used in the reporting period." },
      { key: "renewable_electricity_pct", label: "Renewable Electricity %", unit: "%", help: "Share of electricity from solar, wind, or certified renewable sources." },
      { key: "scope1_tco2e", label: "Scope 1 Emissions (Optional)", unit: "tCO2e", help: "Direct emissions from fuel combustion or company vehicles." },
      { key: "scope2_tco2e", label: "Scope 2 Emissions (Optional)", unit: "tCO2e", help: "Indirect emissions from purchased electricity." },
    ],
  },
  {
    title: "Water & Waste",
    fields: [
      { key: "water_m3", label: "Water Withdrawal", unit: "m3", help: "Total municipal, groundwater, or surface water withdrawn." },
      { key: "waste_total_kg", label: "Total Waste Generated", unit: "kg", help: "Total solid/industrial waste generated." },
      { key: "waste_recycled_kg", label: "Recycled or Reused Waste", unit: "kg", help: "Portion of total waste diverted via recycling or reuse." },
    ],
  },
  {
    title: "Social & Workforce",
    fields: [
      { key: "safety_training_pct", label: "Safety Training Coverage", unit: "%", help: "Percentage of employees completing workplace safety training." },
    ],
  },
  {
    title: "Governance & Targets",
    fields: [
      { key: "esg_policy_exists", label: "Written ESG / Environmental Policy (1 = Yes, 0 = No)", unit: "bool", help: "Enter 1 if a formal policy exists, 0 if not." },
      { key: "compliance_review_exists", label: "Periodic Compliance Review (1 = Yes, 0 = No)", unit: "bool", help: "Enter 1 if periodic environmental/safety compliance checks are conducted." },
    ],
  },
];

export default function SmeDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [dash, setDash] = useState<any>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [passport, setPassport] = useState<any>(null);
  const [recPartners, setRecPartners] = useState<any[]>([]);
  const [partnerReqs, setPartnerReqs] = useState<any[]>([]);
  const [reqNote, setReqNote] = useState<Record<string, string>>({});
  const [eco, setEco] = useState<any>(null);
  const tS = useTranslations("SME");
  const tP = useTranslations("GreenPartnership");
  const tE = useTranslations("ECOToken");
  const navItems: NavItem[] = SME_NAV_CONFIG.map((n) => ({
    id: n.id,
    label: tS(n.key),
    icon: n.icon,
  }));
  const [tab, setTab] = useState("overview");
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d" | "12m">("12m");
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Wizard state
  const [wizStep, setWizStep] = useState(0);
  const [wizValues, setWizValues] = useState<Record<string, { value: string; missing: boolean }>>({});

  // Extraction state
  const [extracted, setExtracted] = useState<{ docId: string; filename: string; data: any } | null>(null);

  // Company profile form
  const [profileForm, setProfileForm] = useState<any>(null);

  // Copilot
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<any>(null);

  const loadAll = useCallback(async () => {
    try {
      const me = await api.me();
      if (me.role !== "sme") {
        router.push(`/${me.role}`);
        return;
      }
      setUser(me);
      const [d, docRes, pRes, mRes, oppRes, passRes, recP, pReqs, ecoRes] = await Promise.all([
        api.smeDashboard(),
        api.listDocuments(),
        api.smePeriods(),
        api.smeMetrics(),
        api.smeOpportunities(),
        api.smePassport().catch(() => null),
        api.recommendedPartners().catch(() => ({ matches: [] })),
        api.smePartnershipRequests().catch(() => ({ requests: [] })),
        api.ecoDashboard().catch(() => null),
      ]);
      setDash(d);
      setDocs(docRes.documents || []);
      setPeriods(pRes.periods || []);
      const loadedMetrics = mRes.metrics || [];
      setMetrics(loadedMetrics);
      setOpportunities(oppRes.opportunities || []);
      setPassport(passRes);
      setRecPartners(recP.matches || []);
      setPartnerReqs(pReqs.requests || []);
      setEco(ecoRes);

      // Hydrate wizard values from existing metrics
      const map: Record<string, { value: string; missing: boolean }> = {};
      for (const m of loadedMetrics) {
        map[m.metric_key] = {
          value: m.value !== null && m.value !== undefined ? String(m.value) : "",
          missing: Boolean(m.is_missing),
        };
      }
      setWizValues(map);

      if (d?.company) {
        setProfileForm({
          name: d.company.name || "",
          sector: d.company.sector || "",
          country: d.company.country || "",
          state: d.company.state || "",
          city: d.company.city || "",
          employee_band: d.company.employee_band || "",
          website: d.company.website || "",
          description: d.company.description || "",
          target_description: d.company.target_description || "",
          project_title: d.company.project_title || "",
          project_description: d.company.project_description || "",
          expected_outcome: d.company.expected_outcome || "",
          funding_need_min: d.company.funding_need_min ?? "",
          funding_need_max: d.company.funding_need_max ?? "",
          visibility: d.company.visibility || "investors",
          passport_enabled: Boolean(d.company.passport_enabled),
          consent_investor_contact: Boolean(d.company.consent_investor_contact),
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/");
        return;
      }
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load SME workspace.",
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveWizardStep() {
    if (!periods[0]?.id) return;
    setBusy("wizard");
    setNotice(null);
    try {
      const stepFields = WIZARD_STEPS[wizStep].fields;
      for (const f of stepFields) {
        const entry = wizValues[f.key] || { value: "", missing: true };
        const isMissing = entry.missing || entry.value.trim() === "";
        await api.saveMetric({
          reporting_period_id: periods[0].id,
          metric_key: f.key,
          value: isMissing ? null : Number(entry.value),
          unit: f.unit === "bool" ? "" : f.unit,
          is_missing: isMissing,
        });
      }
      setNotice({ type: "ok", text: `Saved "${WIZARD_STEPS[wizStep].title}" draft.` });
      await loadAll();
      if (wizStep < WIZARD_STEPS.length - 1) setWizStep(wizStep + 1);
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiError ? err.message : "Failed to save metrics.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("upload");
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (periods[0]?.id) fd.append("reporting_period_id", periods[0].id);
      await api.uploadDocument(fd);
      setNotice({ type: "ok", text: `Uploaded ${file.name}.` });
      await loadAll();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Upload failed." });
    } finally {
      setBusy(null);
      e.target.value = "";
    }
  }

  async function handleExtract(doc: any) {
    setBusy(`extract-${doc.id}`);
    setNotice(null);
    try {
      const res = await api.extractDocument(doc.id);
      setExtracted({ docId: doc.id, filename: doc.filename, data: res });
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Extraction failed." });
    } finally {
      setBusy(null);
    }
  }

  async function handleConfirmExtracted() {
    if (!extracted) return;
    setBusy("confirm");
    setNotice(null);
    try {
      const fields = (extracted.data.fields || []).map((f: any) => ({
        field: f.field,
        value: Number(f.value),
        unit: f.unit || "",
        confirm: true,
      }));
      await api.confirmDocument(extracted.docId, fields, periods[0]?.id);
      setNotice({ type: "ok", text: "Extracted fields confirmed and saved to metrics." });
      setExtracted(null);
      await loadAll();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Confirmation failed." });
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profileForm) return;
    setBusy("profile");
    setNotice(null);
    try {
      await api.updateCompany({
        ...profileForm,
        funding_need_min: profileForm.funding_need_min === "" ? null : Number(profileForm.funding_need_min),
        funding_need_max: profileForm.funding_need_max === "" ? null : Number(profileForm.funding_need_max),
      });
      setNotice({ type: "ok", text: "Company profile updated." });
      await loadAll();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Failed to update profile." });
    } finally {
      setBusy(null);
    }
  }

  async function handleCalculate() {
    if (!dash?.assessment?.id) return;
    setBusy("calc");
    setNotice(null);
    try {
      await api.calculateAssessment(dash.assessment.id);
      setNotice({ type: "ok", text: "ESG & Finance Readiness scores recalculated." });
      await loadAll();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Calculation failed." });
    } finally {
      setBusy(null);
    }
  }

  async function handleRequestReview() {
    if (!dash?.assessment?.id) return;
    setBusy("review");
    setNotice(null);
    try {
      await api.requestReview(dash.assessment.id);
      setNotice({ type: "ok", text: "Submitted assessment to the Reviewer Verification Queue." });
      await loadAll();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Submission failed." });
    } finally {
      setBusy(null);
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setBusy("ask");
    try {
      const res = await api.askAnalytics(question);
      setAnswer(res);
    } catch (err) {
      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Question failed." });
    } finally {
      setBusy(null);
    }
  }

  function handleExportCsv() {
    const header = ["metric_key", "value", "unit", "normalized_value", "normalized_unit", "source_type", "confirmation_status", "is_missing"];
    const rows = metrics.map((m) =>
      [m.metric_key, m.value ?? "", m.unit ?? "", m.normalized_value ?? "", m.normalized_unit ?? "", m.source_type, m.confirmation_status, m.is_missing].join(",")
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `greenchain-metrics-${periods[0]?.label || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
      </div>
    );
  }

  const company = dash?.company;
  const assessment = dash?.assessment;
  const credential = dash?.credential;
  const verifyUrl = credential?.credential_id
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/verify/${credential.credential_id}`
    : null;

  return (
    <AppShell
      user={user}
      title={company?.name || "SME Workspace"}
      subtitle={`${company?.sector || ""} • ${company?.city || ""}, ${company?.country || ""} • ${periods[0]?.label || "Active Period"}`}
      navItems={navItems}
      activeNav={tab}
      onNavChange={setTab}
    >
      {/* Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {company?.is_demo && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
              Demo Company
            </span>
          )}
          {assessment?.status && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
              Assessment: {assessment.status.replaceAll("_", " ")}
            </span>
          )}
          <span className="text-xs text-slate-500">
            Formula: {assessment?.formula_version || "esg-prototype-v1"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCalculate}
            disabled={busy !== null || !assessment}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>{busy === "calc" ? "..." : tS("recalculate")}</span>
          </button>
          <button
            onClick={handleRequestReview}
            disabled={busy !== null || !assessment || assessment.status === "ready_for_review" || assessment.status === "anchored"}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{busy === "review" ? "..." : tS("requestReview")}</span>
          </button>
        </div>
      </div>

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

      {/* OVERVIEW TAB */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-500">
              Showing sustainability metrics &amp; verification summary • ECO Balance: <strong className="text-[#4C8C4A]">{eco?.balance ?? 0} ECO</strong>
            </p>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
              {(["7d", "30d", "90d", "12m"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDateRange(r)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    dateRange === r ? "bg-[#14261A] text-[#E1F5A9]" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {[
              { label: tS("overallEsg"), val: assessment?.overall_score, suffix: "/100" },
              { label: tS("environmental"), val: assessment?.environmental_score, suffix: "/100" },
              { label: tS("social"), val: assessment?.social_score, suffix: "/100" },
              { label: tS("governance"), val: assessment?.governance_score, suffix: "/100" },
              { label: tS("evidenceCov"), val: assessment?.evidence_coverage, suffix: "%" },
              { label: tS("financeReady"), val: assessment?.finance_readiness, suffix: "/100" },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">
                  {card.val !== null && card.val !== undefined ? `${Math.round(card.val)}${card.suffix}` : "—"}
                </p>
              </div>
            ))}
          </div>

          {/* Visual ESG & Resource Analytics */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">ESG Pillar &amp; Completeness Breakdown</h2>
                <span className="text-[11px] font-mono text-slate-500">{dateRange.toUpperCase()}</span>
              </div>
              <div className="space-y-3 text-xs">
                {[
                  { label: "Environmental (50%)", val: assessment?.environmental_score ?? 0, color: "bg-[#4C8C4A]" },
                  { label: "Social (25%)", val: assessment?.social_score ?? 0, color: "bg-teal-600" },
                  { label: "Governance (25%)", val: assessment?.governance_score ?? 0, color: "bg-sky-600" },
                  { label: "Data Completeness", val: assessment?.data_completeness ?? 0, color: "bg-amber-500" },
                  { label: "Evidence Coverage", val: assessment?.evidence_coverage ?? 0, color: "bg-emerald-700" },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between font-semibold text-slate-700">
                      <span>{bar.label}</span>
                      <span>{Math.round(Number(bar.val))}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${Math.min(100, Math.round(Number(bar.val)))}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900">Resource &amp; Emissions Snapshot</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {[
                  { key: "electricity_kwh", label: "Electricity" },
                  { key: "renewable_electricity_pct", label: "Renewable Share" },
                  { key: "water_m3", label: "Water Withdrawal" },
                  { key: "waste_recycled_kg", label: "Recycled Waste" },
                  { key: "scope1_tco2e", label: "Scope 1 Emissions" },
                  { key: "scope2_tco2e", label: "Scope 2 Emissions" },
                ].map((item) => {
                  const m = metrics.find((x) => x.metric_key === item.key);
                  return (
                    <div key={item.key} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">{item.label}</p>
                      <p className="mt-1 text-sm font-bold font-mono text-slate-900">
                        {m && !m.is_missing && m.value !== null ? `${m.value} ${m.unit}` : "Missing"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Flags & Verification */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Verification &amp; Anomaly Flags</span>
              </h2>
              {dash?.verification && (
                <div className="rounded-xl bg-slate-50 p-3.5 text-sm">
                  <p className="font-semibold text-slate-800">
                    Review Case: {dash.verification.status}
                  </p>
                  {dash.verification.comment && (
                    <p className="mt-1 text-slate-600">{dash.verification.comment}</p>
                  )}
                </div>
              )}
              {(assessment?.flags || []).length === 0 ? (
                <p className="text-sm text-slate-500">No anomaly flags detected on this assessment.</p>
              ) : (
                <ul className="space-y-2">
                  {assessment.flags.map((f: any, idx: number) => (
                    <li key={idx} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-sm text-amber-950">
                      <span className="font-semibold uppercase text-xs mr-2">[{f.severity}]</span>
                      {f.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Recommendations */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="h-4 w-4 text-emerald-700" />
                <span>Top 3 Recommendations</span>
              </h2>
              {(dash?.recommendations || []).length === 0 ? (
                <p className="text-sm text-slate-500">Run ESG calculation to generate tailored recommendations.</p>
              ) : (
                <ul className="space-y-3">
                  {dash.recommendations.map((r: any) => (
                    <li key={r.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                      <p className="text-sm font-semibold text-slate-900">{r.title}</p>
                      <p className="mt-1 text-xs text-slate-600">{r.rationale}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Recent Activity
            </h2>
            {(dash?.activity || []).length === 0 ? (
              <p className="text-xs text-slate-500">No recent activity logged.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {dash.activity.map((a: any, i: number) => (
                  <div key={i} className="flex items-center justify-between py-2">
                    <span className="font-mono font-semibold text-slate-800">{a.action}</span>
                    <span className="text-slate-500">{new Date(a.created_at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ASSESSMENT WIZARD TAB (PRD 14.5) */}
      {tab === "wizard" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Guided Sustainability Assessment Wizard
              </h2>
              <p className="text-xs text-slate-500">
                Step {wizStep + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[wizStep].title}. Missing data affects completeness and is never treated as zero.
              </p>
            </div>
            <div className="flex gap-1.5">
              {WIZARD_STEPS.map((s, i) => (
                <button
                  key={s.title}
                  onClick={() => setWizStep(i)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    wizStep === i ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {i + 1}. {s.title.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {WIZARD_STEPS[wizStep].fields.map((f) => {
              const cur = wizValues[f.key] || { value: "", missing: false };
              return (
                <div key={f.key} className="rounded-2xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-slate-900">{f.label}</label>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                      {f.unit}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{f.help}</p>
                  <input
                    type="number"
                    step="any"
                    disabled={cur.missing}
                    value={cur.missing ? "" : cur.value}
                    onChange={(e) =>
                      setWizValues((prev) => ({
                        ...prev,
                        [f.key]: { value: e.target.value, missing: false },
                      }))
                    }
                    placeholder={cur.missing ? "Marked as Unknown / N/A" : `Enter value (${f.unit})`}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cur.missing}
                      onChange={(e) =>
                        setWizValues((prev) => ({
                          ...prev,
                          [f.key]: { value: "", missing: e.target.checked },
                        }))
                      }
                    />
                    <span>Unknown / not available</span>
                  </label>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={wizStep === 0}
              onClick={() => setWizStep(wizStep - 1)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={saveWizardStep}
              disabled={busy === "wizard"}
              className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {busy === "wizard"
                ? "Saving..."
                : wizStep < WIZARD_STEPS.length - 1
                  ? "Save Draft & Next"
                  : "Save Draft"}
            </button>
          </div>
        </div>
      )}

      {/* DOCUMENTS TAB */}
      {tab === "documents" && (
        <div className="space-y-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (!file || !periods[0]?.id) return;
              setBusy("upload");
              try {
                const fd = new FormData();
                fd.append("file", file);
                fd.append("reporting_period_id", periods[0].id);
                fd.append("document_type", "utility_bill");
                await api.uploadDocument(fd);
                setNotice({ type: "ok", text: `Uploaded ${file.name} with SHA-256 hash.` });
                await loadAll();
              } catch (err) {
                setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Upload failed." });
              } finally {
                setBusy(null);
              }
            }}
            className={`flex flex-col gap-3 rounded-2xl border-2 border-dashed p-6 sm:flex-row sm:items-center sm:justify-between transition ${
              dragActive ? "border-[#4C8C4A] bg-emerald-50" : "border-emerald-300 bg-emerald-50/40"
            }`}
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Upload Utility Bills, Water/Waste Reports, or CSVs
              </h2>
              <p className="text-sm text-slate-600">
                Drag &amp; drop or browse (PDF, CSV, PNG, JPG). AI-extracted values always require your confirmation.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
              <Upload className="h-4 w-4" />
              <span>{busy === "upload" ? "Uploading..." : "Upload Document"}</span>
              <input type="file" accept=".pdf,.csv,.png,.jpg,.jpeg" onChange={handleUpload} className="hidden" />
            </label>
          </div>

          {extracted && (
            <div className="rounded-2xl border border-emerald-300 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Extracted Fields: {extracted.filename}</h3>
                  <p className="text-xs text-slate-500">{extracted.data.model_label}</p>
                </div>
                <button
                  onClick={handleConfirmExtracted}
                  disabled={busy === "confirm"}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{busy === "confirm" ? "Confirming..." : "Confirm & Save to Metrics"}</span>
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {(extracted.data.fields || []).map((f: any, idx: number) => (
                  <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                    <p className="font-semibold text-slate-900">{f.field}</p>
                    <p className="text-emerald-800 font-mono">{f.value} {f.unit}</p>
                    <p className="text-xs text-slate-500">Confidence: {Math.round((f.confidence || 0) * 100)}%</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3">
            {docs.map((doc) => (
              <div key={doc.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{doc.filename}</p>
                    <p className="text-xs text-slate-500">
                      {doc.document_type} • Status: {doc.status} • SHA256:{" "}
                      <span className="font-mono">{doc.sha256_hash?.slice(0, 12)}...</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleExtract(doc)}
                  disabled={busy === `extract-${doc.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{busy === `extract-${doc.id}` ? "Extracting..." : "Run Extraction"}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* METRICS & CSV EXPORT TAB */}
      {tab === "metrics" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Recorded Sustainability Metrics</h2>
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100">
                <Upload className="h-4 w-4" />
                <span>Import CSV</span>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file || !periods[0]?.id) return;
                    const text = await file.text();
                    const lines = text.split(/\r?\n/).slice(1).filter(Boolean);
                    const parsed = lines
                      .map((line) => line.split(","))
                      .filter((cols) => cols.length >= 3 && cols[0] && cols[1])
                      .map((cols) => ({
                        metric_key: cols[0].trim(),
                        value: Number(cols[1].trim()),
                        unit: cols[2].trim(),
                        source_type: "csv_import",
                        is_missing: false,
                      }))
                      .filter((r) => !Number.isNaN(r.value));
                    if (parsed.length === 0) {
                      setNotice({ type: "err", text: "No valid metric_key,value,unit rows found in CSV." });
                      return;
                    }
                    setBusy("import");
                    try {
                      await Promise.all(
                        parsed.map((p) =>
                          api.saveMetric({ reporting_period_id: periods[0].id, ...p })
                        )
                      );
                      setNotice({ type: "ok", text: `Imported ${parsed.length} metrics from CSV.` });
                      await loadAll();
                    } catch (err) {
                      setNotice({ type: "err", text: err instanceof ApiError ? err.message : "CSV import failed." });
                    } finally {
                      setBusy(null);
                    }
                  }}
                />
              </label>
              <button
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Metric</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Normalized</th>
                  <th className="px-4 py-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{m.metric_key}</td>
                    <td className="px-4 py-3 font-mono">{m.is_missing ? "Missing" : `${m.value} ${m.unit}`}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {m.normalized_value !== null ? `${m.normalized_value} ${m.normalized_unit}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{m.source_type} ({m.confirmation_status})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COMPANY PROFILE TAB (PRD FR-02) */}
      {tab === "profile" && profileForm && (
        <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <h2 className="text-lg font-bold text-slate-900">Company Profile &amp; Visibility Settings</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Company Name</label>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Sector</label>
              <input
                type="text"
                value={profileForm.sector}
                onChange={(e) => setProfileForm({ ...profileForm, sector: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
              <input
                type="text"
                value={profileForm.city}
                onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Country</label>
              <input
                type="text"
                value={profileForm.country}
                onChange={(e) => setProfileForm({ ...profileForm, country: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Funding Need Min (INR)</label>
              <input
                type="number"
                value={profileForm.funding_need_min}
                onChange={(e) => setProfileForm({ ...profileForm, funding_need_min: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Funding Need Max (INR)</label>
              <input
                type="number"
                value={profileForm.funding_need_max}
                onChange={(e) => setProfileForm({ ...profileForm, funding_need_max: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Project Title (For Green Finance)</label>
              <input
                type="text"
                value={profileForm.project_title}
                onChange={(e) => setProfileForm({ ...profileForm, project_title: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Visibility</label>
              <select
                value={profileForm.visibility}
                onChange={(e) => setProfileForm({ ...profileForm, visibility: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="investors">Visible to Matched Investors</option>
                <option value="passport">Public Passport Link Only</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={profileForm.passport_enabled}
                onChange={(e) => setProfileForm({ ...profileForm, passport_enabled: e.target.checked })}
              />
              <span>Enable Public Sustainability Passport</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={profileForm.consent_investor_contact}
                onChange={(e) => setProfileForm({ ...profileForm, consent_investor_contact: e.target.checked })}
              />
              <span>Allow Matched Investors to See Contact Info</span>
            </label>
          </div>
          <button
            type="submit"
            disabled={busy === "profile"}
            className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            {busy === "profile" ? "Saving..." : "Save Profile"}
          </button>
        </form>
      )}

      {/* PASSPORT TAB (PRD FR-13) */}
      {tab === "passport" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Sustainability Passport</h2>
              <p className="text-xs text-slate-500">
                Shareable, privacy-preserving summary of your approved ESG status.
              </p>
            </div>
            <div className="flex gap-2">
              {verifyUrl && (
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(verifyUrl);
                    setNotice({ type: "ok", text: "Verification URL copied to clipboard." });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Link</span>
                </button>
              )}
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / PDF</span>
              </button>
              {credential?.credential_id && (
                <Link
                  href={`/verify/${credential.credential_id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Open Public Verification</span>
                </Link>
              )}
            </div>
          </div>

          {!credential ? (
            <div className="rounded-xl bg-slate-50 p-6 text-sm text-slate-600">
              No credential has been issued yet. Request verification once your assessment is complete, and a Reviewer will approve and anchor your credential.
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-2 text-sm">
              <p className="font-bold text-slate-900">Credential ID: <span className="font-mono">{credential.credential_id}</span></p>
              <p className="text-xs text-slate-600">Status: {credential.status} • Network: {credential.network_label}</p>
              <p className="font-mono text-xs text-slate-500 break-all">Manifest Hash: {credential.manifest_hash}</p>
            </div>
          )}

          {passport && (
            <pre className="rounded-xl bg-slate-50 p-4 text-xs text-slate-700 overflow-x-auto">
              {JSON.stringify(passport, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* FINANCE TAB */}
      {tab === "finance" && (
        <div className="grid gap-4 md:grid-cols-2">
          {opportunities.map((opp) => (
            <div key={opp.id} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    {opp.provider} • {opp.opportunity_type} {opp.is_demo ? "(Demo Opportunity)" : ""}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">{opp.title}</h3>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                  <Landmark className="h-3.5 w-3.5" />
                  Fit {Math.round(opp.fit_score ?? 0)}%
                </span>
              </div>
              <p className="text-sm text-slate-600">{opp.summary}</p>
              {opp.explanation && (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">{opp.explanation}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* COPILOT TAB */}
      {tab === "copilot" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-emerald-700" />
            <span>Ask About Your ESG Score &amp; Readiness</span>
          </h2>
          <form onSubmit={handleAsk} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. Why is my environmental score at this level and what should I improve first?"
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={busy === "ask"}
              className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {busy === "ask" ? "Thinking..." : "Ask"}
            </button>
          </form>
          {answer && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2 text-sm">
              <p className="text-slate-900 whitespace-pre-wrap">{answer.answer}</p>
              <p className="text-xs text-slate-500">Mode: {answer.mode}</p>
            </div>
          )}
        </div>
      )}

      {/* GREEN PARTNERS TAB */}
      {tab === "partners" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{tP("recommended")}</h2>
              <p className="text-xs text-slate-500">Matched to your ESG performance gaps, sector, and location.</p>
            </div>
            <Link href="/partners" className="text-xs font-semibold text-emerald-700 hover:underline">
              Browse Full Partner Directory →
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {recPartners.map((m) => (
              <div key={m.partner.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700">{m.partner.category}</p>
                    <h3 className="text-base font-bold text-slate-900">{m.partner.name}</h3>
                    <p className="text-xs text-slate-500">{m.partner.location}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                    {m.match_score}% Match
                  </span>
                </div>
                <p className="text-xs text-slate-600">{m.partner.description}</p>
                <div className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-slate-800">Why recommended:</p>
                  {(m.reasons || []).map((r: string, i: number) => (
                    <p key={i}>• {r}</p>
                  ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={reqNote[m.partner.id] || ""}
                    onChange={(e) => setReqNote({ ...reqNote, [m.partner.id]: e.target.value })}
                    placeholder="Describe your sustainability requirement..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <button
                    onClick={async () => {
                      const text = (reqNote[m.partner.id] || "").trim();
                      if (text.length < 5) {
                        setNotice({ type: "err", text: "Enter at least 5 characters describing your requirement." });
                        return;
                      }
                      setBusy("partner-req");
                      try {
                        await api.sendPartnershipRequest(m.partner.id, text);
                        setReqNote({ ...reqNote, [m.partner.id]: "" });
                        setNotice({ type: "ok", text: `Partnership request sent to ${m.partner.name}.` });
                        await loadAll();
                      } catch (err) {
                        setNotice({ type: "err", text: err instanceof ApiError ? err.message : "Request failed." });
                      } finally {
                        setBusy(null);
                      }
                    }}
                    disabled={busy === "partner-req"}
                    className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Request
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Your Partnership Requests ({partnerReqs.length})</h3>
            {partnerReqs.length === 0 ? (
              <p className="text-xs text-slate-500">No partnership requests sent yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {partnerReqs.map((r) => (
                  <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{r.partner_name} ({r.partner_category})</p>
                      <p className="text-slate-600">{r.requirements}</p>
                      {r.proposal_note && <p className="text-emerald-800 mt-0.5">Partner note: {r.proposal_note}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold">{r.status.replace("_", " ")}</span>
                      {r.status === "in_discussion" && (
                        <button
                          onClick={async () => {
                            await api.updateSmePartnershipRequest(r.id, "accepted");
                            setNotice({ type: "ok", text: "Partnership proposal accepted!" });
                            await loadAll();
                          }}
                          className="rounded-lg bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                        >
                          Accept
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ECO TOKENS TAB */}
      {tab === "eco" && eco && (
        <EcoTokenWorkspace eco={eco} onRefresh={loadAll} onNotice={setNotice} />
      )}
    </AppShell>
  );
}
