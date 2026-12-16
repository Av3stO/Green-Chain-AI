from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import Credential, User
from app.services.canonical import manifest_hash
from app.services.scoring import score_assessment


def company_body(**overrides):
    body = {
        "name": "Northwind Demo Works",
        "sector": "Manufacturing",
        "country": "India",
        "state": "Maharashtra",
        "city": "Pune",
        "employee_band": "51-200",
        "description": "Test manufacturer",
        "visibility": "investors",
        "targets_defined": True,
        "target_description": "Cut electricity 10% by 2028.",
        "project_title": "Metering project",
        "project_description": "Add submeters on two lines.",
        "expected_outcome": "A measured drop in purchased electricity.",
        "funding_need_min": 5000000,
        "funding_need_max": 15000000,
        "impact_themes": ["energy efficiency"],
        "contact_name": "Private Contact",
        "contact_email": "private@example.com",
    }
    body.update(overrides)
    return body


def full_metrics(period_id: str, recycled: float = 4000):
    numeric = {
        "electricity_kwh": (100000, "kWh"),
        "renewable_electricity_pct": (50, "%"),
        "scope1_tco2e": (30, "tCO2e"),
        "scope2_tco2e": (40, "tCO2e"),
        "water_m3": (2000, "m3"),
        "waste_total_kg": (10000, "kg"),
        "waste_recycled_kg": (recycled, "kg"),
        "safety_training_pct": (80, "%"),
    }
    yes = ["has_workforce_policy", "has_grievance_process", "has_sustainability_policy", "has_compliance_process", "has_esg_oversight"]
    metrics = [
        {"metric_key": key, "value": value, "unit": unit, "is_missing": False}
        for key, (value, unit) in numeric.items()
    ]
    metrics.extend({"metric_key": key, "value_text": "yes", "is_missing": False} for key in yes)
    return {"reporting_period_id": period_id, "metrics": metrics}


def register(client, email, role="sme", name="Test User"):
    response = client.post("/api/v1/auth/register", json={"name": name, "email": email, "password": "test-pass-123", "role": role})
    assert response.status_code == 200, response.text
    return response.json()


def test_scoring_is_reproducible_and_ignores_missing_values():
    metrics = [
        {"metric_key": "renewable_electricity_pct", "normalized_value": 80, "value_text": "", "is_missing": False},
        {"metric_key": "electricity_kwh", "normalized_value": None, "value_text": "", "is_missing": True},
    ]
    kwargs = dict(
        employee_band="51-200",
        evidence_metric_keys=set(),
        verification_status="draft",
        targets_defined=False,
        project_description="",
        expected_outcome="",
        profile_fields={"name": "A", "sector": "Manufacturing", "country": "India", "city": "Pune", "employee_band": "51-200", "description": "Demo"},
    )
    first = score_assessment(metrics, **kwargs)
    second = score_assessment(metrics, **kwargs)
    assert first["overall_score"] == second["overall_score"] == 80
    assert "electricity_kwh" in first["missing_required"]
    assert first["data_completeness"] < 100


def test_invalid_unit_is_rejected_and_roles_are_isolated(client):
    register(client, "sme1@example.com")
    assert client.post("/api/v1/companies", json=company_body()).status_code == 200
    period = client.post("/api/v1/companies/me/periods", json={"label": "FY 2025-26", "baseline_year": 2025})
    period_id = period.json()["id"]
    bad = client.post(
        "/api/v1/companies/me/metrics",
        json={"reporting_period_id": period_id, "metrics": [{"metric_key": "electricity_kwh", "value": 10, "unit": "kg"}]},
    )
    assert bad.status_code == 422
    assert "kWh" in bad.json()["detail"]
    saved = client.post("/api/v1/companies/me/metrics", json=full_metrics(period_id, recycled=12000))
    assert saved.status_code == 200
    assessment = client.post("/api/v1/assessments", json={"reporting_period_id": period_id}).json()
    scored = client.post(f"/api/v1/assessments/{assessment['id']}/calculate")
    assert scored.status_code == 200, scored.text
    body = scored.json()
    assert any(flag["severity"] == "high" for flag in body["flags"])
    assert "fraud" not in " ".join(flag["reason"] for flag in body["flags"]).lower()
    review = client.post(f"/api/v1/assessments/{assessment['id']}/request-review")
    assert review.status_code == 200
    denied = client.get("/api/v1/reviewer/queue")
    assert denied.status_code == 403

    client.post("/api/v1/auth/logout")
    register(client, "sme2@example.com", name="Other")
    client.post("/api/v1/companies", json=company_body(name="Other Works"))
    foreign = client.get("/api/v1/documents")
    assert foreign.status_code == 200
    assert foreign.json()["documents"] == []


