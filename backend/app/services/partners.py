from app.models import Assessment, Company, PartnerProfile, SustainabilityMetric

PARTNER_CATEGORIES = [
    "Green Technology Providers",
    "Sustainability Consultants",
    "Environmental Auditors",
    "Renewable Energy Providers",
    "Waste Management Organizations",
    "NGOs and Sustainability Organizations",
    "Financial Institutions",
    "Research and Innovation Partners",
]


def partner_out(row: PartnerProfile) -> dict:
    return {
        "id": row.id,
        "user_id": row.user_id,
        "name": row.name,
        "logo_text": row.logo_text or "".join(w[0].upper() for w in row.name.split()[:2]),
        "description": row.description,
        "category": row.category,
        "services": row.services or [],
        "expertise": row.expertise or [],
        "location": row.location,
        "contact_email": row.contact_email,
        "contact_phone": row.contact_phone,
        "website": row.website,
        "opportunities": row.opportunities or [],
        "is_available": row.is_available,
        "verification_status": row.verification_status,
        "verification_note": row.verification_note,
        "is_demo": row.is_demo,
    }


def match_partners_for_company(
    partners: list[PartnerProfile],
    company: Company,
    assessment: Assessment | None,
    metrics: list[SustainabilityMetric],
) -> list[dict]:
    """Recommend partners based on SME ESG performance gaps, industry, and location."""
    metric_map = {m.metric_key: m for m in metrics}
    gaps: list[str] = []

    ren = metric_map.get("renewable_electricity_pct")
    if ren is None or ren.is_missing or (ren.normalized_value is not None and ren.normalized_value < 40):
        gaps.append("renewable_energy")

    waste_tot = metric_map.get("waste_total_kg")
    waste_rec = metric_map.get("waste_recycled_kg")
    if (
        waste_tot is None
        or waste_rec is None
        or waste_tot.is_missing
        or waste_rec.is_missing
        or (
            waste_tot.normalized_value
            and waste_rec.normalized_value is not None
            and (waste_rec.normalized_value / max(waste_tot.normalized_value, 1)) < 0.5
        )
    ):
        gaps.append("waste_circularity")

    water = metric_map.get("water_m3")
    if water is None or water.is_missing or (assessment and (assessment.environmental_score or 0) < 75):
        gaps.append("efficiency_consulting")

    if not assessment or assessment.status not in {"approved", "anchored"}:
        gaps.append("verification_audit")

    if company.funding_need_min or company.funding_need_max:
        gaps.append("green_finance")

    results: list[dict] = []
    company_loc = f"{company.city} {company.state} {company.country}".lower()

    for p in partners:
        if p.verification_status != "verified" or not p.is_available:
            continue
        score = 35
        reasons: list[str] = []
        matched_gaps: list[str] = []

        cat = p.category
        if "renewable_energy" in gaps and cat in {"Renewable Energy Providers", "Green Technology Providers"}:
            score += 30
            matched_gaps.append("Low or missing renewable electricity share")
            reasons.append("Addresses your renewable energy gap with clean power & efficiency services.")
        if "waste_circularity" in gaps and cat == "Waste Management Organizations":
            score += 28
            matched_gaps.append("Waste recycling / circularity improvement")
            reasons.append("Helps improve waste diversion and recycling metrics.")
        if "efficiency_consulting" in gaps and cat in {"Sustainability Consultants", "Research and Innovation Partners"}:
            score += 22
            matched_gaps.append("Environmental score & resource efficiency")
            reasons.append("Supports baseline ESG reporting and resource-efficiency planning.")
        if "verification_audit" in gaps and cat == "Environmental Auditors":
            score += 24
            matched_gaps.append("Evidence verification readiness")
            reasons.append("Prepares your evidence trail for human-verified certification.")
        if "green_finance" in gaps and cat == "Financial Institutions":
            score += 25
            matched_gaps.append("Green capital & financing need")
            reasons.append("Aligns with your stated green project funding requirements.")
        if cat == "NGOs and Sustainability Organizations":
            score += 15
            reasons.append("Provides community, training, and ecosystem sustainability programs.")

        if p.location and any(part in p.location.lower() for part in company_loc.split() if len(part) > 2):
            score += 12
            reasons.append(f"Active in your region ({p.location}).")

        if company.sector and any(company.sector.lower() in s.lower() for s in (p.expertise or []) + (p.services or [])):
            score += 10
            reasons.append(f"Has relevant experience in {company.sector}.")

        if not reasons:
            reasons.append(f"Verified {p.category} available for SME sustainability collaboration.")

        results.append(
            {
                "partner": partner_out(p),
                "match_score": min(99, score),
                "matched_gaps": matched_gaps,
                "reasons": reasons,
            }
        )

    results.sort(key=lambda item: item["match_score"], reverse=True)
    return results
