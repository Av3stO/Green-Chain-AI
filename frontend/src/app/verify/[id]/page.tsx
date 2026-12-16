"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Navbar } from "@/components/Navbar";

function VerifyCredentialContent() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [cred, setCred] = useState<any>(null);
  const [verify, setVerify] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([api.getCredential(id), api.verifyCredential(id)])
      .then(([c, v]) => {
        setCred(c);
        setVerify(v);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Credential not found.");
      })
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center space-y-4">
          <AlertTriangle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="text-xl font-bold text-slate-900">
            Credential Verification Unavailable
          </h1>
          <p className="text-sm text-slate-600">{error}</p>
          <Link
            href="/"
            className="inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Back to Home
          </Link>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Sustainability Passport
                </h1>
                <p className="font-mono text-xs text-slate-500">
                  {cred?.credential_id}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                verify?.verified
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-800 border border-red-200"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {verify?.verified ? "Integrity Verified" : `Status: ${cred?.status}`}
              </span>
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 text-sm">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Company</p>
              <p className="font-bold text-slate-900">
                {cred?.manifest?.company?.name || "Verified SME"}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{cred?.manifest?.company?.sector || ""}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Overall ESG Score</p>
              <p className="font-bold text-emerald-800">
                {cred?.manifest?.scores?.overall_score ?? "—"}/100
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Formula: {cred?.manifest?.formula_version || "esg-prototype-v1"}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Issued At</p>
              <p className="font-bold text-slate-900">
                {cred?.issued_at ? new Date(cred.issued_at).toLocaleDateString() : "—"}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Public summary only (PII hidden)</p>
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-200 p-4 text-xs">
            <p>
              <span className="font-semibold text-slate-600">Network: </span>
              <span>{cred?.network_label}</span>
            </p>
            <p className="break-all">
              <span className="font-semibold text-slate-600">Manifest Hash: </span>
              <span className="font-mono">{cred?.manifest_hash}</span>
            </p>
            <p className="break-all">
              <span className="font-semibold text-slate-600">Transaction Ref: </span>
              <span className="font-mono">{cred?.tx_hash}</span>
            </p>
          </div>

          {verify?.limitation && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
              <span className="font-semibold">Verification Scope: </span>
              {verify.limitation}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default function VerifyCredentialPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={null} />
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
          </div>
        }
      >
        <VerifyCredentialContent />
      </Suspense>
    </div>
  );
}
