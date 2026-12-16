from app.methodology import MATCH_WEIGHTS

VERIFICATION_RANK = {
    "any": 0,
    "submitted": 1,
    "approved": 2,
    "anchored": 3,
}


def _status_rank(status: str | None) -> int:
    if status in {"anchored"}:
        return 3
    if status in {"approved", "approved_chain_pending"}:
        return 2
    if status in {"ready_for_review", "more_info_required", "rejected"}:
        return 1
    return 0


def ranges_overlap(a_min: float | None, a_max: float | None, b_min: float | None, b_max: float | None) -> bool | None:
    if None in (a_min, a_max, b_min, b_max):
        return None
    return a_min <= b_max and b_min <= a_max


def match_company(investor: dict, company: dict) -> dict | None:
    """Return a match dict, or None when a hard filter excludes the company."""
    reasons = []
    excluded = None

    sectors = [item.lower() for item in investor.get("sectors") or []]
    company_sector = (company.get("sector") or "").lower()
    if sectors and "any" not in sectors:
        if not company_sector:
            excluded = "Sector is unknown, so the company does not pass the sector filter."
        elif company_sector not in sectors:
            return None
        else:
            reasons.append(f"Sector {company.get('sector')} is in the investor's selected sectors.")

    geos = [item.lower() for item in investor.get("geographies") or []]
    country = (company.get("country") or "").lower()
    state = (company.get("state") or "").lower()
    city = (company.get("city") or "").lower()
    if geos and "any" not in geos:
        if not country and not state and not city:
            excluded = "Location is unknown, so the company does not pass the geography filter."
        elif not any(place in {country, state, city} or place in country for place in geos):
            return None
        else:
            reasons.append(f"Location matches the investor geography ({company.get('country') or company.get('city')}).")

    ticket = ranges_overlap(
        investor.get("min_ticket"),
        investor.get("max_ticket"),
        company.get("funding_need_min"),
        company.get("funding_need_max"),
    )
    if ticket is False:
        return None

    min_esg = investor.get("min_esg_score")
    score = company.get("overall_score")
    if min_esg is not None:
        if score is None or score < min_esg:
            return None
        reasons.append(f"ESG score {score:.1f} meets the minimum of {min_esg:.0f}.")

    required = investor.get("min_verification") or "any"
    if _status_rank(company.get("verification_status")) < VERIFICATION_RANK.get(required, 0):
        return None

    if excluded:
        return {
            "eligible": False,
            "match_score": None,
            "breakdown": [],
            "explanation": excluded,
        }

    components = []

    if not sectors or "any" in sectors:
        components.append(_component("sector_fit", None, "No sector preference is set, so sector fit is not scored."))
    else:
        components.append(_component("sector_fit", 100, f"Exact sector match on {company.get('sector')}."))

    if score is None:
        components.append(_component("esg_compatibility", None, "No ESG score is available, so this component is unknown and is not treated as a match."))
    else:
        components.append(_component("esg_compatibility", max(0, min(100, score)), f"Prototype ESG score is {score:.1f} out of 100."))

    if ticket is None:
        components.append(_component("ticket_size_fit", None, "Ticket size is unknown on one side, so it is not scored as a fit."))
    else:
        components.append(_component("ticket_size_fit", 100, "The company's stated funding need overlaps the investor ticket range."))
        reasons.append("Funding need overlaps the stated ticket size.")

    investor_themes = {item.lower() for item in investor.get("impact_themes") or []}
    company_themes = {item.lower() for item in company.get("impact_themes") or []}
    if not investor_themes:
        components.append(_component("impact_theme_fit", None, "No impact theme preference is set."))
    elif not company_themes:
        components.append(_component("impact_theme_fit", None, "The company has no recorded impact themes, so theme fit is unknown."))
    else:
        overlap = investor_themes & company_themes
        if not overlap:
            components.append(_component("impact_theme_fit", 0, "None of the investor's impact themes are recorded on the company profile."))
        else:
            fit = len(overlap) / len(investor_themes) * 100
            components.append(_component("impact_theme_fit", fit, "Shared themes: " + ", ".join(sorted(overlap)) + "."))
            reasons.append("Shared impact themes: " + ", ".join(sorted(overlap)) + ".")

    if not geos or "any" in geos:
        components.append(_component("geography_fit", 100 if country else None, "Geography preference is open." if country else "Company location is unknown."))
    else:
        components.append(_component("geography_fit", 100, "Geography passed the hard filter."))

    usable = [item for item in components if item["score"] is not None]
    weight = sum(item["weight"] for item in usable)
    match_score = (
        sum(item["score"] * item["weight"] for item in usable) / weight if weight else None
    )
    if not reasons:
        reasons.append("The company passed the hard filters. See the component scores for what was known.")
    reasons.append("This match is informational. It is not investment advice or a funding commitment.")
    return {
        "eligible": True,
        "match_score": round(match_score, 2) if match_score is not None else None,
        "breakdown": components,
        "explanation": " ".join(reasons),
    }


def _component(key: str, score: float | None, reason: str) -> dict:
    return {
        "key": key,
        "label": key.replace("_", " "),
        "weight": MATCH_WEIGHTS[key],
        "score": round(score, 2) if score is not None else None,
        "reason": reason,
    }


def rank_opportunities_for_company(company: dict, opportunities: list[dict]) -> list[dict]:
    ranked = []
    for opportunity in opportunities:
        if opportunity.get("status") not in {None, "active"}:
            continue
        sectors = [item.lower() for item in opportunity.get("sectors") or []]
        if sectors and "any" not in sectors and (company.get("sector") or "").lower() not in sectors:
            continue
        geos = [item.lower() for item in opportunity.get("geographies") or []]
        country = (company.get("country") or "").lower()
        if geos and "any" not in geos and country not in geos:
            continue
        overlap = ranges_overlap(
            company.get("funding_need_min"),
            company.get("funding_need_max"),
            opportunity.get("min_amount"),
            opportunity.get("max_amount"),
        )
        if overlap is False:
            continue
        required = opportunity.get("min_verification") or "any"
        if _status_rank(company.get("verification_status")) < VERIFICATION_RANK.get(required, 0):
            continue
        reasons = ["Demo opportunity. This is not a live offer from a lender."]
        if (company.get("sector") or "").lower() in sectors or "any" in sectors or not sectors:
            reasons.append("Sector is within the stated focus.")
        if overlap is None:
            reasons.append("Ticket overlap is unknown because a funding amount is missing. It is not counted as a positive fit.")
            fit = None
        else:
            reasons.append("The stated funding need overlaps the opportunity amount range.")
            fit = 100
        ranked.append({**opportunity, "fit_score": fit, "explanation": " ".join(reasons)})
    ranked.sort(key=lambda item: (item["fit_score"] is None, -(item["fit_score"] or 0), item.get("title") or ""))
    return ranked
