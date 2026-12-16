import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export function PublicInfoPage({
  eyebrow,
  title,
  summary,
  points,
}: {
  eyebrow: string;
  title: string;
  summary: string;
  points: Array<{ title: string; body: string }>;
}) {
  const tints = ["vb-tint-mint", "vb-tint-sand", "vb-tint-lime", "vb-tint-mint"];
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={null} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4C8C4A] dark:text-[#A8D8B9] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>

        <div className="vb-bento vb-tint-sand p-6 sm:p-10 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#4C8C4A] dark:text-[#A8D8B9]">
            {eyebrow}
          </p>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-5xl">{title}</h1>
          <p className="text-base leading-relaxed text-slate-600 max-w-3xl">{summary}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {points.map((p, idx) => (
            <div key={p.title} className={`vb-bento ${tints[idx % tints.length]} p-6 space-y-2`}>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#4C8C4A] dark:text-[#A8D8B9] shrink-0" />
                <span>{p.title}</span>
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">{p.body}</p>
            </div>
          ))}
        </div>

        <div className="vb-bento vb-tint-forest p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-base font-bold text-white">
              Try the Interactive Demo Workflow
            </p>
            <p className="text-xs text-[#E1F5A9]">
              Sign in as an SME, Reviewer, Investor, Partner, or Admin on the home portal.
            </p>
          </div>
          <Link
            href="/#demo-accounts"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E1F5A9] px-5 py-2.5 text-sm font-bold text-[#14261A] hover:bg-[#F6E2B5] transition"
          >
            <span>Open Demo Portal</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
