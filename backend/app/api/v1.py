import hashlib
import re
import secrets
import time
import uuid
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_company, require_roles
from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.methodology import FORMULA_VERSION, INDICATORS, MATCH_WEIGHTS, METRIC_DEFINITIONS
from app.models import (
    AgentRun,
    Assessment,
    AssessmentFlag,
    AuditLog,
    BlogPost,
    ChainAnchor,
    Company,
    CompanyMember,
    ContactSubmission,
    Credential,
    Document,
    EcoRedemption,
    EcoRewardActivity,
    EcoRule,
    EcoTransaction,
    EcoUtility,
    EvidenceLink,
    ExtractedField,
    FinanceOpportunity,
    InterestRequest,
    InvestorProfile,
    MatchRecord,
    Notification,
    PartnerProfile,
    PartnershipRequest,
    Recommendation,
    ReportingPeriod,
    ReviewEvent,
    ShortlistItem,
    SustainabilityMetric,
    User,
    VerificationCase,
)
from app.services.assessment_flow import EDITABLE, calculate_assessment
from app.services.canonical import manifest_hash
from app.services.credentials import issue_for_assessment, public_credential, revoke_credential
from app.services.eco_tokens import (
    activity_out,
    admin_eco_overview,
    admin_review_reward_activity,
    ai_eco_recommendations,
    award_eco_tokens,
    eco_analytics,
    eco_summary,
    ensure_eco_defaults,
    redeem_eco_utility,
    redemption_out,
    rule_out,
    submit_reward_claim,
    sync_wallet,
    tx_out,
    utility_out,
    wallet_out,
)
from app.services.extraction import ExtractionError, extract_document
from app.services.matching import match_company, rank_opportunities_for_company
from app.services.partners import PARTNER_CATEGORIES, match_partners_for_company, partner_out
from app.services.platform import audit, finish_agent, notify, start_agent
from app.services.units import UnitError, normalize

router = APIRouter(prefix="/api/v1")
_ATTEMPTS: dict[str, list[float]] = {}
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".csv"}
FROZEN = {"ready_for_review", "approved", "approved_chain_pending", "anchored", "rejected"}


def _limit(key: str, limit: int = 8) -> None:
    if settings.app_env.lower() in {"test", "testing"}:
        return
    now = time.time()
    bucket = [stamp for stamp in _ATTEMPTS.get(key, []) if now - stamp < 60]
    if len(bucket) >= limit:
        raise HTTPException(status_code=429, detail="Too many attempts. Wait a minute and try again.")
    bucket.append(now)
    _ATTEMPTS[key] = bucket


def _email(value: str) -> str:
    value = value.strip().lower()
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", value):
        raise ValueError("Enter a valid email address.")
    return value


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str
    password: str = Field(min_length=8, max_length=200)
    role: str = "sme"
    company_name: str = ""
    industry: str = ""
    location: str = ""
    company_size: str = ""
    contact_info: str = ""
    organization: str = ""
    expertise: str = ""
    qualifications: str = ""
    investor_category: str = "impact_fund"
    areas_of_interest: str = ""
    partner_category: str = "Sustainability Consultants"
    services: str = ""
    description: str = ""

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return _email(value)

    @field_validator("role")
    @classmethod
    def clean_role(cls, value: str) -> str:
        if value not in {"sme", "investor", "partner", "reviewer"}:
            raise ValueError("Choose a company, auditor, investor, or sustainability partner account.")
        return value


class LoginIn(BaseModel):
    email: str
    password: str
    expected_role: str | None = None
    remember_me: bool = False

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return _email(value)


class ForgotPasswordIn(BaseModel):
    email: str

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return _email(value)


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=8, max_length=200)
    new_password: str = Field(min_length=8, max_length=200)


class PasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=200)


class CompanyIn(BaseModel):
    name: str = Field(min_length=2, max_length=300)
    sector: str = ""
    country: str = ""
    state: str = ""
    city: str = ""
    employee_band: str = ""
    website: str = ""
    description: str = ""
    year_established: int | None = None
    contact_name: str = ""
    contact_email: str = ""
    contact_phone: str = ""
    visibility: str = "investors"
    passport_enabled: bool = True
    share_category_scores: bool = True
    consent_investor_contact: bool = False
    targets_defined: bool = False
    target_description: str = ""
    project_title: str = ""
    project_description: str = ""
    expected_outcome: str = ""
    funding_need_min: float | None = None
    funding_need_max: float | None = None
    funding_currency: str = "INR"
    impact_themes: list[str] = []

    @field_validator("visibility")
    @classmethod
    def clean_visibility(cls, value: str) -> str:
        if value not in {"private", "passport", "investors"}:
            raise ValueError("Visibility must be private, passport, or investors.")
        return value

    @field_validator("employee_band")
    @classmethod
    def clean_band(cls, value: str) -> str:
        allowed = {"", "1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"}
        if value not in allowed:
            raise ValueError("Choose a listed employee band.")
        return value


class PeriodIn(BaseModel):
    label: str = Field(min_length=2, max_length=120)
    start_date: date | None = None
    end_date: date | None = None
    baseline_year: int | None = None


class MetricIn(BaseModel):
    metric_key: str
    value: float | None = None
    value_text: str = ""
    unit: str = ""
    is_missing: bool = False
    source_type: str = "self-reported"


class MetricsIn(BaseModel):
    reporting_period_id: str
    metrics: list[MetricIn]


class AssessmentIn(BaseModel):
    reporting_period_id: str


class ConfirmFieldIn(BaseModel):
    field_id: str
    value: float | None = None
    value_text: str | None = None
    unit: str | None = None
    reject: bool = False


class ConfirmIn(BaseModel):
    reporting_period_id: str
    fields: list[ConfirmFieldIn]


class DecisionIn(BaseModel):
    decision: str
    comment: str = Field(min_length=3, max_length=2000)

    @field_validator("decision")
    @classmethod
    def clean_decision(cls, value: str) -> str:
        if value not in {"approve", "reject", "more_info"}:
            raise ValueError("Decision must be approve, reject, or more_info.")
        return value


class InvestorIn(BaseModel):
    organization_name: str = ""
    investor_type: str = ""
    sectors: list[str] = []
    geographies: list[str] = []
    min_ticket: float | None = None
    max_ticket: float | None = None
    currency: str = "INR"
    impact_themes: list[str] = []
    min_esg_score: float | None = None
    min_verification: str = "any"

    @field_validator("min_verification")
    @classmethod
    def clean_verification(cls, value: str) -> str:
        if value not in {"any", "submitted", "approved", "anchored"}:
            raise ValueError("Choose a supported verification preference.")
        return value


class InterestIn(BaseModel):
    company_id: str
    message: str = Field(default="", max_length=2000)


class ShortlistIn(BaseModel):
    company_id: str


class AskIn(BaseModel):
    question: str = Field(min_length=3, max_length=500)


class OpportunityIn(BaseModel):
    provider: str
    opportunity_type: str
    title: str
    summary: str = ""
    sectors: list[str] = []
    geographies: list[str] = []
    min_amount: float | None = None
    max_amount: float | None = None
    currency: str = "INR"
    requirements: list[str] = []
    min_verification: str = "any"
    source_note: str = "Demo opportunity"


class UserStatusIn(BaseModel):
    status: str

    @field_validator("status")
    @classmethod
    def clean_status(cls, value: str) -> str:
        if value not in {"active", "suspended"}:
            raise ValueError("Status must be active or suspended.")
        return value


class RevokeIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


def _user_out(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "status": user.status,
        "preferred_language": user.preferred_language or "en",
        "email_verified": bool(getattr(user, "email_verified", True)),
        "profile_meta": getattr(user, "profile_meta", None) or {},
        "created_at": user.created_at.isoformat(),
    }


def _set_session(response: Response, user: User, remember_me: bool = False) -> str:
    token = create_access_token(user.id, user.role, user.email)
    max_age = 30 * 24 * 3600 if remember_me else settings.access_token_minutes * 60
    response.set_cookie(
        "gc_session",
        token,
        httponly=True,
        samesite="lax",
        secure=not settings.is_development,
        max_age=max_age,
        path="/",
    )
    return token


def _company_out(company: Company, private: bool) -> dict:
    data = {
        "id": company.id,
        "name": company.name,
        "sector": company.sector,
        "country": company.country,
        "state": company.state,
        "city": company.city,
        "employee_band": company.employee_band,
        "website": company.website,
        "description": company.description,
        "year_established": company.year_established,
        "visibility": company.visibility,
        "passport_enabled": company.passport_enabled,
        "share_category_scores": company.share_category_scores,
        "consent_investor_contact": company.consent_investor_contact,
        "is_demo": company.is_demo,
        "targets_defined": company.targets_defined,
        "target_description": company.target_description,
        "project_title": company.project_title,
        "project_description": company.project_description,
        "expected_outcome": company.expected_outcome,
        "funding_need_min": company.funding_need_min,
        "funding_need_max": company.funding_need_max,
        "funding_currency": company.funding_currency,
        "impact_themes": company.impact_themes or [],
    }
    if private:
        data.update(
            {
                "contact_name": company.contact_name,
                "contact_email": company.contact_email,
                "contact_phone": company.contact_phone,
            }
        )
    return data


def _metric_out(row: SustainabilityMetric) -> dict:
    definition = METRIC_DEFINITIONS.get(row.metric_key, {})
    return {
        "id": row.id,
        "metric_key": row.metric_key,
        "label": definition.get("label", row.metric_key),
        "help": definition.get("help", ""),
        "value": row.value,
        "value_text": row.value_text,
        "unit": row.unit,
        "normalized_value": row.normalized_value,
        "normalized_unit": row.normalized_unit,
        "source_type": row.source_type,
        "confirmation_status": row.confirmation_status,
        "is_missing": row.is_missing,
        "reporting_period_id": row.reporting_period_id,
    }


def _assessment_out(db: Session, row: Assessment) -> dict:
    flags = db.query(AssessmentFlag).filter(AssessmentFlag.assessment_id == row.id).all()
    recommendations = db.query(Recommendation).filter(Recommendation.assessment_id == row.id).all()
    case = db.query(VerificationCase).filter(VerificationCase.assessment_id == row.id).one_or_none()
    credential = db.query(Credential).filter(Credential.assessment_id == row.id).one_or_none()
    return {
        "id": row.id,
        "company_id": row.company_id,
        "reporting_period_id": row.reporting_period_id,
        "formula_version": row.formula_version,
        "environmental_score": row.environmental_score,
        "social_score": row.social_score,
        "governance_score": row.governance_score,
        "overall_score": row.overall_score,
        "data_completeness": row.data_completeness,
        "evidence_coverage": row.evidence_coverage,
        "extraction_confidence": row.extraction_confidence,
        "finance_readiness": row.finance_readiness,
        "status": row.status,
        "result": row.result_json or {},
        "flags": [
            {
                "id": flag.id,
                "field_key": flag.field_key,
                "severity": flag.severity,
                "reason": flag.reason,
                "suggested_action": flag.suggested_action,
                "status": flag.status,
            }
            for flag in flags
        ],
        "recommendations": [_recommendation_out(item) for item in recommendations],
        "verification_status": case.status if case else None,
        "credential_status": credential.status if credential else None,
        "credential_id": credential.credential_id if credential else None,
        "created_at": row.created_at.isoformat(),
        "disclaimer": (row.result_json or {}).get(
            "disclaimer",
            "This is a prototype assessment, not an official rating or certification.",
        ),
    }


def _recommendation_out(item: Recommendation) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "problem": item.problem,
        "suggested_action": item.suggested_action,
        "why_it_matters": item.why_it_matters,
        "priority": item.priority,
        "timeframe": item.timeframe,
        "metric_to_track": item.metric_to_track,
        "expert_recommended": item.expert_recommended,
        "status": item.status,
        "source": item.source,
    }


def _latest_assessment(db: Session, company_id: str) -> Assessment | None:
    return (
        db.query(Assessment)
        .filter(Assessment.company_id == company_id)
        .order_by(Assessment.created_at.desc())
        .first()
    )


def _ensure_period(db: Session, company: Company, period_id: str) -> ReportingPeriod:
    period = db.get(ReportingPeriod, period_id)
    if period is None or period.company_id != company.id:
        raise HTTPException(status_code=404, detail="Reporting period not found.")
    return period


