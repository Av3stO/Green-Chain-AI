import { PublicInfoPage } from "@/components/PublicInfoPage";

export default function HowItWorksPage() {
  return (
    <PublicInfoPage
      eyebrow="Product Workflow"
      title="Measure → Assess → Improve → Verify → Connect"
      summary="GreenChain AI structures SME sustainability reporting into a reproducible, human-verified pipeline that prepares companies for green finance."
      points={[
        {
          title: "1. Measure & Upload Evidence",
          body: "SMEs enter energy, emissions, water, waste, social, and governance metrics and upload supporting utility bills or CSV/PDF reports.",
        },
        {
          title: "2. AI Extraction with Human Confirmation",
          body: "Supported fields are extracted with confidence scores and source references. Nothing affects scoring until confirmed by the user.",
        },
        {
          title: "3. Deterministic ESG & Finance Readiness",
          body: "Versioned Python rules normalize units and calculate Environmental (50%), Social (25%), and Governance (25%) scores alongside Finance Readiness.",
        },
        {
          title: "4. Reviewer Verification & Anchoring",
          body: "Independent reviewers inspect evidence and anomaly flags before approving and anchoring the canonical manifest hash.",
        },
      ]}
    />
  );
}
