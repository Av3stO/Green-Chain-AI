"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock, Loader2, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Navbar } from "@/components/Navbar";

export default function BlogIndexPage() {
  const tB = useTranslations("Blog");
  const [posts, setPosts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .listBlog({ category: category || undefined, search: search || undefined })
      .then((res) => setPosts(res.posts || []))
      .finally(() => setLoading(false));
  }, [category, search]);

  const categories = ["ESG Methodology", "Verification & Trust", "Ecosystem & Partners", "Product & Architecture"];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={null} activeRole="blog" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 space-y-8">
        <div className="rounded-3xl border border-[#B2C8A2]/50 bg-gradient-to-br from-[#A8D8B9]/25 via-[#F6E2B5]/20 to-[#E1F5A9]/25 p-6 sm:p-10 space-y-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4C8C4A] dark:text-[#A8D8B9]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>{tB("eyebrow")}</span>
          </p>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-5xl">
            {tB("title")}
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-slate-600">
            {tB("subtitle")}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tB("searchPlaceholder")}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#4C8C4A]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
          >
            <option value="">{tB("allTopics")}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-[#4C8C4A]" />
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No articles found for your search.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group rounded-3xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-4 transition hover:border-[#4C8C4A] hover:shadow-md"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded-full bg-[#E1F5A9] px-2.5 py-0.5 font-semibold text-[#1E3B1D] dark:bg-[#1D3526] dark:text-[#E1F5A9]">
                      {post.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {post.read_minutes} min read
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 group-hover:text-[#4C8C4A] dark:group-hover:text-[#A8D8B9] transition">
                    {post.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-600">{post.excerpt}</p>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{post.author_name}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#4C8C4A] dark:text-[#A8D8B9]">
                    Read article <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