def _editable_assessment(assessment: Assessment) -> None:
    if assessment.status not in EDITABLE:
        raise HTTPException(
            status_code=409,
            detail="This assessment can no longer be edited. Start a new one after the review finishes, or wait if more information was requested.",
        )


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "greenchain-api",
        "llm_configured": settings.llm_configured,
        "blockchain_mode": settings.blockchain_mode,
        "formula_version": FORMULA_VERSION,
    }


@router.get("/methodology")
def methodology() -> dict:
    return {
        "formula_version": FORMULA_VERSION,
        "positioning": "Prototype assessment. Not an official ESG rating, certification, or credit decision.",
        "weights": {
            "environmental": 50,
            "social": 25,
            "governance": 25,
        },
        "indicators": INDICATORS,
        "match_weights": MATCH_WEIGHTS,
        "metrics": METRIC_DEFINITIONS,
        "missing_data": "Missing indicators are omitted from the performance score and counted in completeness. They are not treated as zero or as perfect.",
        "blockchain": "Anchoring records a hash of the approved manifest. It does not prove the underlying claim is true.",
    }


@router.post("/auth/register")
def register(body: RegisterIn, response: Response, request: Request, db: Session = Depends(get_db)) -> dict:
    _limit(f"register:{request.client.host if request.client else 'local'}")
    if db.query(User).filter(User.email == body.email).one_or_none():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    status_val = "pending_approval" if body.role == "reviewer" else "active"
    meta = {
        k: v
        for k, v in {
            "organization": body.organization.strip(),
            "expertise": body.expertise.strip(),
            "qualifications": body.qualifications.strip(),
            "contact_info": body.contact_info.strip(),
            "location": body.location.strip(),
        }.items()
        if v
    }
    user = User(
        name=body.name.strip(),
        email=body.email,
        password_hash=hash_password(body.password),
        role=body.role,
        status=status_val,
        email_verified=True,
        profile_meta=meta,
    )
    db.add(user)
    db.flush()

    if body.role == "sme" and body.company_name.strip():
        comp = Company(
            owner_user_id=user.id,
            name=body.company_name.strip(),
            sector=body.industry.strip(),
            city=body.location.strip(),
            employee_band=body.company_size if body.company_size in {"", "1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"} else "",
            contact_name=body.name.strip(),
            contact_email=body.email,
            contact_phone=body.contact_info.strip(),
        )
        db.add(comp)
        db.flush()
        db.add(CompanyMember(company_id=comp.id, user_id=user.id, permission="owner"))
    elif body.role == "investor" and body.organization.strip():
        themes = [t.strip() for t in body.areas_of_interest.split(",") if t.strip()]
        db.add(
            InvestorProfile(
                user_id=user.id,
                organization_name=body.organization.strip(),
                investor_type=body.investor_category or "impact_fund",
                impact_themes=themes,
                contact_email=body.email,
            )
        )
    elif body.role == "partner" and body.organization.strip():
        svcs = [s.strip() for s in body.services.split(",") if s.strip()]
        db.add(
            PartnerProfile(
                user_id=user.id,
                name=body.organization.strip(),
                description=body.description.strip(),
                category=body.partner_category or "Sustainability Consultants",
                services=svcs,
                location=body.location.strip(),
                contact_email=body.email,
                verification_status="pending",
                is_available=True,
            )
        )

    audit(db, user.id, "auth.register", "user", user.id, {"role": user.role, "status": status_val})
    db.commit()
    out = _user_out(user)
    if status_val == "active":
        out["access_token"] = _set_session(response, user)
    out["approval_required"] = status_val == "pending_approval"
    return out


@router.post("/auth/login")
def login(body: LoginIn, response: Response, request: Request, db: Session = Depends(get_db)) -> dict:
    _limit(f"login:{request.client.host if request.client else 'local'}:{body.email}")
    user = db.query(User).filter(User.email == body.email).one_or_none()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    if user.status == "pending_approval":
        raise HTTPException(status_code=403, detail="Your auditor account is pending platform administrator approval.")
    if user.status != "active":
        raise HTTPException(status_code=403, detail="This account is suspended.")
    if body.expected_role and user.role != body.expected_role:
        raise HTTPException(
            status_code=403,
            detail=f"This account is registered for the '{user.role}' workspace, not '{body.expected_role}'.",
        )
    audit(db, user.id, "auth.login", "user", user.id, {"remember_me": body.remember_me})
    db.commit()
    token = _set_session(response, user, remember_me=body.remember_me)
    out = _user_out(user)
    out["access_token"] = token
    return out


@router.post("/auth/forgot-password")
def forgot_password(body: ForgotPasswordIn, request: Request, db: Session = Depends(get_db)) -> dict:
    _limit(f"forgot:{request.client.host if request.client else 'local'}")
    user = db.query(User).filter(User.email == body.email).one_or_none()
    dev_token = None
    if user is not None:
        raw_token = secrets.token_urlsafe(24)
        user.reset_token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        user.reset_expires_at = datetime.now(UTC) + timedelta(hours=1)
        audit(db, user.id, "auth.forgot_password", "user", user.id, {})
        db.commit()
        if settings.app_env.lower() in {"development", "dev", "test", "testing"}:
            dev_token = raw_token
    res: dict = {"ok": True, "message": "If an account exists for that email, a password reset link/token has been issued."}
    if dev_token:
        res["dev_reset_token"] = dev_token
    return res


@router.post("/auth/reset-password")
def reset_password(body: ResetPasswordIn, db: Session = Depends(get_db)) -> dict:
    token_hash = hashlib.sha256(body.token.encode()).hexdigest()
    user = db.query(User).filter(User.reset_token_hash == token_hash).one_or_none()
    if user is None or not user.reset_expires_at:
        raise HTTPException(status_code=400, detail="Invalid or expired password reset token.")
    exp = user.reset_expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=UTC)
    if exp < datetime.now(UTC):
        raise HTTPException(status_code=400, detail="Password reset token has expired.")
    user.password_hash = hash_password(body.new_password)
    user.reset_token_hash = ""
    user.reset_expires_at = None
    audit(db, user.id, "auth.password_reset", "user", user.id, {})
    db.commit()
    return {"ok": True, "message": "Password reset successfully. You can now sign in."}