def test_end_to_end_review_credential_and_match(client):
    register(client, "owner@example.com", name="Owner")
    client.post("/api/v1/companies", json=company_body())
    period_id = client.post("/api/v1/companies/me/periods", json={"label": "FY 2025-26", "baseline_year": 2025}).json()["id"]
    assert client.post("/api/v1/companies/me/metrics", json=full_metrics(period_id)).status_code == 200
    upload = client.post(
        "/api/v1/documents",
        files={"file": ("bill.csv", b"field,value,unit,period\nelectricity_kwh,100000,kWh,2025-04\n", "text/csv")},
        data={"reporting_period_id": period_id},
    )
    assert upload.status_code == 200, upload.text
    document_id = upload.json()["id"]
    extracted = client.post(f"/api/v1/documents/{document_id}/extract")
    assert extracted.status_code == 200, extracted.text
    assert extracted.json()["extraction_mode"] == "deterministic_demo"
    field_id = extracted.json()["fields"][0]["id"]
    confirmed = client.post(
        f"/api/v1/documents/{document_id}/confirm",
        json={"reporting_period_id": period_id, "fields": [{"field_id": field_id, "value": 100000, "unit": "kWh"}]},
    )
    assert confirmed.json()["results"][0]["applied"] is False
    bad_file = client.post("/api/v1/documents", files={"file": ("notes.exe", b"hello", "application/octet-stream")})
    assert bad_file.status_code == 415

    assessment_id = client.post("/api/v1/assessments", json={"reporting_period_id": period_id}).json()["id"]
    first = client.post(f"/api/v1/assessments/{assessment_id}/calculate").json()
    second = client.post(f"/api/v1/assessments/{assessment_id}/calculate").json()
    assert first["overall_score"] == second["overall_score"]
    assert first["overall_score"] is not None
    assert client.post(f"/api/v1/assessments/{assessment_id}/request-review").status_code == 200
    own = client.post("/api/v1/credentials/" + assessment_id + "/issue")
    assert own.status_code == 403

    with SessionLocal() as db:
        reviewer = User(name="Reviewer", email="reviewer@example.com", password_hash=hash_password("test-pass-123"), role="reviewer")
        db.add(reviewer)
        db.commit()

    client.post("/api/v1/auth/logout")
    assert client.post("/api/v1/auth/login", json={"email": "reviewer@example.com", "password": "test-pass-123"}).status_code == 200
    queue = client.get("/api/v1/reviewer/queue").json()["cases"]
    assert len(queue) == 1
    empty = client.post(f"/api/v1/reviewer/cases/{queue[0]['id']}/decision", json={"decision": "approve", "comment": "no"})
    assert empty.status_code == 422
    decided = client.post(
        f"/api/v1/reviewer/cases/{queue[0]['id']}/decision",
        json={"decision": "approve", "comment": "Bills and metrics are consistent enough for this prototype."},
    )
    assert decided.status_code == 200, decided.text
    credential = decided.json()["credential"]
    assert credential["status"] == "anchored"
    assert credential["adapter"] == "simulated"
    assert credential["is_public_chain"] is False
    assert credential["tx_hash"].startswith("sim:")

    again = client.post(f"/api/v1/credentials/{assessment_id}/issue")
    assert again.json()["tx_hash"] == credential["tx_hash"]
    client.post("/api/v1/auth/logout")
    public = client.get(f"/api/v1/credentials/{credential['credential_id']}/verify")
    assert public.status_code == 200
    assert public.json()["integrity"] == "match"
    assert "private@example.com" not in public.text
    assert "does not prove" in public.json()["limitation"]

    register(client, "investor@example.com", role="investor", name="Investor")
    client.post(
        "/api/v1/investor/profile",
        json={
            "organization_name": "Test Fund",
            "investor_type": "Fund",
            "sectors": ["Agriculture"],
            "geographies": ["India"],
            "min_ticket": 1000000,
            "max_ticket": 2000000,
            "currency": "INR",
            "impact_themes": ["energy efficiency"],
            "min_esg_score": 10,
            "min_verification": "any",
        },
    )
    none = client.get("/api/v1/investor/matches")
    assert none.json()["matches"] == []
    client.post(
        "/api/v1/investor/profile",
        json={
            "organization_name": "Test Fund",
            "investor_type": "Fund",
            "sectors": ["Manufacturing"],
            "geographies": ["India"],
            "min_ticket": 1000000,
            "max_ticket": 20000000,
            "currency": "INR",
            "impact_themes": ["energy efficiency"],
            "min_esg_score": None,
            "min_verification": "any",
        },
    )
    matches = client.get("/api/v1/investor/matches").json()["matches"]
    assert matches
    assert matches[0]["breakdown"]
    assert "not investment advice" in matches[0]["disclaimer"].lower()
    assert matches[0]["contact"] is None

    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/login", json={"email": "reviewer@example.com", "password": "test-pass-123"})
    with SessionLocal() as db:
        row = db.query(Credential).filter(Credential.credential_id == credential["credential_id"]).one()
        tampered = dict(row.manifest_json)
        tampered["overall_score"] = 1
        row.manifest_json = tampered
        db.commit()
        assert manifest_hash(tampered) != row.manifest_hash
    mismatched = client.get(f"/api/v1/credentials/{credential['credential_id']}/verify")
    assert mismatched.json()["integrity"] == "mismatch"
    with SessionLocal() as db:
        row = db.query(Credential).filter(Credential.credential_id == credential["credential_id"]).one()
        restored = dict(row.manifest_json)
        restored["overall_score"] = public.json()["overall_score"]
        row.manifest_json = restored
        db.commit()
    revoked = client.post(
        f"/api/v1/credentials/{credential['credential_id']}/revoke",
        json={"reason": "Demo revocation after a corrected filing."},
    )
    assert revoked.status_code == 200
    assert revoked.json()["status"] == "revoked"


