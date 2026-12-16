"""Deterministic ESG and finance-readiness calculations. LLMs must not call this to invent scores."""

from __future__ import annotations

from app.methodology import (
    EMISSIONS_INTENSITY_BEST,
    EMISSIONS_INTENSITY_WORST,
    EMPLOYEE_BAND_MIDPOINT,
    FINANCE_WEIGHTS,
    FORMULA_VERSION,
    GRID_SCREENING_KG_PER_KWH,
    INDICATORS,
    QUANTITATIVE_METRICS,
    REQUIRED_METRICS,
    VERIFICATION_POINTS,
    WATER_INTENSITY_BEST,
    WATER_INTENSITY_WORST,
    YES_NO_SCORES,
)


def _clamp(value: float, low: float = 0, high: float = 100) -> float:
    return max(low, min(high, value))


def _round(value: float | None) -> float | None:
    if value is None:
        return None
    return round(value, 2)


def _linear_inverse(value: float, best: float, worst: float) -> float:
    if value <= best:
        return 100.0
    if value >= worst:
        return 0.0
    return (worst - value) / (worst - best) * 100


def _metric_map(metrics: list[dict]) -> dict[str, dict]:
    return {item["metric_key"]: item for item in metrics}


def _present(metric: dict | None) -> bool:
    if not metric or metric.get("is_missing"):
        return False
    if metric.get("value_text") in {"yes", "no"}:
        return True
    return metric.get("normalized_value") is not None


def _num(metrics: dict[str, dict], key: str) -> float | None:
    item = metrics.get(key)
    if not _present(item):
        return None
    return item.get("normalized_value")


def score_assessment(
    metrics: list[dict],
    *,
    employee_band: str,
    evidence_metric_keys: set[str],
    verification_status: str,
    targets_defined: bool,
    project_description: str,
    expected_outcome: str,
    profile_fields: dict[str, str],
    extraction_confidences: list[float] | None = None,
    prior_metrics: list[dict] | None = None,
) -> dict:
    by_key = _metric_map(metrics)
    employees = EMPLOYEE_BAND_MIDPOINT.get(employee_band)
    supplied = [key for key in REQUIRED_METRICS if _present(by_key.get(key))]
    completeness = (len(supplied) / len(REQUIRED_METRICS) * 100) if REQUIRED_METRICS else None

    quantitative_supplied = [key for key in QUANTITATIVE_METRICS if _present(by_key.get(key))]
    linked = [key for key in quantitative_supplied if key in evidence_metric_keys]
    evidence_coverage = (len(linked) / len(quantitative_supplied) * 100) if quantitative_supplied else None

    indicators = []
    notes = []

    renewable = _num(by_key, "renewable_electricity_pct")
    if renewable is not None:
        indicators.append(_indicator("renewable_electricity", renewable, f"Renewable electricity is {renewable:.1f}%."))

    scope1 = _num(by_key, "scope1_tco2e")
    scope2 = _num(by_key, "scope2_tco2e")
    if scope1 is not None and scope2 is not None and employees:
        intensity = (scope1 + scope2) / employees
        indicators.append(
            _indicator(
                "emissions_intensity",
                _linear_inverse(intensity, EMISSIONS_INTENSITY_BEST, EMISSIONS_INTENSITY_WORST),
                f"Combined scope 1 and 2 intensity is {intensity:.2f} tCO2e per employee (band midpoint {employees}).",
            )
        )
    elif scope1 is None or scope2 is None:
        notes.append("Emissions intensity is excluded until both Scope 1 and Scope 2 are provided.")
    elif not employees:
        notes.append("Emissions intensity is excluded until an employee band is selected. The raw scopes are kept.")

    total_waste = _num(by_key, "waste_total_kg")
    recycled = _num(by_key, "waste_recycled_kg")
    if total_waste is not None and recycled is not None:
        if total_waste == 0 and recycled == 0:
            indicators.append(_indicator("recycling_rate", 100, "Total and recycled waste are both reported as zero."))
        elif recycled > total_waste:
            notes.append("Recycling rate is not scored because recycled waste exceeds total waste.")
        elif total_waste > 0:
            rate = recycled / total_waste * 100
            indicators.append(_indicator("recycling_rate", _clamp(rate), f"Recycling rate is {rate:.1f}%."))

    water = _num(by_key, "water_m3")
    if water is not None and employees:
        intensity = water / employees
        indicators.append(
            _indicator(
                "water_intensity",
                _linear_inverse(intensity, WATER_INTENSITY_BEST, WATER_INTENSITY_WORST),
                f"Water intensity is {intensity:.2f} m3 per employee.",
            )
        )
    elif water is not None and not employees:
        notes.append("Water intensity is excluded until an employee band is selected.")

    safety = _num(by_key, "safety_training_pct")
    if safety is not None:
        indicators.append(_indicator("safety_training", safety, f"Safety training coverage is {safety:.1f}%."))

    for key, metric_key in (
        ("workforce_policy", "has_workforce_policy"),
        ("grievance_process", "has_grievance_process"),
        ("sustainability_policy", "has_sustainability_policy"),
        ("compliance_process", "has_compliance_process"),
        ("esg_oversight", "has_esg_oversight"),
    ):
        item = by_key.get(metric_key)
        if _present(item):
            token = item.get("value_text")
            indicators.append(
                _indicator(key, YES_NO_SCORES[key][token], f"{metric_key} is '{token}'.")
            )

    def category_score(category: str) -> float | None:
        rows = [row for row in indicators if row["category"] == category]
        weight = sum(row["weight"] for row in rows)
        if not weight:
            return None
        return sum(row["score"] * row["weight"] for row in rows) / weight

    total_weight = sum(row["weight"] for row in indicators)
    overall = (
        sum(row["score"] * row["weight"] for row in indicators) / total_weight if total_weight else None
    )
    confidences = extraction_confidences or []
    extraction_confidence = sum(confidences) / len(confidences) if confidences else None

    finance = _finance_readiness(
        completeness=completeness,
        evidence_coverage=evidence_coverage,
        verification_status=verification_status,
        targets_defined=targets_defined,
        project_description=project_description,
        expected_outcome=expected_outcome,
        profile_fields=profile_fields,
    )
    flags = _flags(by_key, employees, prior_metrics or [])
    gaps = _gaps(by_key, evidence_coverage, completeness)

    return {
        "formula_version": FORMULA_VERSION,
        "overall_score": _round(overall),
        "environmental_score": _round(category_score("environmental")),
        "social_score": _round(category_score("social")),
        "governance_score": _round(category_score("governance")),
        "data_completeness": _round(completeness),
        "evidence_coverage": _round(evidence_coverage),
        "extraction_confidence": _round(extraction_confidence * 100 if extraction_confidence is not None else None),
        "finance_readiness": finance["score"],
        "finance_dimensions": finance["dimensions"],
        "indicators": indicators,
        "missing_required": [key for key in REQUIRED_METRICS if key not in supplied],
        "notes": notes,
        "flags": flags,
        "gaps": gaps,
        "disclaimer": (
            "This is a prototype assessment from submitted data and the published methodology. "
            "It is not an official ESG rating, certification, or lending decision."
        ),
        "input_snapshot": {
            "metrics": metrics,
            "employee_band": employee_band,
            "evidence_metric_keys": sorted(evidence_metric_keys),
            "verification_status": verification_status,
        },
    }


