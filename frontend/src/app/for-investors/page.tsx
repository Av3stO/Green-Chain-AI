import { PublicInfoPage } from "@/components/PublicInfoPage";

export default function ForInvestorsPage() {
  return (
    <PublicInfoPage
      eyebrow="For Impact Investors & Lenders"
      title="Screen SMEs with Transparent Evidence & Explainable Matching"
      summary="Filter verified SMEs by sector, geography, ticket size, and verification status—with full visibility into why each match scored as it did."
      points={[
        {
          title: "Hard Eligibility Filters",
          body: "Filter out non-overlapping sectors, geographies, ticket sizes, or minimum ESG/verification requirements.",
        },
        {
          title: "Transparent Weighted Ranking",
          body: "Inspect exact score components (Sector 30%, ESG 25%, Ticket Size 20%, Impact Themes 15%, Geography 10%). Missing data is never treated as a positive match.",
        },
        {
          title: "Privacy-Preserving Discovery",
          body: "Only company-approved shareable fields are visible; contact details are shared only with SME consent.",
        },
        {
          title: "Non-Binding Interest Workflow",
          body: "Shortlist promising SMEs and send non-binding expressions of interest directly through the platform.",
        },
      ]}
    />
  );
}