def test_partner_network_and_eco_tokens(client):
    register(client, "partner1@example.com", role="partner", name="Partner One")
    created = client.post(
        "/api/v1/partner/profile",
        json={
            "name": "SolarBridge Partners",
            "description": "Industrial solar and energy audits",
            "category": "Renewable Energy Providers",
            "services": ["Rooftop Solar"],
            "expertise": ["Manufacturing"],
            "location": "Pune, India",
            "contact_email": "partner1@example.com",
            "is_available": True,
        },
    )
    assert created.status_code == 200
    partner_id = created.json()["profile"]["id"]
    assert created.json()["profile"]["verification_status"] == "pending"

    with SessionLocal() as db:
        db.add(User(name="Admin One", email="admin1@example.com", password_hash=hash_password("test-pass-123"), role="admin"))
        db.commit()
    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/login", json={"email": "admin1@example.com", "password": "test-pass-123"})
    verified = client.patch(
        f"/api/v1/admin/partners/{partner_id}/verify",
        json={"verification_status": "verified", "verification_note": "Checked documents."},
    )
    assert verified.status_code == 200
    assert verified.json()["partner"]["verification_status"] == "verified"

    register(client, "sme2@example.com", role="sme", name="SME Two")
    company = client.post(
        "/api/v1/companies",
        json={"name": "Pune Gears Ltd", "sector": "Manufacturing", "country": "India", "city": "Pune"},
    )
    assert company.status_code == 200
    rec = client.get("/api/v1/partners/recommended")
    assert rec.status_code == 200
    assert any(m["partner"]["id"] == partner_id for m in rec.json()["matches"])

    req = client.post(
        "/api/v1/partners/requests",
        json={"partner_id": partner_id, "requirements": "Need 200kW rooftop solar assessment."},
    )
    assert req.status_code == 200
    req_id = req.json()["id"]

    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/login", json={"email": "partner1@example.com", "password": "test-pass-123"})
    acc = client.patch(
        f"/api/v1/partner/requests/{req_id}",
        json={"status": "accepted", "proposal_note": "Happy to help with a site audit."},
    )
    assert acc.status_code == 200
    assert acc.json()["status"] == "accepted"

    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/login", json={"email": "sme2@example.com", "password": "test-pass-123"})
    eco = client.get("/api/v1/eco/dashboard").json()
    assert eco["balance"] == 40
    assert eco["total_earned"] == 40
    assert eco["transactions"][0]["tx_hash"].startswith("sim:eco:")