def _indicator(key: str, score: float, explanation: str) -> dict:
    meta = next(item for item in INDICATORS if item["key"] == key)
    return {
        "key": key,
        "label": meta["label"],
        "category": meta["category"],
        "subcategory": meta["subcategory"],
        "weight": meta["weight"],
        "score": round(_clamp(score), 2),
        "explanation": explanation,
        "rule": meta["rule"],
    }


def _finance_readiness(**kwargs) -> dict:
    completeness = kwargs["completeness"]
    evidence = kwargs["evidence_coverage"]
    verification = VERIFICATION_POINTS.get(kwargs["verification_status"], 0)
    targets = 100.0 if kwargs["targets_defined"] else 0.0
    has_project = bool((kwargs["project_description"] or "").strip())
    has_outcome = bool((kwargs["expected_outcome"] or "").strip())
    if has_project and has_outcome:
        project = 100.0
    elif has_project or has_outcome:
        project = 50.0
    else:
        project = 0.0
    required_profile = ["name", "sector", "country", "city", "employee_band", "description"]
    present_profile = sum(1 for key in required_profile if (kwargs["profile_fields"].get(key) or "").strip())
    profile = present_profile / len(required_profile) * 100

    dimensions = [
        _dimension("data_completeness", "Sustainability data completeness", completeness, "Share of required assessment fields that have a value."),
        _dimension("evidence_coverage", "Evidence coverage", evidence, "Share of supplied quantitative metrics linked to a document."),
        _dimension("verification_status", "Verification status", verification, "Human review state. This is not a credit decision."),
        _dimension("targets", "Defined sustainability target", targets, "Whether a time-bound improvement target is recorded."),
        _dimension("project_information", "Project and expected outcome", project, "Whether the finance narrative describes the project and the environmental outcome."),
        _dimension("business_profile", "Business profile", profile, "Whether the core company profile fields a finance provider would expect are filled in."),
    ]
    usable = [item for item in dimensions if item["score"] is not None]
    weight = sum(FINANCE_WEIGHTS[item["key"]] for item in usable)
    score = (
        sum(item["score"] * FINANCE_WEIGHTS[item["key"]] for item in usable) / weight if weight else None
    )
    missing_steps = [item["next_step"] for item in dimensions if item["score"] is not None and item["score"] < 80 and item["next_step"]]
    return {"score": _round(score), "dimensions": dimensions, "next_steps": missing_steps}


