import hashlib
import json


def canonical_bytes(payload: dict) -> bytes:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def manifest_hash(payload: dict) -> str:
    return sha256_hex(canonical_bytes(payload))


def build_manifest(
    *,
    credential_id: str,
    company_name: str,
    sector: str,
    country: str,
    city: str,
    reporting_period: str,
    formula_version: str,
    overall_score: float | None,
    environmental_score: float | None,
    social_score: float | None,
    governance_score: float | None,
    data_completeness: float | None,
    evidence_coverage: float | None,
    document_sha256: list[str],
    assessment_id: str,
) -> dict:
    """Shareable credential manifest. Personal data and document contents stay off this object."""
    return {
        "assessment_id": assessment_id,
        "city": city,
        "company_name": company_name,
        "country": country,
        "credential_id": credential_id,
        "data_completeness": data_completeness,
        "document_sha256": sorted(document_sha256),
        "environmental_score": environmental_score,
        "evidence_coverage": evidence_coverage,
        "formula_version": formula_version,
        "governance_score": governance_score,
        "overall_score": overall_score,
        "reporting_period": reporting_period,
        "sector": sector,
        "social_score": social_score,
    }
