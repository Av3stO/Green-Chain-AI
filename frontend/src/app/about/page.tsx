import { PublicInfoPage } from "@/components/PublicInfoPage";

export default function AboutPage() {
  return (
    <PublicInfoPage
      eyebrow="About GreenChain AI"
      title="Prototype Sustainability Intelligence for SMEs"
      summary="GreenChain AI is an engineering prototype demonstrating how SMEs, reviewers, and impact investors can collaborate around verifiable sustainability data."
      points={[
        {
          title: "Built for Transparency",
          body: "All sample companies, investors, and finance opportunities in this prototype are clearly labelled as demo data.",
        },
        {
          title: "Not a Certifier or Lender",
          body: "GreenChain AI does not issue legally accredited ESG certifications, execute loans, or trade carbon credits/cryptocurrencies.",
        },
      ]}
    />
  );
}