def _dimension(key: str, label: str, score: float | None, reason: str) -> dict:
    next_step = ""
    if score is None:
        next_step = f"Add the information needed for {label.lower()}."
    elif score < 80:
        next_step = f"Improve {label.lower()} before approaching a finance provider."
    return {
        "key": key,
        "label": label,
        "weight": FINANCE_WEIGHTS[key],
        "score": _round(score) if score is not None else None,
        "reason": reason,
        "next_step": next_step,
    }


def _flags(metrics: dict[str, dict], employees: int | None, prior: list[dict]) -> list[dict]:
    flags = []
    total = _num(metrics, "waste_total_kg")
    recycled = _num(metrics, "waste_recycled_kg")
    if total is not None and recycled is not None and recycled > total:
        flags.append(
            _flag(
                "waste_recycled_kg",
                "high",
                "Potential inconsistency: recycled or reused waste is greater than total waste.",
                "Correct the waste figures against the source document, then recalculate.",
            )
        )
    electricity = _num(metrics, "electricity_kwh")
    renewable = _num(metrics, "renewable_electricity_pct")
    scope2 = _num(metrics, "scope2_tco2e")
    if electricity is not None and scope2 is None:
        flags.append(
            _flag(
                "scope2_tco2e",
                "medium",
                "Electricity consumption is reported without Scope 2 emissions.",
                "Add a Scope 2 figure calculated with a stated emission factor, or mark Scope 2 as not available.",
            )
        )
    if electricity is not None and renewable is not None and scope2 is not None and electricity > 0:
        expected = electricity * (1 - renewable / 100) * GRID_SCREENING_KG_PER_KWH / 1000
        if expected > 0 and abs(scope2 - expected) / expected > 0.4:
            flags.append(
                _flag(
                    "scope2_tco2e",
                    "medium",
                    (
                        "Potential inconsistency between electricity use and Scope 2. "
                        f"A screening estimate using {GRID_SCREENING_KG_PER_KWH} kg CO2e/kWh "
                        f"(illustrative, not an official factor) is about {expected:.1f} tCO2e, "
                        f"while reported Scope 2 is {scope2:.1f} tCO2e."
                    ),
                    "Confirm the emission factor and whether renewable electricity was applied in the market-based total.",
                )
            )
    prior_map = _metric_map(prior)
    for key, current in metrics.items():
        previous = _num(prior_map, key)
        value = _num({key: current}, key)
        if previous and value is not None and previous > 0 and abs(value - previous) / previous > 0.5:
            flags.append(
                _flag(
                    key,
                    "medium",
                    f"Potential inconsistency: {key} changed by more than 50% from the prior reporting period ({previous:g} to {value:g}).",
                    "Add a note explaining the operational change, or correct the figure.",
                )
            )
    if not employees:
        flags.append(
            _flag(
                "employee_band",
                "low",
                "Employee band is missing, so intensity indicators cannot be normalized.",
                "Select an employee band on the company profile.",
            )
        )
    return flags


def _flag(field_key: str, severity: str, reason: str, action: str) -> dict:
    return {
        "field_key": field_key,
        "severity": severity,
        "reason": reason,
        "suggested_action": action,
        "status": "open",
    }


def _gaps(metrics: dict[str, dict], evidence_coverage: float | None, completeness: float | None) -> list[str]:
    gaps = []
    renewable = _num(metrics, "renewable_electricity_pct")
    if renewable is not None and renewable < 40:
        gaps.append("low_renewable")
    if _num(metrics, "electricity_kwh") is not None and _num(metrics, "scope2_tco2e") is None:
        gaps.append("missing_scope2")
    total = _num(metrics, "waste_total_kg")
    recycled = _num(metrics, "waste_recycled_kg")
    if total is not None and recycled is not None and total > 0 and recycled <= total and recycled / total < 0.5:
        gaps.append("low_recycling")
    if total is not None and recycled is not None and recycled > total:
        gaps.append("invalid_recycling")
    safety = _num(metrics, "safety_training_pct")
    if safety is not None and safety < 90:
        gaps.append("low_safety_training")
    for key, gap in (
        ("has_workforce_policy", "missing_workforce_policy"),
        ("has_grievance_process", "missing_grievance"),
        ("has_sustainability_policy", "missing_sustainability_policy"),
        ("has_compliance_process", "missing_compliance"),
        ("has_esg_oversight", "missing_esg_oversight"),
        ("has_reduction_target", "missing_target"),
    ):
        item = metrics.get(key)
        if item and _present(item) and item.get("value_text") == "no":
            gaps.append(gap)
        if key == "has_reduction_target" and (not item or item.get("is_missing") or item.get("value_text") in {"", "unknown", "no"}):
            if "missing_target" not in gaps and (not item or item.get("value_text") != "yes"):
                if not item or item.get("is_missing") or item.get("value_text") in {"", "unknown"}:
                    gaps.append("missing_target")
    if evidence_coverage is not None and evidence_coverage < 70:
        gaps.append("low_evidence")
    if completeness is not None and completeness < 80:
        gaps.append("incomplete_data")
    return gaps
