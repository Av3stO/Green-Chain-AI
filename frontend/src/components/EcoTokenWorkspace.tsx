"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  Gift,
  History,
  ShieldCheck,
  Sparkles,
  Ticket,
  Wallet,
  XCircle,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";

interface EcoTokenWorkspaceProps {
  eco: any;
  onRefresh: () => Promise<void>;
  onNotice: (n: { type: "ok" | "err"; text: string }) => void;
}

export function EcoTokenWorkspace({ eco, onRefresh, onNotice }: EcoTokenWorkspaceProps) {
  const tE = useTranslations("ECOToken");
  const [subTab, setSubTab] = useState<"overview" | "earn" | "marketplace" | "history">("overview");
  const [busy, setBusy] = useState<string | null>(null);
  const [claimRule, setClaimRule] = useState<string>("carbon_reduction_verified");
  const [evidenceRef, setEvidenceRef] = useState<string>("");
  const [claimNote, setClaimNote] = useState<string>("");
  const [confirmItem, setConfirmItem] = useState<any | null>(null);

  if (!eco) return null;

  const wallet = eco.wallet || {
    wallet_address: "",
    balance: eco.balance ?? 0,
    total_earned: eco.total_earned ?? 0,
    total_redeemed: eco.total_redeemed ?? 0,
    pending_rewards: eco.pending_rewards ?? 0,
  };
  const analytics = eco.analytics || { monthly_series: [], ai_recommendations: [] };
  const activities = eco.activities || [];
  const redemptions = eco.redemptions || [];
  const transactions = eco.transactions || [];
  const rules = eco.rules || [];
  const utilities = eco.utilities || [];

  const maxMonthly = Math.max(
    10,
    ...((analytics.monthly_series || []).map((m: any) => Math.max(m.earned || 0, m.redeemed || 0)))
  );

  async function handleClaimSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy("claim");
    try {
      await api.claimEcoReward(claimRule, evidenceRef, claimNote);
      setEvidenceRef("");
      setClaimNote("");
      onNotice({ type: "ok", text: "Reward activity submitted for verification." });
      await onRefresh();
    } catch (err) {
      onNotice({ type: "err", text: err instanceof ApiError ? err.message : "Could not submit claim." });
    } finally {
      setBusy(null);
    }
  }

  async function handleConfirmRedeem() {
    if (!confirmItem) return;
    setBusy("redeem");
    try {
      await api.redeemEcoUtility(confirmItem.id);
      onNotice({ type: "ok", text: `Redeemed ${confirmItem.title} (-${confirmItem.cost_tokens} ECO).` });
      setConfirmItem(null);
      await onRefresh();
    } catch (err) {
      onNotice({ type: "err", text: err instanceof ApiError ? err.message : "Redemption failed." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Prototype Disclaimer */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
        <strong>{eco.is_simulated ? tE("simulatedChain") : tE("rpcChain")}:</strong> {eco.disclaimer}
      </div>

      {/* ECO TOKEN WALLET HEADER CARD */}
      <div className="vb-bento vb-tint-forest p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E1F5A9]">
                <Wallet className="h-4 w-4" />
                <span>{tE("walletTitle")}</span>
              </p>
              {eco.level?.name && (
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-[#E1F5A9]">
                  {eco.level.name}
                </span>
              )}
            </div>
            <p className="text-4xl font-extrabold text-white">
              {Number(wallet.balance || 0).toLocaleString()} ECO
            </p>
            <p className="text-xs text-white/80">
              {tE("balance")}
              {eco.level?.next_level && ` • Next milestone: ${eco.level.next_level} (${eco.level.next_threshold} lifetime ECO)`}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 px-3.5 py-2 text-right text-xs text-white/90">
            <p className="text-[10px] uppercase tracking-wider text-[#E1F5A9]">{tE("walletAddress")}</p>
            <p className="font-mono font-semibold">{wallet.wallet_address || "0xGC...SIM"}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-white/10 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">{tE("earned")}</p>
            <p className="mt-1 text-xl font-bold text-[#E1F5A9]">+{Number(wallet.total_earned || 0).toLocaleString()} ECO</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">{tE("redeemed")}</p>
            <p className="mt-1 text-xl font-bold text-white">{Number(wallet.total_redeemed || 0).toLocaleString()} ECO</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">{tE("pending")}</p>
            <p className="mt-1 text-xl font-bold text-[#F6E2B5]">{Number(wallet.pending_rewards || 0).toLocaleString()} ECO</p>
          </div>
        </div>
      </div>

      {/* SUB-NAVIGATION */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "overview" as const, label: tE("tabOverview"), icon: BarChart3 },
          { id: "earn" as const, label: tE("tabEarn"), icon: Award },
          { id: "marketplace" as const, label: tE("tabMarketplace"), icon: Gift },
          { id: "history" as const, label: tE("tabHistory"), icon: History },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#14261A] text-[#E1F5A9] dark:bg-[#A8D8B9] dark:text-[#0F1F15]"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#2C4A39] dark:bg-[#14251C] dark:text-[#D5E6DA]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. WALLET & ANALYTICS */}
      {subTab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-[#223B2D] dark:bg-[#14241B]">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#4C8C4A]" />
              <span>{tE("monthlyStats")}</span>
            </h3>
            {(analytics.monthly_series || []).length === 0 ? (
              <p className="text-xs text-slate-500">{tE("emptyTx")}</p>
            ) : (
              <div className="space-y-3">
                {analytics.monthly_series.map((m: any) => (
                  <div key={m.month} className="space-y-1.5 text-xs">
                    <div className="flex justify-between font-semibold text-slate-700">
                      <span>{m.month}</span>
                      <span>+{m.earned} / -{m.redeemed} ECO</span>
                    </div>
                    <div className="flex gap-1.5 h-2.5">
                      <div
                        className="rounded-full bg-[#4C8C4A]"
                        style={{ width: `${Math.max(4, Math.round((m.earned / maxMonthly) * 100))}%` }}
                      />
                      {m.redeemed > 0 && (
                        <div
                          className="rounded-full bg-amber-400"
                          style={{ width: `${Math.max(4, Math.round((m.redeemed / maxMonthly) * 100))}%` }}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {(eco.achievements || []).length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Verifiable Engagement Milestones (Not Official Certification)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {eco.achievements.map((ach: any) => (
                    <span
                      key={ach.key}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        ach.unlocked
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {ach.title}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-[#223B2D] dark:bg-[#14241B]">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#4C8C4A]" />
                <span>{tE("aiRecs")}</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">{tE("aiNote")}</p>
            </div>
            <div className="space-y-3">
              {(analytics.ai_recommendations || []).map((rec: any, i: number) => (
                <div key={i} className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3.5 space-y-1 dark:border-[#2C4A39] dark:bg-[#1A2E23]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{rec.title}</p>
                    <span className="rounded-full bg-[#E1F5A9] px-2 py-0.5 text-[11px] font-bold text-[#14261A]">
                      +{rec.potential_reward} ECO
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{rec.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. EARN ECO TOKENS */}
      {subTab === "earn" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-[#223B2D] dark:bg-[#14241B]">
              <h3 className="text-base font-bold text-slate-900">{tE("opportunities")}</h3>
              <div className="divide-y divide-slate-100 text-xs dark:divide-[#223B2D]">
                {rules.map((rule: any) => (
                  <div key={rule.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#4C8C4A]">
                        {rule.category || "Sustainability"}
                      </span>
                      <p className="font-semibold text-slate-900">{rule.title}</p>
                      <p className="text-slate-500">{rule.description}</p>
                      {rule.eligibility_condition && (
                        <p className="text-[11px] text-slate-400">Eligibility: {rule.eligibility_condition}</p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800">
                      +{rule.reward_amount} ECO
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleClaimSubmit}
              className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit dark:border-[#223B2D] dark:bg-[#14241B]"
            >
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#4C8C4A]" />
                <span>{tE("claimTitle")}</span>
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Activity Category</label>
                <select
                  value={claimRule}
                  onChange={(e) => setClaimRule(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-[#2C4A39] dark:bg-[#0F1F15]"
                >
                  {rules.filter((r: any) => r.enabled).map((r: any) => (
                    <option key={r.activity_key} value={r.activity_key}>
                      {r.title} (+{r.reward_amount} ECO)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{tE("activityRef")}</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={evidenceRef}
                  onChange={(e) => setEvidenceRef(e.target.value)}
                  placeholder="e.g. BILL-2026-12 or SOLAR-PPA-01"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{tE("activityNote")}</label>
                <textarea
                  rows={3}
                  value={claimNote}
                  onChange={(e) => setClaimNote(e.target.value)}
                  placeholder="Summarize verified energy, water, carbon, or partnership action..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy === "claim"}
                className="w-full rounded-xl bg-[#4C8C4A] py-2.5 text-xs font-bold text-white hover:bg-[#3d733b] disabled:opacity-50"
              >
                {busy === "claim" ? "..." : tE("claimBtn")}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-[#223B2D] dark:bg-[#14241B]">
            <h3 className="text-base font-bold text-slate-900">{tE("claimsTitle")} ({activities.length})</h3>
            {activities.length === 0 ? (
              <p className="text-xs text-slate-500">{tE("emptyClaims")}</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {activities.map((a: any) => (
                  <div key={a.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{a.title} (+{a.reward_amount} ECO)</p>
                      <p className="text-slate-500">Ref: <span className="font-mono">{a.evidence_ref}</span> {a.note ? `• ${a.note}` : ""}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                        a.verification_status === "approved"
                          ? "bg-emerald-50 text-emerald-800"
                          : a.verification_status === "pending"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-red-50 text-red-700"
                      }`}
                    >
                      {a.verification_status === "approved" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : a.verification_status === "pending" ? (
                        <Clock className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {a.verification_status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. REWARDS MARKETPLACE */}
      {subTab === "marketplace" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {utilities.map((u: any) => (
              <div key={u.id} className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4 dark:border-[#223B2D] dark:bg-[#14241B]">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#4C8C4A]">
                      {u.category} • {u.status.replace("_", " ")}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {u.stock_remaining >= 0 ? `${u.stock_remaining} left` : "Unlimited"}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900">{u.title}</h4>
                  <p className="text-xs text-slate-600">{u.description}</p>
                  {u.eligibility_requirement && (
                    <p className="text-[11px] text-slate-400">Eligibility: {u.eligibility_requirement}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-sm font-extrabold text-[#4C8C4A]">{u.cost_tokens} ECO</span>
                  <button
                    type="button"
                    disabled={busy === "redeem" || wallet.balance < u.cost_tokens || u.status === "disabled" || u.stock_remaining === 0}
                    onClick={() => setConfirmItem(u)}
                    className="rounded-xl bg-[#14261A] px-4 py-2 text-xs font-bold text-[#E1F5A9] hover:bg-[#23412D] disabled:opacity-40"
                  >
                    {tE("redeemBtn")}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-[#223B2D] dark:bg-[#14241B]">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Ticket className="h-4 w-4 text-[#4C8C4A]" />
              <span>{tE("myRedemptions")} ({redemptions.length})</span>
            </h3>
            {redemptions.length === 0 ? (
              <p className="text-xs text-slate-500">{tE("emptyRedemptions")}</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {redemptions.map((r: any) => (
                  <div key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{r.utility_title}</p>
                      <p className="font-mono text-emerald-700 font-bold">Voucher: {r.voucher_code}</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                      -{r.cost_tokens} ECO • {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. TRANSACTION HISTORY */}
      {subTab === "history" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-[#223B2D] dark:bg-[#14241B]">
          <h3 className="text-base font-bold text-slate-900">{tE("history")}</h3>
          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500">{tE("emptyTx")}</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {transactions.map((tx: any) => (
                <div key={tx.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg ${
                        tx.tx_type === "earn" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {tx.tx_type === "earn" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </span>
                    <div>
                      <p className="font-semibold text-slate-900">
                        {tx.tx_type === "earn" ? `+${tx.amount}` : `-${tx.amount}`} ECO — {tx.note}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 break-all">
                        TX: {tx.tx_hash} • {tx.network_label}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      tx.status === "confirmed"
                        ? "bg-emerald-50 text-emerald-800"
                        : tx.status === "pending"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-red-50 text-red-700"
                    }`}
                  >
                    {tx.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONFIRMATION DIALOG */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl dark:border-[#2C4A39] dark:bg-[#122119]">
            <h3 className="text-lg font-bold text-slate-900">{tE("confirmRedeem")}</h3>
            <p className="text-sm text-slate-600">{tE("confirmRedeemText")}</p>
            <div className="rounded-xl bg-slate-50 p-3.5 text-xs space-y-1 dark:bg-[#1A2E23]">
              <p className="font-bold text-slate-900">{confirmItem.title}</p>
              <p className="text-emerald-700 font-bold">Cost: {confirmItem.cost_tokens} ECO</p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy === "redeem"}
                onClick={handleConfirmRedeem}
                className="rounded-xl bg-[#4C8C4A] px-4 py-2 text-xs font-bold text-white hover:bg-[#3d733b]"
              >
                {busy === "redeem" ? "..." : tE("confirmRedeem")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
