"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Clock, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { api, ApiError } from "@/lib/api";
import { Navbar } from "@/components/Navbar";

function BlogPostContent() {
  const tB = useTranslations("Blog");
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const [post, setPost] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    api
      .getBlogPost(slug)
      .then((res) => setPost(res.post))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Article not found."))
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 space-y-6">
      <Link href="/blog" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4C8C4A] dark:text-[#A8D8B9] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{tB("backToBlog")}</span>
      </Link>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#4C8C4A]" />
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center text-sm text-red-700">
          {error}
        </div>
      ) : (
        <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="rounded-full bg-[#E1F5A9] px-3 py-0.5 font-semibold text-[#1E3B1D] dark:bg-[#1D3526] dark:text-[#E1F5A9]">
              {post.category}
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Clock className="h-3.5 w-3.5" /> {post.read_minutes} min read
            </span>
            <span className="text-slate-500">By {post.author_name}</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl leading-tight">
            {post.title}
          </h1>
          <p className="text-base font-medium text-slate-600 border-l-4 border-[#4C8C4A] pl-4">
            {post.excerpt}
          </p>
          <div className="space-y-4 text-sm sm:text-base leading-relaxed text-slate-700 whitespace-pre-line">
            {post.content}
          </div>
        </article>
      )}
    </main>
  );
}

export default function BlogPostPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={null} activeRole="blog" />
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#4C8C4A]" />
          </div>
        }
      >
        <BlogPostContent />
      </Suspense>
    </div>
  );
}
