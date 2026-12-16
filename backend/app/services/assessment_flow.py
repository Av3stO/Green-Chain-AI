import uuid

from sqlalchemy.orm import Session

from app.models import (
    Assessment,
    AssessmentFlag,
    Company,
    Document,
    EvidenceLink,
    ExtractedField,
    Recommendation,
    ReportingPeriod,
    SustainabilityMetric,
)
from app.services.platform import finish_agent, start_agent
from app.services.recommendations import build_recommendations
from app.services.scoring import score_assessment

EDITABLE = {"draft", "needs_information", "more_info_required", "processing"}


def metric_payload(row: SustainabilityMetric) -> dict:
    return {
        "metric_key": row.metric_key,
        "value": row.value,
        "value_text": row.value_text,
        "unit": row.unit,
        "normalized_value": row.normalized_value,
        "normalized_unit": row.normalized_unit,
        "is_missing": row.is_missing,
        "source_type": row.source_type,
        "confirmation_status": row.confirmation_status,
    }


def evidence_keys(db: Session, company_id: str, period_id: str) -> set[str]:
    rows = (
        db.query(SustainabilityMetric.metric_key)
        .join(EvidenceLink, EvidenceLink.metric_id == SustainabilityMetric.id)
        .filter(
            SustainabilityMetric.company_id == company_id,
            SustainabilityMetric.reporting_period_id == period_id,
            EvidenceLink.status == "linked",
        )
        .all()
    )
    return {key for (key,) in rows}


def calculate_assessment(db: Session, assessment: Assessment, company: Company, trace_id: str | None = None) -> dict:
    if assessment.status not in EDITABLE | {"ready_for_review"}:
        raise PermissionError("This assessment is frozen. Start a new reporting period to change it.")
    trace = trace_id or str(uuid.uuid4())
    period_id = assessment.reporting_period_id
    metrics = (
        db.query(SustainabilityMetric)
        .filter(SustainabilityMetric.reporting_period_id == period_id)
        .all()
    )
    payloads = [metric_payload(row) for row in metrics]
    if company.targets_defined and not any(item["metric_key"] == "has_reduction_target" and not item["is_missing"] for item in payloads):
        payloads.append(
            {
                "metric_key": "has_reduction_target",
                "value": None,
                "value_text": "yes",
                "unit": "",
                "normalized_value": None,
                "normalized_unit": "",
                "is_missing": False,
                "source_type": "self-reported",
            }
        )
    prior = _prior_metrics(db, company.id, period_id)
    confidences = [
        row.confidence
        for row in db.query(ExtractedField)
        .join(Document, Document.id == ExtractedField.document_id)
        .filter(Document.company_id == company.id)
        .all()
    ]
    verification = _verification_label(assessment.status)
    run = start_agent(
        db,
        name="assessment_assistant",
        task_type="score",
        trace_id=trace,
        company_id=company.id,
        assessment_id=assessment.id,
        tools={"scoring": "esg-prototype-v1"},
    )
    result = score_assessment(
        payloads,
        employee_band=company.employee_band,
        evidence_metric_keys=evidence_keys(db, company.id, period_id),
        verification_status=verification,
        targets_defined=company.targets_defined,
        project_description=company.project_description,
        expected_outcome=company.expected_outcome,
        profile_fields={
            "name": company.name,
            "sector": company.sector,
            "country": company.country,
            "city": company.city,
            "employee_band": company.employee_band,
            "description": company.description,
        },
        extraction_confidences=confidences,
        prior_metrics=prior,
    )
    finish_agent(run, "completed", f"Overall score {result['overall_score']}; completeness {result['data_completeness']}.")
    flag_run = start_agent(
        db,
        name="evidence_anomaly",
        task_type="flags",
        trace_id=trace,
        company_id=company.id,
        assessment_id=assessment.id,
        tools={"checks": "range,waste-arithmetic,scope2-screen,period-change"},
    )
    db.query(AssessmentFlag).filter(AssessmentFlag.assessment_id == assessment.id).delete()
    for flag in result["flags"]:
        db.add(AssessmentFlag(assessment_id=assessment.id, **flag))
    finish_agent(flag_run, "completed", f"{len(result['flags'])} potential inconsistencies. None are automatic rejections.")
    advisor = start_agent(
        db,
        name="sustainability_advisor",
        task_type="recommendations",
        trace_id=trace,
        company_id=company.id,
        assessment_id=assessment.id,
        tools={"source": "deterministic-templates"},
    )
    db.query(Recommendation).filter(Recommendation.assessment_id == assessment.id).delete()
    recommendations = build_recommendations(result["gaps"])
    for item in recommendations:
        db.add(
            Recommendation(
                assessment_id=assessment.id,
                title=item["title"],
                problem=item["problem"],
                suggested_action=item["suggested_action"],
                why_it_matters=item["why_it_matters"],
                priority=item["priority"],
                timeframe=item["timeframe"],
                metric_to_track=item["metric_to_track"],
                expert_recommended=item["expert_recommended"],
                status="open",
                source=item["source"],
            )
        )
    finish_agent(advisor, "completed", f"{len(recommendations)} recommendations tied to detected gaps.")
    assessment.formula_version = result["formula_version"]
    assessment.environmental_score = result["environmental_score"]
    assessment.social_score = result["social_score"]
    assessment.governance_score = result["governance_score"]
    assessment.overall_score = result["overall_score"]
    assessment.data_completeness = result["data_completeness"]
    assessment.evidence_coverage = result["evidence_coverage"]
    assessment.extraction_confidence = result["extraction_confidence"]
    assessment.finance_readiness = result["finance_readiness"]
    assessment.result_json = {
        "indicators": result["indicators"],
        "finance_dimensions": result["finance_dimensions"],
        "missing_required": result["missing_required"],
        "notes": result["notes"],
        "gaps": result["gaps"],
        "disclaimer": result["disclaimer"],
        "input_snapshot": result["input_snapshot"],
        "recommendations": recommendations,
    }
    if assessment.status in EDITABLE:
        assessment.status = "needs_information" if result["overall_score"] is None or (result["data_completeness"] or 0) < 50 else "draft"
    return result


def _verification_label(status: str) -> str:
    return {
        "draft": "draft",
        "processing": "processing",
        "needs_information": "needs_information",
        "ready_for_review": "ready_for_review",
        "more_info_required": "more_info_required",
        "rejected": "rejected",
        "approved": "approved",
        "approved_chain_pending": "approved_chain_pending",
        "anchored": "anchored",
    }.get(status, "none")


def _prior_metrics(db: Session, company_id: str, period_id: str) -> list[dict]:
    current = db.get(ReportingPeriod, period_id)
    if current is None:
        return []
    previous = (
        db.query(ReportingPeriod)
        .filter(ReportingPeriod.company_id == company_id, ReportingPeriod.id != period_id)
        .order_by(ReportingPeriod.created_at.desc())
        .first()
    )
    if previous is None:
        return []
    rows = db.query(SustainabilityMetric).filter(SustainabilityMetric.reporting_period_id == previous.id).all()
    return [metric_payload(row) for row in rows]
