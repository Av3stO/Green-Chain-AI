"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Globe, Handshake, Loader2, Mail, MapPin, Search, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Navbar } from "@/components/Navbar";

export default function PartnersDirectoryPage() {
  const tP = useTranslations("GreenPartnership");
  const [categories, setCategories] = useState<string[]>([]);
  const [partners, setPartners] = useState<any[]>([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listPartners({
        category: category || undefined,
        search: search || undefined,
        verified_only: verifiedOnly,
      });
      setCategories(res.categories || []);
      setPartners(res.partners || []);
    } finally {
      setLoading(false);
    }
  }, [category, search, verifiedOnly]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={null} activeRole="partners" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2.5">
            <Handshake className="h-7 w-7 text-emerald-700" />
            <span>{tP("title")}</span>
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {tP("subtitle")}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search partner name, service, location..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">{tP("allCategories")}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
            />
            <span>{tP("verifiedOnly")}</span>
          </label>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
          </div>
        ) : partners.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No partners match your current filters.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {partners.map((p) => (
              <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4 shadow-2xs">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-sm font-bold text-white">
                        {p.logo_text}
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-slate-900">{p.name}</h2>
                        <p className="text-xs font-medium text-emerald-700">{p.category}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {p.verification_status === "verified" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="h-3 w-3" /> Verified Partner
                      </span>
                    ) : p.verification_status === "rejected" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-800 border border-red-200">
                        <XCircle className="h-3 w-3" /> Rejected
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
                        <Clock className="h-3 w-3" /> Pending Admin Review
                      </span>
                    )}
                    {p.is_demo && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        Demo Partner
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600">{p.description}</p>

                  {(p.services || []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {p.services.map((s: string) => (
                        <span key={s} className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-1 text-xs text-slate-500">
                  {p.location && (
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>{p.location}</span>
                    </p>
                  )}
                  {p.contact_email && (
                    <p className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      <span>{p.contact_email}</span>
                    </p>
                  )}
                  {p.website && (
                    <p className="flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{p.website}</span>
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
