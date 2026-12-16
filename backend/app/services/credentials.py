from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models import Assessment, Company, Credential, Document, ReportingPeriod, VerificationCase
from app.services.blockchain import ChainError, anchor_manifest, credential_id_for, read_anchor, revoke_anchor
from app.services.canonical import build_manifest, manifest_hash

PUBLIC_LIMITATION = (
    "The blockchain or local anchor shows whether this recorded manifest still matches the stored hash. "
    "It does not prove that the original company information was accurate."
)


def issue_for_assessment(db: Session, assessment: Assessment, company: Company, case: VerificationCase) -> Credential:
    if case.status not in {"approved", "approved_chain_pending", "anchored"} and assessment.status not in {
        "approved",
        "approved_chain_pending",
        "anchored",
    }:
        raise PermissionError("A credential can be issued only after an authorized reviewer approves the assessment.")
    existing = db.query(Credential).filter(Credential.assessment_id == assessment.id).one_or_none()
    if existing and existing.status == "anchored":
        return existing
    if existing and existing.status == "revoked":
        raise PermissionError("This credential was revoked. Issue a new assessment before anchoring another record.")
    period = db.get(ReportingPeriod, assessment.reporting_period_id)
    documents = db.query(Document).filter(Document.company_id == company.id).all()
    credential_id = existing.credential_id if existing else credential_id_for(assessment.id)
    manifest = build_manifest(
        credential_id=credential_id,
        company_name=company.name,
        sector=company.sector,
        country=company.country,
        city=company.city,
        reporting_period=period.label if period else "",
        formula_version=assessment.formula_version,
        overall_score=assessment.overall_score,
        environmental_score=assessment.environmental_score,
        social_score=assessment.social_score,
        governance_score=assessment.governance_score,
        data_completeness=assessment.data_completeness,
        evidence_coverage=assessment.evidence_coverage,
        document_sha256=[doc.sha256_hash for doc in documents],
        assessment_id=assessment.id,
    )
    if manifest_hash(manifest) != manifest_hash(manifest):
        raise RuntimeError("Manifest hashing is not stable.")
    try:
        anchor = anchor_manifest(db, credential_id, manifest)
    except ChainError:
        if existing is None:
            existing = Credential(
                company_id=company.id,
                assessment_id=assessment.id,
                credential_id=credential_id,
                manifest_json=manifest,
                manifest_hash=manifest_hash(manifest),
                adapter="pending",
                status="approved_chain_pending",
                network_label="Chain unavailable",
            )
            db.add(existing)
        else:
            existing.status = "approved_chain_pending"
            existing.manifest_json = manifest
            existing.manifest_hash = manifest_hash(manifest)
        assessment.status = "approved_chain_pending"
        case.status = "approved_chain_pending"
        db.flush()
        return existing
    if existing is None:
        existing = Credential(
            company_id=company.id,
            assessment_id=assessment.id,
            credential_id=credential_id,
            manifest_json=manifest,
            manifest_hash=anchor["manifest_hash"],
        )
        db.add(existing)
    existing.manifest_json = manifest
    existing.manifest_hash = anchor["manifest_hash"]
    existing.chain_id = anchor.get("chain_id")
    existing.contract_address = anchor.get("contract_address") or ""
    existing.tx_hash = anchor.get("tx_hash") or ""
    existing.network_label = anchor.get("network_label") or ""
    existing.adapter = anchor.get("adapter") or "simulated"
    existing.status = "anchored"
    existing.issued_at = datetime.now(UTC)
    assessment.status = "anchored"
    case.status = "anchored"
    db.flush()
    return existing


def public_credential(db: Session, credential: Credential, company: Company) -> dict:
    if not company.passport_enabled or company.visibility == "private":
        return {
            "available": False,
            "detail": "The company has disabled public passport sharing for this credential.",
        }
    anchor = read_anchor(db, credential.credential_id, credential.manifest_json)
    stored = credential.manifest_hash
    recomputed = manifest_hash(credential.manifest_json)
    intact = stored == recomputed and anchor.get("hash_matches") is True and credential.status != "revoked"
    payload = {
        "available": True,
        "credential_id": credential.credential_id,
        "status": credential.status,
        "company_name": company.name,
        "sector": company.sector,
        "city": company.city,
        "country": company.country,
        "reporting_period": credential.manifest_json.get("reporting_period"),
        "formula_version": credential.formula_version if hasattr(credential, "formula_version") else credential.manifest_json.get("formula_version"),
        "issued_at": credential.issued_at.isoformat() if credential.issued_at else None,
        "revoked_at": credential.revoked_at.isoformat() if credential.revoked_at else None,
        "network_label": credential.network_label,
        "adapter": credential.adapter,
        "tx_hash": credential.tx_hash,
        "contract_address": credential.contract_address,
        "chain_id": credential.chain_id,
        "is_public_chain": False,
        "manifest_hash": credential.manifest_hash,
        "recomputed_hash": recomputed,
        "integrity": "match" if intact else "mismatch",
        "anchor": anchor,
        "limitation": PUBLIC_LIMITATION,
        "is_demo": company.is_demo,
    }
    if company.share_category_scores:
        payload.update(
            {
                "overall_score": credential.manifest_json.get("overall_score"),
                "environmental_score": credential.manifest_json.get("environmental_score"),
                "social_score": credential.manifest_json.get("social_score"),
                "governance_score": credential.manifest_json.get("governance_score"),
                "data_completeness": credential.manifest_json.get("data_completeness"),
                "evidence_coverage": credential.manifest_json.get("evidence_coverage"),
            }
        )
    return payload


def revoke_credential(db: Session, credential: Credential, reason: str) -> Credential:
    revoke_anchor(db, credential.credential_id, reason)
    credential.status = "revoked"
    credential.revoked_at = datetime.now(UTC)
    credential.revocation_reason = reason
    assessment = db.get(Assessment, credential.assessment_id)
    if assessment:
        assessment.status = "rejected"
    db.flush()
    return credential