@router.post("/auth/logout")
def logout(response: Response, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    audit(db, user.id, "auth.logout", "user", user.id, {})
    db.commit()
    response.delete_cookie("gc_session", path="/")
    return {"ok": True}


@router.get("/auth/me")
def me(user: User = Depends(get_current_user)) -> dict:
    return _user_out(user)


@router.post("/auth/change-password")
def change_password(body: PasswordIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="The current password is incorrect.")
    user.password_hash = hash_password(body.new_password)
    audit(db, user.id, "auth.password_change", "user", user.id, {})
    db.commit()
    return {"ok": True}


class PreferencesIn(BaseModel):
    preferred_language: str

    @field_validator("preferred_language")
    @classmethod
    def clean_lang(cls, value: str) -> str:
        if value not in {"en", "hi", "mr", "ta"}:
            raise ValueError("Unsupported language. Choose en, hi, mr, or ta.")
        return value


@router.patch("/auth/preferences")
def update_preferences(body: PreferencesIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    user.preferred_language = body.preferred_language
    audit(db, user.id, "auth.preferences", "user", user.id, {"preferred_language": body.preferred_language})
    db.commit()
    return _user_out(user)


@router.post("/companies")
def create_company(body: CompanyIn, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    existing = db.query(Company).filter(Company.owner_user_id == user.id).one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="This account already has a company profile.")
    company = Company(owner_user_id=user.id, **body.model_dump())
    db.add(company)
    db.flush()
    db.add(CompanyMember(company_id=company.id, user_id=user.id, permission="owner"))
    audit(db, user.id, "company.create", "company", company.id, {"name": company.name})
    db.commit()
    return _company_out(company, True)


@router.get("/companies/me")
def get_company(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    return _company_out(owned_company(user, db), True)


@router.patch("/companies/me")
def update_company(body: CompanyIn, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    for key, value in body.model_dump().items():
        setattr(company, key, value)
    company.updated_at = datetime.now(UTC)
    audit(db, user.id, "company.update", "company", company.id, {})
    db.commit()
    return _company_out(company, True)


@router.get("/companies/me/periods")
def list_periods(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> list[dict]:
    company = owned_company(user, db)
    rows = db.query(ReportingPeriod).filter(ReportingPeriod.company_id == company.id).all()
    return [
        {
            "id": row.id,
            "label": row.label,
            "start_date": row.start_date.isoformat() if row.start_date else None,
            "end_date": row.end_date.isoformat() if row.end_date else None,
            "baseline_year": row.baseline_year,
            "status": row.status,
        }
        for row in rows
    ]


@router.post("/companies/me/periods")
def create_period(body: PeriodIn, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    row = ReportingPeriod(company_id=company.id, **body.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "label": row.label}


@router.get("/companies/me/metrics")
def list_metrics(
    reporting_period_id: str | None = None,
    user: User = Depends(require_roles("sme")),
    db: Session = Depends(get_db),
) -> dict:
    company = owned_company(user, db)
    query = db.query(SustainabilityMetric).filter(SustainabilityMetric.company_id == company.id)
    if reporting_period_id:
        _ensure_period(db, company, reporting_period_id)
        query = query.filter(SustainabilityMetric.reporting_period_id == reporting_period_id)
    return {"metrics": [_metric_out(row) for row in query.all()], "definitions": METRIC_DEFINITIONS}


@router.post("/companies/me/metrics")
def save_metrics(body: MetricsIn, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    period = _ensure_period(db, company, body.reporting_period_id)
    assessment = (
        db.query(Assessment)
        .filter(Assessment.reporting_period_id == period.id)
        .order_by(Assessment.created_at.desc())
        .first()
    )
    if assessment and assessment.status in FROZEN:
        raise HTTPException(status_code=409, detail="Metrics are locked while this assessment is in review or completed.")
    saved = []
    for item in body.metrics:
        try:
            normalized = normalize(item.metric_key, item.value, item.unit, item.value_text, item.is_missing)
        except UnitError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        row = (
            db.query(SustainabilityMetric)
            .filter(
                SustainabilityMetric.reporting_period_id == period.id,
                SustainabilityMetric.metric_key == item.metric_key,
            )
            .one_or_none()
        )
        if row is None:
            row = SustainabilityMetric(company_id=company.id, reporting_period_id=period.id, metric_key=item.metric_key)
            db.add(row)
        for key, value in normalized.items():
            setattr(row, key, value)
        row.source_type = item.source_type if item.source_type in {"self-reported", "document-extracted", "reviewer-confirmed"} else "self-reported"
        row.confirmation_status = "confirmed"
        row.entered_by = user.id
        saved.append(row)
    audit(db, user.id, "metrics.save", "reporting_period", period.id, {"count": len(saved)})
    db.commit()
    return {"metrics": [_metric_out(row) for row in saved]}


@router.patch("/metrics/{metric_id}")
def patch_metric(metric_id: str, body: MetricIn, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    row = db.get(SustainabilityMetric, metric_id)
    if row is None or row.company_id != company.id:
        raise HTTPException(status_code=404, detail="Metric not found.")
    try:
        normalized = normalize(body.metric_key, body.value, body.unit, body.value_text, body.is_missing)
    except UnitError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if body.metric_key != row.metric_key:
        raise HTTPException(status_code=422, detail="The metric key cannot be changed.")
    for key, value in normalized.items():
        setattr(row, key, value)
    row.source_type = "self-reported"
    row.confirmation_status = "confirmed"
    db.commit()
    return _metric_out(row)


@router.post("/documents")
async def upload_document(
    file: UploadFile = File(...),
    reporting_period_id: str | None = Form(default=None),
    user: User = Depends(require_roles("sme")),
    db: Session = Depends(get_db),
) -> dict:
    company = owned_company(user, db)
    filename = Path(file.filename or "upload").name
    extension = Path(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=415, detail="Upload a PDF, PNG, JPG, or CSV file.")
    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="The file is larger than the 10 MB limit.")
    if not content:
        raise HTTPException(status_code=400, detail="The file is empty.")
    digest = hashlib.sha256(content).hexdigest()
    duplicate = (
        db.query(Document)
        .filter(Document.company_id == company.id, Document.sha256_hash == digest)
        .one_or_none()
    )
    if duplicate:
        raise HTTPException(status_code=409, detail={"message": "This file was already uploaded.", "document_id": duplicate.id})
    if reporting_period_id:
        _ensure_period(db, company, reporting_period_id)
    document = Document(
        company_id=company.id,
        reporting_period_id=reporting_period_id,
        filename=filename,
        mime_type=file.content_type or "application/octet-stream",
        storage_key="",
        sha256_hash=digest,
        size_bytes=len(content),
        uploaded_by=user.id,
    )
    db.add(document)
    db.flush()
    folder = Path(settings.storage_dir) / company.id
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{document.id}{extension}"
    path.write_bytes(content)
    document.storage_key = str(path)
    audit(db, user.id, "document.upload", "document", document.id, {"filename": filename, "sha256": digest})
    award_eco_tokens(
        db,
        company.id,
        "evidence_uploaded",
        f"doc:{document.id}",
        f"Uploaded supporting evidence: {filename}",
        verified=True,
        actor_user_id=user.id,
    )
    db.commit()
    return _document_out(document)


def _document_out(row: Document) -> dict:
    return {
        "id": row.id,
        "filename": row.filename,
        "mime_type": row.mime_type,
        "sha256_hash": row.sha256_hash,
        "size_bytes": row.size_bytes,
        "status": row.status,
        "document_type": row.document_type,
        "reporting_period_id": row.reporting_period_id,
        "created_at": row.created_at.isoformat(),
    }


@router.get("/documents")
def list_documents(user: User = Depends(require_roles("sme", "reviewer", "admin")), db: Session = Depends(get_db)) -> dict:
    if user.role == "sme":
        company = owned_company(user, db)
        rows = db.query(Document).filter(Document.company_id == company.id).order_by(Document.created_at.desc()).all()
    elif user.role == "admin":
        rows = db.query(Document).order_by(Document.created_at.desc()).limit(100).all()
    else:
        raise HTTPException(status_code=403, detail="Open a review case to see that company's documents.")
    return {"documents": [_document_out(row) for row in rows]}


def _load_authorized_document(db: Session, user: User, document_id: str) -> Document:
    document = db.get(Document, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    if user.role == "admin":
        return document
    if user.role == "sme":
        company = owned_company(user, db)
        if document.company_id != company.id:
            raise HTTPException(status_code=403, detail="You cannot access another company's document.")
        return document
    case_company_ids = {
        assessment.company_id
        for assessment in db.query(Assessment)
        .join(VerificationCase, VerificationCase.assessment_id == Assessment.id)
        .all()
    }
    if document.company_id not in case_company_ids:
        raise HTTPException(status_code=403, detail="Reviewers can open documents only through a verification case.")
    return document


@router.get("/documents/{document_id}")
def get_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    document = _load_authorized_document(db, user, document_id)
    fields = db.query(ExtractedField).filter(ExtractedField.document_id == document.id).all()
    return {
        **_document_out(document),
        "fields": [
            {
                "id": field.id,
                "field": field.field_key,
                "value": field.value_json.get("value"),
                "unit": field.unit,
                "period": field.period,
                "source_page": field.source_page,
                "confidence": field.confidence,
                "confirmation_status": field.confirmation_status,
                "extraction_mode": field.extraction_mode,
            }
            for field in fields
        ],
    }


@router.get("/documents/{document_id}/download")
def download_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from fastapi.responses import FileResponse

    document = _load_authorized_document(db, user, document_id)
    path = Path(document.storage_key)
    if not path.exists():
        raise HTTPException(status_code=404, detail="The stored file is missing.")
    return FileResponse(path, media_type=document.mime_type, filename=document.filename)


@router.get("/documents/{document_id}/preview")
def preview_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    document = _load_authorized_document(db, user, document_id)
    path = Path(document.storage_key)
    if not path.exists():
        raise HTTPException(status_code=404, detail="The stored file is missing.")
    content = path.read_bytes()
    try:
        if path.suffix.lower() == ".pdf":
            from pypdf import PdfReader
            import io

            reader = PdfReader(io.BytesIO(content))
            text = "\n".join((page.extract_text() or "") for page in reader.pages)
        elif path.suffix.lower() in {".csv", ".txt"}:
            text = content.decode("utf-8", errors="replace")
        else:
            text = ""
    except Exception:
        text = ""
    return {"filename": document.filename, "mime_type": document.mime_type, "text": text[:8000], "sha256_hash": document.sha256_hash}


@router.post("/documents/{document_id}/extract")
def extract(document_id: str, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    document = db.get(Document, document_id)
    if document is None or document.company_id != company.id:
        raise HTTPException(status_code=404, detail="Document not found.")
    path = Path(document.storage_key)
    trace_id = str(uuid.uuid4())
    run = start_agent(
        db,
        name="document_extraction",
        task_type="extract",
        trace_id=trace_id,
        company_id=company.id,
        tools={"mode": "live_llm" if settings.llm_configured else "deterministic_demo"},
    )
    try:
        parsed = extract_document(document.filename, document.mime_type, path.read_bytes())
    except ExtractionError as exc:
        finish_agent(run, "failed", exc.message)
        document.status = "extraction_failed"
        db.commit()
        raise HTTPException(status_code=422, detail=exc.message) from exc
    db.query(ExtractedField).filter(ExtractedField.document_id == document.id).delete()
    rows = []
    for field in parsed["fields"]:
        if field["field"] not in METRIC_DEFINITIONS:
            continue
        row = ExtractedField(
            document_id=document.id,
            field_key=field["field"],
            value_json={"value": field["value"]},
            unit=field.get("unit") or "",
            period=field.get("period") or "",
            source_page=field.get("source_page"),
            confidence=field.get("confidence") or 0,
            confirmation_status="needs_confirmation",
            extraction_mode=parsed["extraction_mode"],
        )
        db.add(row)
        rows.append(row)
    document.document_type = parsed["document_type"]
    document.status = "extracted" if rows else "no_fields"
    finish_agent(run, "completed", f"{parsed['extraction_mode']}: {len(rows)} fields. User confirmation is still required.")
    audit(db, user.id, "document.extract", "document", document.id, {"mode": parsed["extraction_mode"], "fields": len(rows)})
    db.commit()
    return {
        "document_id": document.id,
        "document_type": parsed["document_type"],
        "extraction_mode": parsed["extraction_mode"],
        "model_label": parsed["model_label"],
        "warnings": parsed["warnings"],
        "fields": [
            {
                "id": row.id,
                "field": row.field_key,
                "value": row.value_json.get("value"),
                "unit": row.unit,
                "period": row.period,
                "source_page": row.source_page,
                "confidence": row.confidence,
                "needs_confirmation": True,
            }
            for row in rows
        ],
    }


@router.post("/documents/{document_id}/confirm")
def confirm_extraction(
    document_id: str,
    body: ConfirmIn,
    user: User = Depends(require_roles("sme")),
    db: Session = Depends(get_db),
) -> dict:
    company = owned_company(user, db)
    document = db.get(Document, document_id)
    if document is None or document.company_id != company.id:
        raise HTTPException(status_code=404, detail="Document not found.")
    period = _ensure_period(db, company, body.reporting_period_id)
    results = []
    for item in body.fields:
        field = db.get(ExtractedField, item.field_id)
        if field is None or field.document_id != document.id:
            raise HTTPException(status_code=404, detail="Extracted field not found.")
        if item.reject:
            field.confirmation_status = "rejected"
            results.append({"field_id": field.id, "applied": False, "reason": "Rejected by the user."})
            continue
        value = item.value if item.value is not None else field.value_json.get("value")
        unit = item.unit or field.unit
        try:
            normalized = normalize(field.field_key, value, unit, item.value_text or "", False)
        except UnitError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        existing = (
            db.query(SustainabilityMetric)
            .filter(
                SustainabilityMetric.reporting_period_id == period.id,
                SustainabilityMetric.metric_key == field.field_key,
            )
            .one_or_none()
        )
        if (
            existing
            and existing.source_type == "self-reported"
            and existing.confirmation_status == "confirmed"
            and not existing.is_missing
        ):
            field.confirmation_status = "kept_user_value"
            results.append({"field_id": field.id, "applied": False, "reason": "Your entered value was kept."})
            continue
        if existing is None:
            existing = SustainabilityMetric(
                company_id=company.id,
                reporting_period_id=period.id,
                metric_key=field.field_key,
            )
            db.add(existing)
            db.flush()
        for key, normalized_value in normalized.items():
            setattr(existing, key, normalized_value)
        existing.source_type = "document-extracted"
        existing.confirmation_status = "confirmed"
        existing.entered_by = user.id
        field.confirmation_status = "confirmed"
        field.value_json = {"value": value}
        link = (
            db.query(EvidenceLink)
            .filter(EvidenceLink.metric_id == existing.id, EvidenceLink.document_id == document.id)
            .one_or_none()
        )
        if link is None:
            db.add(
                EvidenceLink(
                    company_id=company.id,
                    metric_id=existing.id,
                    document_id=document.id,
                    linked_by=user.id,
                )
            )
        results.append({"field_id": field.id, "applied": True, "metric_key": field.field_key})
    audit(db, user.id, "document.confirm", "document", document.id, {"applied": sum(1 for row in results if row["applied"])})
    db.commit()
    return {"results": results}


@router.get("/companies/me/assessments")
def list_assessments(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    rows = db.query(Assessment).filter(Assessment.company_id == company.id).order_by(Assessment.created_at.desc()).all()
    return {"assessments": [_assessment_out(db, row) for row in rows]}


@router.post("/assessments")
def create_assessment(body: AssessmentIn, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    period = _ensure_period(db, company, body.reporting_period_id)
    current = (
        db.query(Assessment)
        .filter(Assessment.reporting_period_id == period.id, Assessment.status.in_(tuple(EDITABLE | {"ready_for_review"})))
        .order_by(Assessment.created_at.desc())
        .first()
    )
    if current:
        return _assessment_out(db, current)
    row = Assessment(company_id=company.id, reporting_period_id=period.id, formula_version=FORMULA_VERSION, status="draft")
    db.add(row)
    audit(db, user.id, "assessment.create", "assessment", row.id, {})
    db.commit()
    db.refresh(row)
    return _assessment_out(db, row)


def _own_assessment(db: Session, user: User, assessment_id: str) -> tuple[Assessment, Company]:
    assessment = db.get(Assessment, assessment_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    if user.role == "admin":
        company = db.get(Company, assessment.company_id)
        return assessment, company
    if user.role == "sme":
        company = owned_company(user, db)
        if assessment.company_id != company.id:
            raise HTTPException(status_code=403, detail="You cannot open another company's assessment.")
        return assessment, company
    raise HTTPException(status_code=403, detail="You do not have permission for this assessment.")


@router.get("/assessments/{assessment_id}")
def get_assessment(assessment_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    if user.role == "reviewer":
        case = (
            db.query(VerificationCase)
            .filter(VerificationCase.assessment_id == assessment_id)
            .one_or_none()
        )
        if case is None:
            raise HTTPException(status_code=403, detail="Reviewers can open assessments that are in the verification queue.")
        assessment = db.get(Assessment, assessment_id)
        return _assessment_out(db, assessment)
    assessment, _company = _own_assessment(db, user, assessment_id)
    return _assessment_out(db, assessment)


@router.post("/assessments/{assessment_id}/calculate")
def calculate(assessment_id: str, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    assessment, company = _own_assessment(db, user, assessment_id)
    _editable_assessment(assessment)
    try:
        calculate_assessment(db, assessment, company)
    except PermissionError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    audit(db, user.id, "assessment.calculate", "assessment", assessment.id, {"formula": assessment.formula_version})
    award_eco_tokens(
        db,
        company.id,
        "assessment_completed",
        f"assessment:{assessment.id}",
        "Completed deterministic ESG & Finance Readiness calculation",
        verified=True,
        actor_user_id=user.id,
    )
    notify(db, user.id, "assessment_completed", "Assessment calculated", "Scores, evidence coverage, and recommendations are ready to review.")
    db.commit()
    return _assessment_out(db, assessment)


@router.post("/assessments/{assessment_id}/analyze")
def analyze(assessment_id: str, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    return calculate(assessment_id, user, db)


@router.get("/assessments/{assessment_id}/recommendations")
def recommendations(assessment_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    assessment, _company = _own_assessment(db, user, assessment_id) if user.role != "reviewer" else (db.get(Assessment, assessment_id), None)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    rows = db.query(Recommendation).filter(Recommendation.assessment_id == assessment.id).all()
    return {"recommendations": [_recommendation_out(row) for row in rows], "source": "deterministic"}


@router.post("/assessments/{assessment_id}/request-review")
def request_review(assessment_id: str, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    assessment, company = _own_assessment(db, user, assessment_id)
    if assessment.overall_score is None:
        raise HTTPException(status_code=409, detail="Calculate the assessment before requesting review.")
    if assessment.status in {"approved", "anchored", "approved_chain_pending"}:
        raise HTTPException(status_code=409, detail="This assessment has already been decided.")
    assessment.status = "ready_for_review"
    case = db.query(VerificationCase).filter(VerificationCase.assessment_id == assessment.id).one_or_none()
    if case is None:
        case = VerificationCase(assessment_id=assessment.id, status="pending")
        db.add(case)
    else:
        case.status = "pending"
    reviewers = db.query(User).filter(User.role == "reviewer", User.status == "active").all()
    for reviewer in reviewers:
        notify(db, reviewer.id, "review_requested", "New verification request", f"{company.name} submitted an assessment for review.")
    notify(db, user.id, "review_requested", "Verification requested", "A reviewer will approve, reject, or ask for more evidence. You cannot approve your own assessment.")
    audit(db, user.id, "assessment.request_review", "assessment", assessment.id, {})
    db.commit()
    return _assessment_out(db, assessment)


@router.get("/companies/me/evidence")
def evidence(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    links = db.query(EvidenceLink).filter(EvidenceLink.company_id == company.id).all()
    metrics = {row.id: row for row in db.query(SustainabilityMetric).filter(SustainabilityMetric.company_id == company.id).all()}
    documents = {row.id: row for row in db.query(Document).filter(Document.company_id == company.id).all()}
    return {
        "links": [
            {
                "id": link.id,
                "metric_key": metrics[link.metric_id].metric_key if link.metric_id in metrics else "",
                "document_id": link.document_id,
                "filename": documents[link.document_id].filename if link.document_id in documents else "",
                "sha256_hash": documents[link.document_id].sha256_hash if link.document_id in documents else "",
                "status": link.status,
            }
            for link in links
        ]
    }


@router.get("/companies/me/dashboard")
def company_dashboard(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    assessment = _latest_assessment(db, company.id)
    credential = None
    case = None
    recommendations_rows = []
    if assessment:
        credential = db.query(Credential).filter(Credential.assessment_id == assessment.id).one_or_none()
        case = db.query(VerificationCase).filter(VerificationCase.assessment_id == assessment.id).one_or_none()
        recommendations_rows = (
            db.query(Recommendation)
            .filter(Recommendation.assessment_id == assessment.id)
            .limit(3)
            .all()
        )
    opportunities = _company_opportunities(db, company, assessment)
    activity = (
        db.query(AuditLog)
        .filter(AuditLog.actor_user_id == user.id)
        .order_by(AuditLog.created_at.desc())
        .limit(8)
        .all()
    )
    unread = db.query(Notification).filter(Notification.user_id == user.id, Notification.read_at.is_(None)).count()
    return {
        "company": _company_out(company, True),
        "assessment": _assessment_out(db, assessment) if assessment else None,
        "recommendations": [_recommendation_out(row) for row in recommendations_rows],
        "credential": _credential_private(credential) if credential else None,
        "verification": {"status": case.status, "comment": case.reviewer_comment} if case else None,
        "opportunities": opportunities[:3],
        "unread_notifications": unread,
        "activity": [
            {"action": row.action, "entity_type": row.entity_type, "created_at": row.created_at.isoformat()}
            for row in activity
        ],
    }


def _credential_private(row: Credential) -> dict:
    return {
        "credential_id": row.credential_id,
        "status": row.status,
        "manifest_hash": row.manifest_hash,
        "tx_hash": row.tx_hash,
        "network_label": row.network_label,
        "adapter": row.adapter,
        "is_public_chain": False,
        "contract_address": row.contract_address,
        "chain_id": row.chain_id,
        "issued_at": row.issued_at.isoformat() if row.issued_at else None,
    }


def _company_dict_for_match(db: Session, company: Company) -> dict:
    assessment = _latest_assessment(db, company.id)
    credential = None
    if assessment:
        credential = db.query(Credential).filter(Credential.assessment_id == assessment.id).one_or_none()
    status = "none"
    if credential and credential.status == "anchored":
        status = "anchored"
    elif credential and credential.status == "revoked":
        status = "rejected"
    elif assessment and assessment.status in {"approved", "approved_chain_pending"}:
        status = "approved"
    elif assessment and assessment.status == "ready_for_review":
        status = "submitted"
    return {
        "id": company.id,
        "name": company.name,
        "sector": company.sector,
        "country": company.country,
        "state": company.state,
        "city": company.city,
        "overall_score": assessment.overall_score if assessment else None,
        "environmental_score": assessment.environmental_score if assessment else None,
        "social_score": assessment.social_score if assessment else None,
        "governance_score": assessment.governance_score if assessment else None,
        "data_completeness": assessment.data_completeness if assessment else None,
        "evidence_coverage": assessment.evidence_coverage if assessment else None,
        "verification_status": status,
        "funding_need_min": company.funding_need_min,
        "funding_need_max": company.funding_need_max,
        "funding_currency": company.funding_currency,
        "impact_themes": company.impact_themes or [],
        "is_demo": company.is_demo,
        "passport_enabled": company.passport_enabled,
        "visibility": company.visibility,
        "project_title": company.project_title,
    }


def _company_opportunities(db: Session, company: Company, assessment: Assessment | None) -> list[dict]:
    rows = db.query(FinanceOpportunity).filter(FinanceOpportunity.status == "active").all()
    payload = _company_dict_for_match(db, company)
    ranked = rank_opportunities_for_company(payload, [_opportunity_out(row) for row in rows])
    return ranked


def _opportunity_out(row: FinanceOpportunity) -> dict:
    return {
        "id": row.id,
        "provider": row.provider,
        "opportunity_type": row.opportunity_type,
        "title": row.title,
        "summary": row.summary,
        "sectors": row.sectors or [],
        "geographies": row.geographies or [],
        "min_amount": row.min_amount,
        "max_amount": row.max_amount,
        "currency": row.currency,
        "requirements": row.requirements or [],
        "min_verification": row.min_verification,
        "application_url": row.application_url,
        "source_note": row.source_note,
        "is_demo": row.is_demo,
        "status": row.status,
        "last_updated": row.last_updated.isoformat() if row.last_updated else None,
    }


@router.get("/opportunities")
def list_opportunities(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.query(FinanceOpportunity).filter(FinanceOpportunity.status == "active").all()
    return {"opportunities": [_opportunity_out(row) for row in rows]}


@router.get("/companies/me/opportunities")
def my_opportunities(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    assessment = _latest_assessment(db, company.id)
    return {"opportunities": _company_opportunities(db, company, assessment)}


@router.get("/companies/me/passport")
def my_passport(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    credential = (
        db.query(Credential).filter(Credential.company_id == company.id).order_by(Credential.issued_at.desc()).first()
    )
    if credential is None:
        return {"available": False, "detail": "A passport is created after a reviewer approves the assessment and the credential is anchored."}
    return public_credential(db, credential, company)


@router.post("/analytics/ask")
def analytics_ask(body: AskIn, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    assessment = _latest_assessment(db, company.id)
    trace = str(uuid.uuid4())
    run = start_agent(db, name="analytics", task_type="ask", trace_id=trace, company_id=company.id, tools={"query": "predefined"})
    question = body.question.lower()
    if assessment is None:
        answer = "There is no assessment yet. Save your metrics and calculate a score first."
        source = "none"
    elif any(word in question for word in ["recommend", "improve", "next", "gap"]):
        rows = db.query(Recommendation).filter(Recommendation.assessment_id == assessment.id).limit(3).all()
        answer = " ".join(f"{row.title}: {row.suggested_action}" for row in rows) or "No recommendations have been generated."
        source = "recommendations"
    elif "evidence" in question:
        answer = f"Evidence coverage is {assessment.evidence_coverage if assessment.evidence_coverage is not None else 'unknown'}% of supplied quantitative metrics."
        source = "assessment.evidence_coverage"
    elif "complete" in question:
        answer = f"Data completeness is {assessment.data_completeness if assessment.data_completeness is not None else 'unknown'}%. Missing fields stay out of the performance score."
        source = "assessment.data_completeness"
    elif any(word in question for word in ["score", "esg", "environment", "social", "governance"]):
        answer = (
            f"Prototype ESG score {assessment.overall_score}. "
            f"Environmental {assessment.environmental_score}, social {assessment.social_score}, governance {assessment.governance_score}. "
            "This is not an official rating."
        )
        source = "assessment.scores"
    else:
        answer = "I can answer from this company's score, completeness, evidence coverage, and recommendations. Ask about one of those."
        source = "insufficient"
    finish_agent(run, "completed", answer[:240])
    db.commit()
    return {
        "answer": answer,
        "source": source,
        "period_note": "Answered from the latest saved assessment for your company only.",
        "mode": "deterministic_tools" if not settings.llm_configured else "deterministic_tools",
    }


@router.get("/reviewer/queue")
def reviewer_queue(
    status: str | None = None,
    user: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(VerificationCase)
    if status:
        query = query.filter(VerificationCase.status == status)
    cases = query.order_by(VerificationCase.created_at.asc()).all()
    return {"cases": [_case_summary(db, case) for case in cases]}


def _case_summary(db: Session, case: VerificationCase) -> dict:
    assessment = db.get(Assessment, case.assessment_id)
    company = db.get(Company, assessment.company_id) if assessment else None
    period = db.get(ReportingPeriod, assessment.reporting_period_id) if assessment else None
    flags = db.query(AssessmentFlag).filter(AssessmentFlag.assessment_id == assessment.id).all() if assessment else []
    severity = "none"
    if any(flag.severity == "high" for flag in flags):
        severity = "high"
    elif any(flag.severity == "medium" for flag in flags):
        severity = "medium"
    elif flags:
        severity = "low"
    created = case.created_at
    if created.tzinfo is None:
        created = created.replace(tzinfo=UTC)
    age_hours = round((datetime.now(UTC) - created).total_seconds() / 3600, 1)
    return {
        "id": case.id,
        "assessment_id": case.assessment_id,
        "status": case.status,
        "company_name": company.name if company else "",
        "sector": company.sector if company else "",
        "is_demo": company.is_demo if company else False,
        "reporting_period": period.label if period else "",
        "submitted_at": case.created_at.isoformat(),
        "age_hours": age_hours,
        "flag_severity": severity,
        "evidence_coverage": assessment.evidence_coverage if assessment else None,
        "overall_score": assessment.overall_score if assessment else None,
        "reviewer_id": case.reviewer_id,
    }


@router.get("/reviewer/dashboard")
def reviewer_dashboard(user: User = Depends(require_roles("reviewer", "admin")), db: Session = Depends(get_db)) -> dict:
    cases = db.query(VerificationCase).all()
    grouped: dict[str, int] = {}
    for case in cases:
        grouped[case.status] = grouped.get(case.status, 0) + 1
    return {"counts": grouped, "pending": grouped.get("pending", 0), "cases": [_case_summary(db, case) for case in cases]}


@router.get("/reviewer/cases/{case_id}")
def reviewer_case(case_id: str, user: User = Depends(require_roles("reviewer", "admin")), db: Session = Depends(get_db)) -> dict:
    case = db.get(VerificationCase, case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Review case not found.")
    assessment = db.get(Assessment, case.assessment_id)
    company = db.get(Company, assessment.company_id)
    metrics = db.query(SustainabilityMetric).filter(SustainabilityMetric.reporting_period_id == assessment.reporting_period_id).all()
    documents = db.query(Document).filter(Document.company_id == company.id).all()
    fields = (
        db.query(ExtractedField)
        .join(Document, Document.id == ExtractedField.document_id)
        .filter(Document.company_id == company.id)
        .all()
    )
    history = db.query(ReviewEvent).filter(ReviewEvent.case_id == case.id).order_by(ReviewEvent.created_at.asc()).all()
    return {
        "case": _case_summary(db, case),
        "comment": case.reviewer_comment,
        "company": _company_out(company, False),
        "assessment": _assessment_out(db, assessment),
        "metrics": [_metric_out(row) for row in metrics],
        "documents": [_document_out(row) for row in documents],
        "extracted_fields": [
            {
                "id": field.id,
                "document_id": field.document_id,
                "field": field.field_key,
                "value": field.value_json.get("value"),
                "unit": field.unit,
                "confidence": field.confidence,
                "confirmation_status": field.confirmation_status,
                "extraction_mode": field.extraction_mode,
                "source_page": field.source_page,
            }
            for field in fields
        ],
        "history": [
            {"decision": event.decision, "comment": event.comment, "created_at": event.created_at.isoformat()}
            for event in history
        ],
    }


@router.post("/reviewer/cases/{case_id}/decision")
def reviewer_decision(
    case_id: str,
    body: DecisionIn,
    user: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    case = db.get(VerificationCase, case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Review case not found.")
    assessment = db.get(Assessment, case.assessment_id)
    company = db.get(Company, assessment.company_id)
    if company.owner_user_id == user.id:
        raise HTTPException(status_code=403, detail="You cannot approve your own company's assessment.")
    case.reviewer_id = user.id
    case.reviewer_comment = body.comment.strip()
    case.decision_at = datetime.now(UTC)
    db.add(ReviewEvent(case_id=case.id, reviewer_id=user.id, decision=body.decision, comment=body.comment.strip()))
    credential = None
    if body.decision == "approve":
        case.status = "approved"
        assessment.status = "approved"
        try:
            credential = issue_for_assessment(db, assessment, company, case)
        except PermissionError as exc:
            raise HTTPException(status_code=403, detail=str(exc)) from exc
        title = "Verification approved"
        body_text = "A reviewer approved the assessment. Credential anchoring follows the configured chain adapter."
        award_eco_tokens(
            db,
            company.id,
            "milestone_verified",
            f"verified:{assessment.id}",
            "Human reviewer approved sustainability assessment milestone",
            verified=True,
            actor_user_id=user.id,
        )
    elif body.decision == "reject":
        case.status = "rejected"
        assessment.status = "rejected"
        title = "Verification rejected"
        body_text = body.comment.strip()
    else:
        case.status = "more_info_required"
        assessment.status = "more_info_required"
        title = "More information requested"
        body_text = body.comment.strip()
    notify(db, company.owner_user_id, "verification_decision", title, body_text)
    if credential and credential.status == "anchored":
        notify(
            db,
            company.owner_user_id,
            "credential_anchored",
            "Credential anchored",
            f"Adapter: {credential.adapter}. Network: {credential.network_label}.",
        )
    audit(
        db,
        user.id,
        "review.decision",
        "verification_case",
        case.id,
        {"decision": body.decision, "credential_status": credential.status if credential else None},
    )
    db.commit()
    return {"case": _case_summary(db, case), "credential": _credential_private(credential) if credential else None}


@router.get("/reviewer/history")
def reviewer_history(user: User = Depends(require_roles("reviewer", "admin")), db: Session = Depends(get_db)) -> dict:
    events = db.query(ReviewEvent).filter(ReviewEvent.reviewer_id == user.id).order_by(ReviewEvent.created_at.desc()).all()
    return {
        "events": [
            {"decision": event.decision, "comment": event.comment, "case_id": event.case_id, "created_at": event.created_at.isoformat()}
            for event in events
        ]
    }


@router.post("/credentials/{assessment_id}/issue")
def issue_credential(assessment_id: str, user: User = Depends(require_roles("reviewer", "admin")), db: Session = Depends(get_db)) -> dict:
    assessment = db.get(Assessment, assessment_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    company = db.get(Company, assessment.company_id)
    if company.owner_user_id == user.id:
        raise HTTPException(status_code=403, detail="You cannot issue a credential for your own company.")
    case = db.query(VerificationCase).filter(VerificationCase.assessment_id == assessment.id).one_or_none()
    if case is None or case.status not in {"approved", "approved_chain_pending", "anchored"}:
        raise HTTPException(status_code=409, detail="Only an approved assessment can be anchored.")
    before = db.query(Credential).filter(Credential.assessment_id == assessment.id).one_or_none()
    credential = issue_for_assessment(db, assessment, company, case)
    audit(db, user.id, "credential.issue", "credential", credential.credential_id, {"idempotent": before is not None and before.status == "anchored"})
    db.commit()
    return _credential_private(credential)


@router.get("/credentials/{credential_id}")
def get_credential(credential_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    credential = db.query(Credential).filter(Credential.credential_id == credential_id).one_or_none()
    if credential is None:
        raise HTTPException(status_code=404, detail="Credential not found.")
    company = db.get(Company, credential.company_id)
    if user.role == "sme" and company.owner_user_id != user.id:
        raise HTTPException(status_code=403, detail="You cannot open another company's credential.")
    if user.role == "investor":
        return public_credential(db, credential, company)
    return {**public_credential(db, credential, company), "company_id": company.id}


@router.get("/credentials/{credential_id}/verify")
def verify_credential(credential_id: str, db: Session = Depends(get_db)) -> dict:
    credential = db.query(Credential).filter(Credential.credential_id == credential_id).one_or_none()
    if credential is None:
        raise HTTPException(status_code=404, detail="Credential not found.")
    company = db.get(Company, credential.company_id)
    payload = public_credential(db, credential, company)
    payload["checked_at"] = datetime.now(UTC).isoformat()
    return payload


@router.post("/credentials/{credential_id}/revoke")
def revoke(credential_id: str, body: RevokeIn, user: User = Depends(require_roles("reviewer", "admin")), db: Session = Depends(get_db)) -> dict:
    credential = db.query(Credential).filter(Credential.credential_id == credential_id).one_or_none()
    if credential is None:
        raise HTTPException(status_code=404, detail="Credential not found.")
    company = db.get(Company, credential.company_id)
    if company.owner_user_id == user.id:
        raise HTTPException(status_code=403, detail="You cannot revoke your own credential.")
    revoke_credential(db, credential, body.reason.strip())
    notify(db, company.owner_user_id, "credential_revoked", "Credential revoked", body.reason.strip())
    audit(db, user.id, "credential.revoke", "credential", credential.credential_id, {})
    db.commit()
    return public_credential(db, credential, company)


def _investor_profile(db: Session, user: User) -> InvestorProfile:
    profile = db.query(InvestorProfile).filter(InvestorProfile.user_id == user.id).one_or_none()
    if profile is None:
        raise HTTPException(status_code=404, detail="Create an investor profile to see matches.")
    return profile


@router.get("/investor/profile")
def get_investor(user: User = Depends(require_roles("investor")), db: Session = Depends(get_db)) -> dict:
    profile = db.query(InvestorProfile).filter(InvestorProfile.user_id == user.id).one_or_none()
    if profile is None:
        return {"profile": None}
    return {"profile": _investor_out(profile)}


@router.post("/investor/profile")
def save_investor(body: InvestorIn, user: User = Depends(require_roles("investor")), db: Session = Depends(get_db)) -> dict:
    profile = db.query(InvestorProfile).filter(InvestorProfile.user_id == user.id).one_or_none()
    if profile is None:
        profile = InvestorProfile(user_id=user.id)
        db.add(profile)
    for key, value in body.model_dump().items():
        setattr(profile, key, value)
    audit(db, user.id, "investor.profile", "investor_profile", profile.id or "", {})
    db.commit()
    db.refresh(profile)
    return {"profile": _investor_out(profile)}


def _investor_out(profile: InvestorProfile) -> dict:
    return {
        "id": profile.id,
        "organization_name": profile.organization_name,
        "investor_type": profile.investor_type,
        "sectors": profile.sectors or [],
        "geographies": profile.geographies or [],
        "min_ticket": profile.min_ticket,
        "max_ticket": profile.max_ticket,
        "currency": profile.currency,
        "impact_themes": profile.impact_themes or [],
        "min_esg_score": profile.min_esg_score,
        "min_verification": profile.min_verification,
        "is_demo": profile.is_demo,
    }


def _refresh_matches(db: Session, profile: InvestorProfile) -> list[dict]:
    companies = db.query(Company).filter(Company.visibility.in_(["investors", "passport"])).all()
    db.query(MatchRecord).filter(MatchRecord.investor_profile_id == profile.id).delete()
    investor = _investor_out(profile)
    results = []
    for company in companies:
        candidate = _company_dict_for_match(db, company)
        if candidate["verification_status"] == "rejected":
            continue
        decision = match_company(investor, candidate)
        if decision is None or not decision.get("eligible"):
            continue
        record = MatchRecord(
            investor_profile_id=profile.id,
            company_id=company.id,
            match_score=decision["match_score"],
            score_breakdown={"components": decision["breakdown"]},
            explanation=decision["explanation"],
        )
        db.add(record)
        results.append((record, company, candidate))
    db.flush()
    results.sort(key=lambda item: (item[0].match_score is None, -(item[0].match_score or 0)))
    return [_match_out(db, record, company, candidate, profile) for record, company, candidate in results]


def _match_out(db: Session, record: MatchRecord, company: Company, candidate: dict, profile: InvestorProfile) -> dict:
    interest = (
        db.query(InterestRequest)
        .filter(InterestRequest.investor_user_id == profile.user_id, InterestRequest.company_id == company.id)
        .order_by(InterestRequest.created_at.desc())
        .first()
    )
    saved = (
        db.query(ShortlistItem)
        .filter(ShortlistItem.investor_user_id == profile.user_id, ShortlistItem.company_id == company.id)
        .one_or_none()
    )
    contact = None
    if company.consent_investor_contact or (interest and interest.status == "accepted"):
        contact = {"name": company.contact_name, "email": company.contact_email}
    return {
        "id": record.id,
        "company_id": company.id,
        "company_name": company.name,
        "sector": company.sector,
        "city": company.city,
        "country": company.country,
        "is_demo": company.is_demo,
        "match_score": record.match_score,
        "breakdown": (record.score_breakdown or {}).get("components", []),
        "explanation": record.explanation,
        "overall_score": candidate["overall_score"],
        "verification_status": candidate["verification_status"],
        "evidence_coverage": candidate["evidence_coverage"],
        "data_completeness": candidate["data_completeness"],
        "shortlisted": saved is not None,
        "interest_status": interest.status if interest else None,
        "contact": contact,
        "disclaimer": "Matching is informational. It is not investment advice, a recommendation, or a funding commitment.",
    }


@router.get("/investor/matches")
def investor_matches(user: User = Depends(require_roles("investor")), db: Session = Depends(get_db)) -> dict:
    profile = _investor_profile(db, user)
    matches = _refresh_matches(db, profile)
    db.commit()
    return {
        "matches": matches,
        "methodology": MATCH_WEIGHTS,
        "disclaimer": "Hard filters remove non-overlapping sector, geography, ticket size, minimum score, and verification preference. Unknown data is not scored as a positive match.",
    }


@router.get("/investor/dashboard")
def investor_dashboard(user: User = Depends(require_roles("investor")), db: Session = Depends(get_db)) -> dict:
    profile = db.query(InvestorProfile).filter(InvestorProfile.user_id == user.id).one_or_none()
    if profile is None:
        return {"profile": None, "matches": [], "shortlist_count": 0, "profile_complete": False}
    matches = _refresh_matches(db, profile)
    shortlist_count = db.query(ShortlistItem).filter(ShortlistItem.investor_user_id == user.id).count()
    required = [profile.investor_type, profile.sectors, profile.geographies, profile.currency]
    complete = all(required) and profile.min_ticket is not None and profile.max_ticket is not None
    db.commit()
    return {
        "profile": _investor_out(profile),
        "profile_complete": complete,
        "matches": matches[:5],
        "shortlist_count": shortlist_count,
        "disclaimer": "Matches are not investment advice.",
    }


@router.post("/investor/shortlist")
def add_shortlist(body: ShortlistIn, user: User = Depends(require_roles("investor")), db: Session = Depends(get_db)) -> dict:
    company = db.get(Company, body.company_id)
    if company is None or company.visibility == "private":
        raise HTTPException(status_code=404, detail="Company not available.")
    existing = (
        db.query(ShortlistItem)
        .filter(ShortlistItem.investor_user_id == user.id, ShortlistItem.company_id == company.id)
        .one_or_none()
    )
    if existing is None:
        db.add(ShortlistItem(investor_user_id=user.id, company_id=company.id))
    db.commit()
    return {"ok": True}


@router.delete("/investor/shortlist/{company_id}")
def remove_shortlist(company_id: str, user: User = Depends(require_roles("investor")), db: Session = Depends(get_db)) -> dict:
    db.query(ShortlistItem).filter(ShortlistItem.investor_user_id == user.id, ShortlistItem.company_id == company_id).delete()
    db.commit()
    return {"ok": True}


@router.get("/investor/shortlist")
def list_shortlist(user: User = Depends(require_roles("investor")), db: Session = Depends(get_db)) -> dict:
    rows = db.query(ShortlistItem).filter(ShortlistItem.investor_user_id == user.id).all()
    companies = []
    for row in rows:
        company = db.get(Company, row.company_id)
        if company:
            companies.append({"company_id": company.id, "name": company.name, "sector": company.sector, "city": company.city, "country": company.country, "is_demo": company.is_demo})
    return {"shortlist": companies}


@router.post("/investor/interest")
def create_interest(body: InterestIn, user: User = Depends(require_roles("investor")), db: Session = Depends(get_db)) -> dict:
    company = db.get(Company, body.company_id)
    if company is None or company.visibility == "private":
        raise HTTPException(status_code=404, detail="Company not available.")
    row = InterestRequest(investor_user_id=user.id, company_id=company.id, message=body.message.strip(), status="submitted")
    db.add(row)
    notify(db, company.owner_user_id, "investor_interest", "Investor interest", "An investor sent a non-binding interest note. This is not a funding commitment.")
    audit(db, user.id, "investor.interest", "company", company.id, {})
    db.commit()
    return {"id": row.id, "status": row.status}


@router.get("/investor/interest")
def list_interest(user: User = Depends(require_roles("investor", "sme")), db: Session = Depends(get_db)) -> dict:
    if user.role == "investor":
        rows = db.query(InterestRequest).filter(InterestRequest.investor_user_id == user.id).all()
    else:
        company = owned_company(user, db)
        rows = db.query(InterestRequest).filter(InterestRequest.company_id == company.id).all()
    payload = []
    for row in rows:
        company = db.get(Company, row.company_id)
        investor = db.get(User, row.investor_user_id)
        payload.append(
            {
                "id": row.id,
                "company_id": row.company_id,
                "company_name": company.name if company else "",
                "investor_name": investor.name if investor else "",
                "message": row.message,
                "status": row.status,
                "created_at": row.created_at.isoformat(),
            }
        )
    return {"requests": payload}


@router.post("/companies/me/interest/{interest_id}/accept")
def accept_interest(interest_id: str, user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    row = db.get(InterestRequest, interest_id)
    if row is None or row.company_id != company.id:
        raise HTTPException(status_code=404, detail="Interest request not found.")
    row.status = "accepted"
    notify(db, row.investor_user_id, "interest_accepted", "Company accepted contact", "The company accepted your non-binding interest note.")
    db.commit()
    return {"status": row.status}


@router.get("/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.query(Notification).filter(Notification.user_id == user.id).order_by(Notification.created_at.desc()).limit(30).all()
    return {
        "notifications": [
            {
                "id": row.id,
                "type": row.type,
                "title": row.title,
                "body": row.body,
                "read": row.read_at is not None,
                "created_at": row.created_at.isoformat(),
            }
            for row in rows
        ]
    }


@router.post("/notifications/{notification_id}/read")
def read_notification(notification_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    row = db.get(Notification, notification_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="Notification not found.")
    row.read_at = datetime.now(UTC)
    db.commit()
    return {"ok": True}


@router.get("/admin/overview")
def admin_overview(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    return {
        "users": db.query(User).count(),
        "companies": db.query(Company).count(),
        "assessments": db.query(Assessment).count(),
        "pending_reviews": db.query(VerificationCase).filter(VerificationCase.status == "pending").count(),
        "credentials": db.query(Credential).count(),
        "anchored": db.query(Credential).filter(Credential.status == "anchored").count(),
        "opportunities": db.query(FinanceOpportunity).count(),
        "blockchain_mode": settings.blockchain_mode,
        "llm_configured": settings.llm_configured,
    }


@router.get("/admin/users")
def admin_users(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.query(User).order_by(User.created_at.desc()).all()
    return {"users": [_user_out(row) for row in rows]}


@router.patch("/admin/users/{user_id}")
def admin_user_status(user_id: str, body: UserStatusIn, user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.id == user.id and body.status == "suspended":
        raise HTTPException(status_code=409, detail="You cannot suspend your own admin account.")
    target.status = body.status
    audit(db, user.id, "admin.user_status", "user", target.id, {"status": body.status})
    db.commit()
    return _user_out(target)


@router.get("/admin/assessments")
def admin_assessments(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db), limit: int = Query(50, le=100), offset: int = 0) -> dict:
    rows = db.query(Assessment).order_by(Assessment.created_at.desc()).offset(offset).limit(limit).all()
    return {"assessments": [_assessment_out(db, row) for row in rows]}


@router.get("/admin/opportunities")
def admin_opportunities(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    return {"opportunities": [_opportunity_out(row) for row in db.query(FinanceOpportunity).all()]}


@router.post("/admin/opportunities")
def admin_create_opportunity(body: OpportunityIn, user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    row = FinanceOpportunity(**body.model_dump(), is_demo=True, status="active")
    db.add(row)
    audit(db, user.id, "admin.opportunity_create", "finance_opportunity", row.id, {"title": row.title})
    db.commit()
    db.refresh(row)
    return _opportunity_out(row)


@router.get("/admin/agent-runs")
def admin_agents(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.query(AgentRun).order_by(AgentRun.started_at.desc()).limit(100).all()
    return {
        "runs": [
            {
                "id": row.id,
                "agent_name": row.agent_name,
                "task_type": row.task_type,
                "status": row.status,
                "trace_id": row.trace_id,
                "tool_summary": row.tool_summary,
                "result_summary": row.result_summary,
                "started_at": row.started_at.isoformat(),
                "completed_at": row.completed_at.isoformat() if row.completed_at else None,
            }
            for row in rows
        ]
    }


@router.get("/admin/blockchain-transactions")
def admin_chain(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    credentials = db.query(Credential).order_by(Credential.issued_at.desc()).all()
    anchors = db.query(ChainAnchor).all()
    return {
        "mode": settings.blockchain_mode,
        "is_public_chain": False,
        "credentials": [_credential_private(row) for row in credentials],
        "simulated_anchors": [
            {"credential_id": row.credential_id, "tx_hash": row.tx_hash, "status": row.status, "manifest_hash": row.manifest_hash}
            for row in anchors
        ],
    }


@router.get("/admin/audit-logs")
def admin_audit(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db), limit: int = Query(100, le=200)) -> dict:
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return {
        "logs": [
            {
                "id": row.id,
                "actor_user_id": row.actor_user_id,
                "action": row.action,
                "entity_type": row.entity_type,
                "entity_id": row.entity_id,
                "metadata": row.metadata_json,
                "created_at": row.created_at.isoformat(),
            }
            for row in rows
        ]
    }


@router.get("/admin/settings")
def admin_settings(user: User = Depends(require_roles("admin"))) -> dict:
    return {
        "app_env": settings.app_env,
        "formula_version": FORMULA_VERSION,
        "blockchain_mode": settings.blockchain_mode,
        "llm_configured": settings.llm_configured,
        "max_upload_bytes": settings.max_upload_bytes,
        "note": "Historical scores keep the formula version stored on the assessment. This screen does not rewrite them.",
    }


@router.post("/admin/demo/reset")
def admin_reset_demo(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    from app.seed import reset_demo_data

    reset_demo_data(db)
    audit(db, user.id, "admin.demo_reset", "system", "demo", {})
    db.commit()
    return {"ok": True, "message": "Demo dataset refreshed without altering real user accounts."}


# ---------------------------------------------------------------------------
# Module 1: Green Partnership Network
# ---------------------------------------------------------------------------


class PartnerProfileIn(BaseModel):
    name: str = Field(min_length=2, max_length=240)
    description: str = ""
    category: str = Field(min_length=2, max_length=120)
    services: list[str] = []
    expertise: list[str] = []
    location: str = ""
    contact_email: str = ""
    contact_phone: str = ""
    website: str = ""
    opportunities: list[str] = []
    is_available: bool = True

    @field_validator("category")
    @classmethod
    def clean_category(cls, value: str) -> str:
        if value not in PARTNER_CATEGORIES:
            raise ValueError("Choose a supported sustainability partner category.")
        return value


class PartnershipRequestIn(BaseModel):
    partner_id: str
    requirements: str = Field(min_length=5, max_length=2000)


class PartnershipStatusIn(BaseModel):
    status: str
    proposal_note: str = ""

    @field_validator("status")
    @classmethod
    def clean_status(cls, value: str) -> str:
        if value not in {"pending", "in_discussion", "accepted", "rejected", "completed"}:
            raise ValueError("Status must be pending, in_discussion, accepted, rejected, or completed.")
        return value


class PartnerVerifyIn(BaseModel):
    verification_status: str
    verification_note: str = ""

    @field_validator("verification_status")
    @classmethod
    def clean_ver(cls, value: str) -> str:
        if value not in {"verified", "rejected", "pending"}:
            raise ValueError("Verification status must be verified, rejected, or pending.")
        return value


def _req_out(db: Session, row: PartnershipRequest) -> dict:
    company = db.get(Company, row.company_id)
    partner = db.get(PartnerProfile, row.partner_id)
    return {
        "id": row.id,
        "company_id": row.company_id,
        "company_name": company.name if company else "",
        "company_sector": company.sector if company else "",
        "partner_id": row.partner_id,
        "partner_name": partner.name if partner else "",
        "partner_category": partner.category if partner else "",
        "requirements": row.requirements,
        "proposal_note": row.proposal_note,
        "status": row.status,
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
    }


@router.get("/partners")
def list_partners(
    category: str | None = None,
    search: str | None = None,
    verified_only: bool = False,
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(PartnerProfile)
    if category:
        query = query.filter(PartnerProfile.category == category)
    if verified_only:
        query = query.filter(PartnerProfile.verification_status == "verified")
    rows = query.order_by(PartnerProfile.verification_status.desc(), PartnerProfile.name.asc()).all()
    if search:
        q = search.strip().lower()
        rows = [
            r
            for r in rows
            if q in r.name.lower()
            or q in r.description.lower()
            or q in r.location.lower()
            or any(q in s.lower() for s in (r.services or []) + (r.expertise or []))
        ]
    return {"categories": PARTNER_CATEGORIES, "partners": [partner_out(r) for r in rows]}


@router.get("/partners/recommended")
def recommended_partners(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    assessment = _latest_assessment(db, company.id)
    metrics = (
        db.query(SustainabilityMetric)
        .filter(SustainabilityMetric.reporting_period_id == assessment.reporting_period_id)
        .all()
        if assessment
        else []
    )
    all_partners = db.query(PartnerProfile).all()
    agent = start_agent(
        db,
        name="PartnerMatchingAgent",
        task_type="recommend_partners",
        trace_id=str(uuid.uuid4()),
        company_id=company.id,
        assessment_id=assessment.id if assessment else None,
        tools={"tool": "match_partners_for_company"},
    )
    matches = match_partners_for_company(all_partners, company, assessment, metrics)
    finish_agent(agent, "completed", f"Matched {len(matches)} verified partners.")
    db.commit()
    return {"matches": matches, "categories": PARTNER_CATEGORIES}


@router.post("/partners/requests")
def create_partnership_request(
    body: PartnershipRequestIn,
    user: User = Depends(require_roles("sme")),
    db: Session = Depends(get_db),
) -> dict:
    company = owned_company(user, db)
    partner = db.get(PartnerProfile, body.partner_id)
    if partner is None:
        raise HTTPException(status_code=404, detail="Partner organization not found.")
    req = PartnershipRequest(
        company_id=company.id,
        partner_id=partner.id,
        requested_by_user_id=user.id,
        requirements=body.requirements.strip(),
        status="pending",
    )
    db.add(req)
    db.flush()
    if partner.user_id:
        notify(
            db,
            partner.user_id,
            "partnership_request",
            f"New partnership request from {company.name}",
            body.requirements.strip()[:200],
        )
    audit(db, user.id, "partnership.request", "partnership_request", req.id, {"partner_id": partner.id})
    db.commit()
    return _req_out(db, req)


@router.get("/companies/me/partnership-requests")
def list_sme_partnership_requests(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    rows = (
        db.query(PartnershipRequest)
        .filter(PartnershipRequest.company_id == company.id)
        .order_by(PartnershipRequest.created_at.desc())
        .all()
    )
    return {"requests": [_req_out(db, r) for r in rows]}


@router.patch("/companies/me/partnership-requests/{req_id}")
def update_sme_partnership_request(
    req_id: str,
    body: PartnershipStatusIn,
    user: User = Depends(require_roles("sme")),
    db: Session = Depends(get_db),
) -> dict:
    company = owned_company(user, db)
    req = db.get(PartnershipRequest, req_id)
    if req is None or req.company_id != company.id:
        raise HTTPException(status_code=404, detail="Partnership request not found.")
    if body.status not in {"accepted", "rejected"}:
        raise HTTPException(status_code=400, detail="SMEs can accept or reject proposals.")
    req.status = body.status
    if body.proposal_note:
        req.proposal_note = body.proposal_note.strip()
    if body.status == "accepted":
        partner = db.get(PartnerProfile, req.partner_id)
        if partner and partner.verification_status == "verified":
            award_eco_tokens(
                db,
                company.id,
                "partnership_approved",
                f"partner_req:{req.id}",
                f"Approved partnership with {partner.name}",
                verified=True,
                actor_user_id=user.id,
            )
    audit(db, user.id, "partnership.sme_update", "partnership_request", req.id, {"status": req.status})
    db.commit()
    return _req_out(db, req)


@router.get("/partner/profile")
def get_my_partner_profile(user: User = Depends(require_roles("partner")), db: Session = Depends(get_db)) -> dict:
    profile = db.query(PartnerProfile).filter(PartnerProfile.user_id == user.id).one_or_none()
    return {"profile": partner_out(profile) if profile else None, "categories": PARTNER_CATEGORIES}


@router.post("/partner/profile")
def upsert_my_partner_profile(
    body: PartnerProfileIn,
    user: User = Depends(require_roles("partner")),
    db: Session = Depends(get_db),
) -> dict:
    profile = db.query(PartnerProfile).filter(PartnerProfile.user_id == user.id).one_or_none()
    if profile is None:
        profile = PartnerProfile(user_id=user.id, verification_status="pending", **body.model_dump())
        db.add(profile)
    else:
        for k, v in body.model_dump().items():
            setattr(profile, k, v)
    db.flush()
    audit(db, user.id, "partner.profile_save", "partner_profile", profile.id, {"name": profile.name})
    db.commit()
    db.refresh(profile)
    return {"profile": partner_out(profile)}


@router.get("/partner/requests")
def list_partner_requests(user: User = Depends(require_roles("partner")), db: Session = Depends(get_db)) -> dict:
    profile = db.query(PartnerProfile).filter(PartnerProfile.user_id == user.id).one_or_none()
    if profile is None:
        return {"requests": []}
    rows = (
        db.query(PartnershipRequest)
        .filter(PartnershipRequest.partner_id == profile.id)
        .order_by(PartnershipRequest.created_at.desc())
        .all()
    )
    return {"requests": [_req_out(db, r) for r in rows]}


@router.patch("/partner/requests/{req_id}")
def update_partner_request(
    req_id: str,
    body: PartnershipStatusIn,
    user: User = Depends(require_roles("partner")),
    db: Session = Depends(get_db),
) -> dict:
    profile = db.query(PartnerProfile).filter(PartnerProfile.user_id == user.id).one_or_none()
    if profile is None:
        raise HTTPException(status_code=404, detail="Create your partner profile first.")
    req = db.get(PartnershipRequest, req_id)
    if req is None or req.partner_id != profile.id:
        raise HTTPException(status_code=404, detail="Partnership request not found.")
    req.status = body.status
    if body.proposal_note:
        req.proposal_note = body.proposal_note.strip()
    company = db.get(Company, req.company_id)
    if company:
        notify(
            db,
            company.owner_user_id,
            "partnership_update",
            f"Partnership update from {profile.name}",
            f"Status is now {req.status.replace('_', ' ')}. {req.proposal_note}",
        )
    if req.status == "accepted" and profile.verification_status == "verified":
        award_eco_tokens(
            db,
            req.company_id,
            "partnership_approved",
            f"partner_req:{req.id}",
            f"Partnership accepted by verified partner {profile.name}",
            verified=True,
            actor_user_id=user.id,
        )
    elif req.status == "completed" and profile.verification_status == "verified":
        award_eco_tokens(
            db,
            req.company_id,
            "improvement_completed",
            f"partner_done:{req.id}",
            f"Sustainability improvement completed with {profile.name}",
            verified=True,
            actor_user_id=user.id,
        )
    audit(db, user.id, "partnership.partner_update", "partnership_request", req.id, {"status": req.status})
    db.commit()
    return _req_out(db, req)


@router.get("/admin/partners")
def admin_list_partners(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.query(PartnerProfile).order_by(PartnerProfile.created_at.desc()).all()
    return {"partners": [partner_out(r) for r in rows]}


@router.patch("/admin/partners/{partner_id}/verify")
def admin_verify_partner(
    partner_id: str,
    body: PartnerVerifyIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    partner = db.get(PartnerProfile, partner_id)
    if partner is None:
        raise HTTPException(status_code=404, detail="Partner profile not found.")
    partner.verification_status = body.verification_status
    partner.verification_note = body.verification_note.strip()
    if partner.user_id:
        notify(
            db,
            partner.user_id,
            "partner_verification",
            f"Partner verification: {body.verification_status}",
            partner.verification_note or "Reviewed by platform administrator.",
        )
    audit(
        db,
        user.id,
        "admin.partner_verify",
        "partner_profile",
        partner.id,
        {"status": body.verification_status},
    )
    db.commit()
    return {"partner": partner_out(partner)}


# ---------------------------------------------------------------------------
# Module 2: ECO Token Enhancement
# ---------------------------------------------------------------------------


class EcoRulePatchIn(BaseModel):
    reward_amount: int = Field(ge=0, le=1000)
    enabled: bool
    max_per_period: int | None = Field(default=None, ge=0, le=100)
    eligibility_condition: str | None = Field(default=None, max_length=240)
    requires_verification: bool | None = None


class EcoClaimIn(BaseModel):
    activity_key: str = Field(min_length=2, max_length=80)
    evidence_ref: str = Field(min_length=3, max_length=120)
    note: str = Field(default="", max_length=500)


class EcoRedeemIn(BaseModel):
    utility_id: str = Field(min_length=2, max_length=64)


class EcoActivityReviewIn(BaseModel):
    decision: str = Field(pattern="^(approve|reject|suspend)$")
    note: str = Field(default="", max_length=500)


class EcoCatalogIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=1000)
    category: str = Field(min_length=2, max_length=80)
    cost_tokens: int = Field(ge=1, le=10000)
    eligibility_requirement: str = Field(default="Verified SME", max_length=240)
    stock_remaining: int = Field(default=50, ge=-1, le=10000)
    status: str = Field(default="demo_active", pattern="^(proposed|demo_active|disabled)$")


@router.get("/eco/dashboard")
def get_eco_dashboard(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    summary = eco_summary(db, company.id)
    db.commit()
    return summary


@router.get("/eco/wallet")
def get_eco_wallet(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    ensure_eco_defaults(db)
    wallet = sync_wallet(db, company.id)
    db.commit()
    return {"wallet": wallet_out(wallet), "is_simulated": settings.blockchain_mode == "simulated"}


@router.get("/eco/transactions")
def get_eco_transactions(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    txs = (
        db.query(EcoTransaction)
        .filter(EcoTransaction.company_id == company.id)
        .order_by(EcoTransaction.created_at.desc())
        .all()
    )
    return {"transactions": [tx_out(t) for t in txs]}


@router.get("/eco/rewards")
def get_eco_rewards(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    ensure_eco_defaults(db)
    rules = db.query(EcoRule).order_by(EcoRule.reward_amount.desc()).all()
    activities = (
        db.query(EcoRewardActivity)
        .filter(EcoRewardActivity.company_id == company.id)
        .order_by(EcoRewardActivity.created_at.desc())
        .all()
    )
    recs = ai_eco_recommendations(db, company.id)
    db.commit()
    return {
        "rules": [rule_out(r) for r in rules],
        "activities": [activity_out(a) for a in activities],
        "ai_recommendations": recs,
    }


@router.post("/eco/rewards/claim")
def claim_eco_reward(
    body: EcoClaimIn,
    user: User = Depends(require_roles("sme")),
    db: Session = Depends(get_db),
) -> dict:
    company = owned_company(user, db)
    try:
        act = submit_reward_claim(db, company.id, user.id, body.activity_key, body.evidence_ref, body.note)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    db.commit()
    return {"activity": act, "summary": eco_summary(db, company.id)}


@router.get("/eco/redemptions")
def get_eco_redemptions(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    ensure_eco_defaults(db)
    utilities = db.query(EcoUtility).all()
    redemptions = (
        db.query(EcoRedemption)
        .filter(EcoRedemption.company_id == company.id)
        .order_by(EcoRedemption.created_at.desc())
        .all()
    )
    db.commit()
    return {
        "catalog": [utility_out(u) for u in utilities],
        "redemptions": [redemption_out(r) for r in redemptions],
    }


@router.post("/eco/redeem")
def redeem_eco_body(
    body: EcoRedeemIn,
    user: User = Depends(require_roles("sme")),
    db: Session = Depends(get_db),
) -> dict:
    company = owned_company(user, db)
    try:
        tx = redeem_eco_utility(db, company.id, body.utility_id, actor_user_id=user.id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    db.commit()
    return {"transaction": tx, "summary": eco_summary(db, company.id)}


@router.post("/eco/redeem/{utility_id}")
def redeem_eco(
    utility_id: str,
    user: User = Depends(require_roles("sme")),
    db: Session = Depends(get_db),
) -> dict:
    company = owned_company(user, db)
    try:
        tx = redeem_eco_utility(db, company.id, utility_id, actor_user_id=user.id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    db.commit()
    return {"transaction": tx, "summary": eco_summary(db, company.id)}


@router.get("/eco/analytics")
def get_eco_analytics(user: User = Depends(require_roles("sme")), db: Session = Depends(get_db)) -> dict:
    company = owned_company(user, db)
    data = eco_analytics(db, company.id)
    db.commit()
    return data


@router.get("/admin/eco/overview")
def get_admin_eco_overview(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    data = admin_eco_overview(db)
    db.commit()
    return data


@router.post("/admin/eco/activities/{activity_id}/review")
def admin_review_eco_activity(
    activity_id: str,
    body: EcoActivityReviewIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    try:
        act = admin_review_reward_activity(db, activity_id, body.decision, user.id, body.note)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    db.commit()
    return {"activity": act}


@router.post("/admin/eco/catalog")
def admin_create_eco_catalog(
    body: EcoCatalogIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    item = EcoUtility(
        title=body.title,
        description=body.description,
        category=body.category,
        cost_tokens=body.cost_tokens,
        eligibility_requirement=body.eligibility_requirement,
        stock_remaining=body.stock_remaining,
        status=body.status,
        is_demo=True,
    )
    db.add(item)
    db.flush()
    audit(db, user.id, "admin.eco_catalog_create", "eco_utility", item.id, {"title": item.title})
    db.commit()
    return {"utility": utility_out(item)}


@router.patch("/admin/eco/catalog/{utility_id}")
def admin_update_eco_catalog(
    utility_id: str,
    body: EcoCatalogIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    item = db.get(EcoUtility, utility_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Catalog item not found.")
    item.title = body.title
    item.description = body.description
    item.category = body.category
    item.cost_tokens = body.cost_tokens
    item.eligibility_requirement = body.eligibility_requirement
    item.stock_remaining = body.stock_remaining
    item.status = body.status
    audit(db, user.id, "admin.eco_catalog_update", "eco_utility", item.id, {"title": item.title, "status": item.status})
    db.commit()
    return {"utility": utility_out(item)}


@router.get("/admin/eco/rules")
def admin_eco_rules(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    ensure_eco_defaults(db)
    rows = db.query(EcoRule).order_by(EcoRule.activity_key.asc()).all()
    db.commit()
    return {"rules": [rule_out(r) for r in rows]}


@router.patch("/admin/eco/rules/{activity_key}")
def admin_update_eco_rule(
    activity_key: str,
    body: EcoRulePatchIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    ensure_eco_defaults(db)
    rule = db.query(EcoRule).filter(EcoRule.activity_key == activity_key).one_or_none()
    if rule is None:
        raise HTTPException(status_code=404, detail="ECO rule not found.")
    rule.reward_amount = body.reward_amount
    rule.enabled = body.enabled
    if body.max_per_period is not None:
        rule.max_per_period = body.max_per_period
    if body.eligibility_condition is not None:
        rule.eligibility_condition = body.eligibility_condition
    if body.requires_verification is not None:
        rule.requires_verification = body.requires_verification
    audit(
        db,
        user.id,
        "admin.eco_rule_update",
        "eco_rule",
        rule.id,
        {"activity_key": activity_key, "reward_amount": body.reward_amount, "enabled": body.enabled},
    )
    db.commit()
    return {"rule": rule_out(rule)}


# ---------------------------------------------------------------------------
# Contact & Blog Endpoints
# ---------------------------------------------------------------------------


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str
    organization: str = ""
    topic: str = "General Inquiry"
    message: str = Field(min_length=10, max_length=3000)

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return _email(value)


class BlogPostIn(BaseModel):
    title: str = Field(min_length=4, max_length=300)
    excerpt: str = Field(min_length=10, max_length=600)
    content: str = Field(min_length=20)
    category: str = "ESG Insights"
    author_name: str = "GreenChain Editorial"
    read_minutes: int = Field(default=4, ge=1, le=30)


def _blog_out(row: BlogPost) -> dict:
    return {
        "id": row.id,
        "slug": row.slug,
        "title": row.title,
        "excerpt": row.excerpt,
        "content": row.content,
        "category": row.category,
        "author_name": row.author_name,
        "read_minutes": row.read_minutes,
        "is_demo": row.is_demo,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


@router.post("/contact")
def submit_contact(body: ContactIn, db: Session = Depends(get_db)) -> dict:
    row = ContactSubmission(
        name=body.name.strip(),
        email=body.email,
        organization=body.organization.strip(),
        topic=body.topic.strip(),
        message=body.message.strip(),
        status="new",
    )
    db.add(row)
    db.flush()
    audit(db, None, "contact.submit", "contact_submission", row.id, {"topic": row.topic})
    db.commit()
    return {
        "ok": True,
        "id": row.id,
        "message": "Thank you! Your message has been received by the GreenChain AI team.",
    }


@router.get("/admin/contact-messages")
def admin_contact_messages(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.query(ContactSubmission).order_by(ContactSubmission.created_at.desc()).all()
    return {
        "messages": [
            {
                "id": r.id,
                "name": r.name,
                "email": r.email,
                "organization": r.organization,
                "topic": r.topic,
                "message": r.message,
                "status": r.status,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@router.get("/blog")
def list_blog_posts(category: str | None = None, search: str | None = None, db: Session = Depends(get_db)) -> dict:
    query = db.query(BlogPost).filter(BlogPost.published.is_(True))
    if category:
        query = query.filter(BlogPost.category == category)
    rows = query.order_by(BlogPost.created_at.desc()).all()
    if search:
        q = search.strip().lower()
        rows = [r for r in rows if q in r.title.lower() or q in r.excerpt.lower() or q in r.category.lower()]
    return {"posts": [_blog_out(r) for r in rows]}


@router.get("/blog/{slug}")
def get_blog_post(slug: str, db: Session = Depends(get_db)) -> dict:
    row = db.query(BlogPost).filter(BlogPost.slug == slug, BlogPost.published.is_(True)).one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="Blog article not found.")
    return {"post": _blog_out(row)}


@router.post("/admin/blog")
def admin_create_blog_post(
    body: BlogPostIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict:
    base_slug = re.sub(r"[^a-z0-9]+", "-", body.title.lower()).strip("-")[:120] or "post"
    slug = base_slug
    if db.query(BlogPost).filter(BlogPost.slug == slug).one_or_none():
        slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"
    row = BlogPost(
        slug=slug,
        title=body.title.strip(),
        excerpt=body.excerpt.strip(),
        content=body.content.strip(),
        category=body.category.strip(),
        author_name=body.author_name.strip(),
        read_minutes=body.read_minutes,
        published=True,
        is_demo=False,
    )
    db.add(row)
    db.flush()
    audit(db, user.id, "admin.blog_publish", "blog_post", row.id, {"slug": slug})
    db.commit()
    return {"post": _blog_out(row)}


# ---------------------------------------------------------------------------
# General Platform Assistant Chat
# ---------------------------------------------------------------------------


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=1500)
    locale: str = "en"


_LANG_NAMES = {"en": "English", "hi": "Hindi", "mr": "Marathi", "ta": "Tamil"}


@router.post("/chat")
def general_chat(body: ChatIn, request: Request) -> dict:
    _limit(f"chat:{request.client.host if request.client else 'local'}", limit=20)
    q = body.message.strip()
    loc = body.locale if body.locale in _LANG_NAMES else "en"
    lang_name = _LANG_NAMES[loc]
    system_msg = (
        f"You are GreenChain AI Assistant. Reply naturally in {lang_name}. "
        "Never translate brand names (GreenChain AI, ECO Token), numbers, IDs, or hashes. "
        "Explain ESG scoring (Environmental 50%, Social 25%, Governance 25%), document extraction, "
        "human verification, Sustainability Passports, Green Partnership Network, and simulated ECO Tokens. "
        "Keep answers brief, helpful, and honest."
    )
    if settings.chat_api_key.strip():
        try:
            import httpx

            resp = httpx.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{settings.chat_model}:generateContent",
                headers={"x-goog-api-key": settings.chat_api_key.strip()},
                json={
                    "systemInstruction": {"parts": [{"text": system_msg}]},
                    "contents": [{"role": "user", "parts": [{"text": q}]}],
                    "generationConfig": {"maxOutputTokens": 280, "temperature": 0.4},
                },
                timeout=15.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                reply = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                return {"reply": reply, "mode": f"gemini:{settings.chat_model}", "locale": loc}
        except Exception:  # noqa: BLE001
            pass
    if settings.llm_configured:
        try:
            import httpx

            resp = httpx.post(
                f"{settings.llm_base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                json={
                    "model": settings.llm_model,
                    "messages": [
                        {"role": "system", "content": system_msg},
                        {"role": "user", "content": q},
                    ],
                    "max_tokens": 280,
                    "temperature": 0.4,
                },
                timeout=15.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                reply = data["choices"][0]["message"]["content"].strip()
                return {"reply": reply, "mode": f"llm:{settings.llm_model}", "locale": loc}
        except Exception:  # noqa: BLE001
            pass

    ql = q.lower()
    if "demo" in ql or "login" in ql or "password" in ql:
        reply_map = {
            "en": "Use any demo card on the home page, or sign in with password GreenChainDemo!2026 for sme@greenchain.demo, reviewer@greenchain.demo, investor@greenchain.demo, partner@greenchain.demo, or admin@greenchain.demo.",
            "hi": "होम पेज पर किसी भी डेमो कार्ड का उपयोग करें, या sme@greenchain.demo, reviewer@greenchain.demo, investor@greenchain.demo, partner@greenchain.demo, या admin@greenchain.demo के लिए पासवर्ड GreenChainDemo!2026 से साइन इन करें।",
            "mr": "मुख्यपृष्ठावरील कोणत्याही डेमो कार्डचा वापर करा, किंवा sme@greenchain.demo, reviewer@greenchain.demo, investor@greenchain.demo, partner@greenchain.demo, किंवा admin@greenchain.demo साठी GreenChainDemo!2026 पासवर्डने साइन इन करा.",
            "ta": "முகப்புப் பக்கத்தில் உள்ள டெமோ கார்டுகளைப் பயன்படுத்தவும், அல்லது sme@greenchain.demo, reviewer@greenchain.demo, investor@greenchain.demo, partner@greenchain.demo, அல்லது admin@greenchain.demo கணக்குகளுக்கு GreenChainDemo!2026 கடவுச்சொல்லுடன் உள்நுழையவும்.",
        }
        reply = reply_map[loc]
    elif "eco" in ql or "token" in ql:
        reply_map = {
            "en": "ECO Token is a non-tradable, simulated engagement incentive awarded by configurable rules for verified actions like uploading evidence, completing assessments, and approved partnerships.",
            "hi": "ECO Token एक गैर-व्यापारिक, सिम्युलेटेड सहभागिता प्रोत्साहन है जो साक्ष्य अपलोड करने, मूल्यांकन पूरा करने और स्वीकृत साझेदारी जैसे सत्यापित कार्यों के लिए दिया जाता है।",
            "mr": "ECO Token हे नॉन-ट्रेडेबल, सिम्युलेटेड प्रोत्साहन आहे जे पुरावे अपलोड करणे, मूल्यांकन पूर्ण करणे आणि मंजूर भागीदारी यांसारख्या सत्यापित कार्यांसाठी दिले जाते.",
            "ta": "ECO Token என்பது சான்றுகளைப் பதிவேற்றுதல், மதிப்பீடுகளை முடித்தல் மற்றும் அங்கீகரிக்கப்பட்ட கூட்டாண்மைகள் போன்ற சரிபார்க்கப்பட்ட செயல்களுக்கு வழங்கப்படும் வர்த்தகம் செய்ய முடியாத ஊக்கத்தொகையாகும்.",
        }
        reply = reply_map[loc]
    elif "partner" in ql:
        reply_map = {
            "en": "Visit /partners or the Green Partners tab in the SME Workspace to discover verified Renewable Energy Providers, Consultants, Auditors, and Waste Management partners matched to your ESG gaps.",
            "hi": "अपने ESG अंतर के अनुरूप सत्यापित नवीकरणीय ऊर्जा प्रदाताओं, सलाहकारों, लेखा परीक्षकों और अपशिष्ट प्रबंधन साझेदारों को खोजने के लिए /partners या SME कार्यक्षेत्र में Green Partners टैब पर जाएं।",
            "mr": "तुमच्या ESG तफावतीनुसार सत्यापित नवीकरणीय ऊर्जा प्रदाते, सल्लागार, लेखापरीक्षक आणि कचरा व्यवस्थापन भागीदार शोधण्यासाठी /partners किंवा SME कार्यक्षेत्रातील Green Partners टॅबला भेट द्या.",
            "ta": "உங்கள் ESG இடைவெளிகளுக்கு ஏற்ப சரிபார்க்கப்பட்ட புதுப்பிக்கத்தக்க எரிசக்தி வழங்குநர்கள், ஆலோசகர்கள் மற்றும் கழிவு மேலாண்மை கூட்டாளர்களைக் கண்டறிய /partners அல்லது SME பணியிடத்தில் உள்ள Green Partners தாவலைப் பார்க்கவும்.",
        }
        reply = reply_map[loc]
    elif "score" in ql or "esg" in ql:
        reply_map = {
            "en": "GreenChain AI calculates deterministic ESG scores (Environmental 50%, Social 25%, Governance 25%) separately from Data Completeness, Evidence Coverage, and Finance Readiness.",
            "hi": "GreenChain AI डेटा पूर्णता, साक्ष्य कवरेज और वित्त तैयारी से अलग नियतात्मक ESG स्कोर (पर्यावरण 50%, सामाजिक 25%, शासन 25%) की गणना करता है।",
            "mr": "GreenChain AI डेटा पूर्णता, पुरावा कव्हरेज आणि वित्त सज्जता यांपासून स्वतंत्रपणे नियतात्मक ESG गुण (पर्यावरण 50%, सामाजिक 25%, प्रशासन 25%) मोजते.",
            "ta": "GreenChain AI தரவு முழுமை, சான்று கவரேஜ் மற்றும் நிதி தயார்நிலையிலிருந்து தனித்தனியாக ESG மதிப்பெண்களை (சுற்றுச்சூழல் 50%, சமூகம் 25%, ஆளுகை 25%) கணக்கிடுகிறது.",
        }
        reply = reply_map[loc]
    else:
        reply_map = {
            "en": "I can help with GreenChain AI workflows: SME ESG assessments, document extraction, Reviewer verification, Sustainability Passports, Green Partners, ECO Token, and demo accounts.",
            "hi": "मैं GreenChain AI वर्कफ़्लो में मदद कर सकता हूँ: SME ESG मूल्यांकन, दस्तावेज़ निष्कर्षण, समीक्षक सत्यापन, सस्टेनेबिलिटी पासपोर्ट, ग्रीन पार्टनर्स, ECO Token और डेमो खाते।",
            "mr": "मी GreenChain AI वर्कफ्लोमध्ये मदत करू शकतो: SME ESG मूल्यांकन, दस्तऐवज निष्कर्षण, समीक्षक पडताळणी, सस्टेनेबिलिटी पासपोर्ट, ग्रीन पार्टनर्स, ECO Token आणि डेमो खाती.",
            "ta": "GreenChain AI பணிப்பாய்வுகளில் நான் உதவ முடியும்: SME ESG மதிப்பீடுகள், ஆவணப் பிரித்தெடுத்தல், மதிப்பாய்வாளர் சரிபார்ப்பு, நிலைத்தன்மை பாஸ்போர்ட், பசுமை கூட்டாளர்கள், ECO Token மற்றும் டெமோ கணக்குகள்.",
        }
        reply = reply_map[loc]
    return {"reply": reply, "mode": "deterministic_fallback", "locale": loc}
