import { PublicInfoPage } from "@/components/PublicInfoPage";

export default function ForSmesPage() {
  return (
    <PublicInfoPage
      eyebrow="For SMEs"
      title="Turn Utility Bills into a Shareable Sustainability Passport"
      summary="Designed for small and medium-sized enterprises without dedicated ESG teams."
      points={[
        {
          title: "Guided Assessment Wizard",
          body: "Step-by-step data capture with clear unit definitions, missing-data handling, and draft saving.",
        },
        {
          title: "Actionable Gap Recommendations",
          body: "Receive prioritized recommendations tied directly to your missing evidence and lowest-scoring ESG categories.",
        },
        {
          title: "Finance Readiness Indicator",
          body: "Track data completeness, evidence coverage, targets, and project clarity separately from your ESG score.",
        },
        {
          title: "Shareable Verification Link",
          body: "Once approved, share your Sustainability Passport URL with banks, buyers, and impact investors.",
        },
      ]}
    />
  );
}