def test_eco_token_enhancement_workflow(client):
    with SessionLocal() as db:
        db.add(User(name="Admin Eco", email="admineco@example.com", password_hash=hash_password("test-pass-123"), role="admin"))
        db.commit()

    register(client, "ecosme@example.com", role="sme", name="Eco SME")
    comp = client.post(
        "/api/v1/companies",
        json={"name": "Verdant Textiles", "sector": "Manufacturing", "country": "India", "city": "Pune"},
    )
    assert comp.status_code == 200

    # AI analytics recommendations must never directly modify balance
    analytics_before = client.get("/api/v1/eco/analytics")
    assert analytics_before.status_code == 200
    assert analytics_before.json()["wallet"]["balance"] == 0
    assert len(analytics_before.json()["ai_recommendations"]) >= 1

    # Submit verified activity claim -> pending, balance still 0
    claim = client.post(
        "/api/v1/eco/rewards/claim",
        json={"activity_key": "carbon_reduction_verified", "evidence_ref": "METER-2026-01", "note": "Reduced 12% kWh"},
    )
    assert claim.status_code == 200
    act_id = claim.json()["activity"]["id"]
    assert claim.json()["activity"]["verification_status"] == "pending"
    assert client.get("/api/v1/eco/wallet").json()["wallet"]["balance"] == 0
    assert client.get("/api/v1/eco/wallet").json()["wallet"]["pending_rewards"] == 100

    # Duplicate claim is rejected
    dup = client.post(
        "/api/v1/eco/rewards/claim",
        json={"activity_key": "carbon_reduction_verified", "evidence_ref": "METER-2026-01", "note": "Duplicate"},
    )
    assert dup.status_code == 400

    # Unauthorized SME cannot access admin ECO overview
    assert client.get("/api/v1/admin/eco/overview").status_code == 403

    # Admin approves claim -> SME receives 100 ECO
    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/login", json={"email": "admineco@example.com", "password": "test-pass-123"})
    approved = client.post(f"/api/v1/admin/eco/activities/{act_id}/review", json={"decision": "approve", "note": "Verified"})
    assert approved.status_code == 200
    assert approved.json()["activity"]["verification_status"] == "approved"
    assert approved.json()["activity"]["tx_hash"].startswith("sim:eco:")

    # SME checks wallet, cannot redeem more than available, and can redeem eligible 30 ECO item
    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/login", json={"email": "ecosme@example.com", "password": "test-pass-123"})
    wallet = client.get("/api/v1/eco/wallet").json()["wallet"]
    assert wallet["balance"] == 100
    assert wallet["total_earned"] == 100

    red_list = client.get("/api/v1/eco/redemptions").json()["catalog"]
    cheap = next(u for u in red_list if u["cost_tokens"] == 30)
    ok_redeem = client.post("/api/v1/eco/redeem", json={"utility_id": cheap["id"]})
    assert ok_redeem.status_code == 200
    assert ok_redeem.json()["summary"]["balance"] == 70
    assert ok_redeem.json()["summary"]["total_redeemed"] == 30

    # Insufficient balance redemption fails without deducting tokens
    expensive = next(u for u in red_list if u["cost_tokens"] == 75)
    fail_redeem = client.post("/api/v1/eco/redeem", json={"utility_id": expensive["id"]})
    assert fail_redeem.status_code == 400
    assert client.get("/api/v1/eco/wallet").json()["wallet"]["balance"] == 70


def test_multi_role_auth_and_password_reset(client):
    # 1. Admin registration is blocked publicly
    admin_reg = client.post(
        "/api/v1/auth/register",
        json={"name": "Bad Admin", "email": "badadmin@example.com", "password": "Password123!", "role": "admin"},
    )
    assert admin_reg.status_code == 422

    # 2. Auditor registration requires admin approval before login
    aud_reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Auditor One",
            "email": "aud1@example.com",
            "password": "Password123!",
            "role": "reviewer",
            "organization": "GreenAudit LLP",
            "qualifications": "ISO 14001 Lead Auditor",
        },
    )
    assert aud_reg.status_code == 200
    assert aud_reg.json()["approval_required"] is True
    assert aud_reg.json()["status"] == "pending_approval"

    aud_login = client.post(
        "/api/v1/auth/login",
        json={"email": "aud1@example.com", "password": "Password123!", "expected_role": "reviewer"},
    )
    assert aud_login.status_code == 403

    # 3. SME registration with company onboarding + role mismatch guard
    sme_reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Sme Founder",
            "email": "founder@example.com",
            "password": "Password123!",
            "role": "sme",
            "company_name": "EcoForge Pvt Ltd",
            "industry": "Manufacturing",
            "location": "Pune, India",
            "company_size": "11-50",
        },
    )
    assert sme_reg.status_code == 200
    assert client.get("/api/v1/companies/me").json()["name"] == "EcoForge Pvt Ltd"

    client.post("/api/v1/auth/logout")
    mismatch = client.post(
        "/api/v1/auth/login",
        json={"email": "founder@example.com", "password": "Password123!", "expected_role": "investor"},
    )
    assert mismatch.status_code == 403

    # 4. Forgot password & reset password flow
    forgot = client.post("/api/v1/auth/forgot-password", json={"email": "founder@example.com"})
    assert forgot.status_code == 200
    token = forgot.json()["dev_reset_token"]
    assert token

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "NewPassword123!"},
    )
    assert reset.status_code == 200

    old_login = client.post("/api/v1/auth/login", json={"email": "founder@example.com", "password": "Password123!"})
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "founder@example.com", "password": "NewPassword123!", "expected_role": "sme", "remember_me": True},
    )
    assert new_login.status_code == 200
    assert new_login.json()["role"] == "sme"



