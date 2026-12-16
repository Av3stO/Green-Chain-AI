from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.models import (
    Assessment,
    BlogPost,
    Company,
    CompanyMember,
    Document,
    EcoRewardActivity,
    FinanceOpportunity,
    InvestorProfile,
    PartnerProfile,
    PartnershipRequest,
    ReportingPeriod,
    SustainabilityMetric,
    User,
    VerificationCase,
)
from app.services.assessment_flow import calculate_assessment
from app.services.credentials import issue_for_assessment
from app.services.eco_tokens import award_eco_tokens, ensure_eco_defaults
from app.services.units import normalize

DEMO_USERS = [
    ("Asha Kulkarni", "sme@greenchain.demo", "sme"),
    ("Rohan Mehta", "reviewer@greenchain.demo", "reviewer"),
    ("Leela Iyer", "investor@greenchain.demo", "investor"),
    ("Vikram Deshmukh", "partner@greenchain.demo", "partner"),
    ("Platform Admin", "admin@greenchain.demo", "admin"),
]


def seed_demo(db: Session) -> None:
    if db.query(User).filter(User.email == "sme@greenchain.demo").one_or_none():
        _seed_partners_and_eco(db)
        return
    users = {}
    for name, email, role in DEMO_USERS:
        user = User(name=name, email=email, password_hash=hash_password(settings.demo_password), role=role)
        db.add(user)
        db.flush()
        users[role] = user

    abc = Company(
        owner_user_id=users["sme"].id,
        name="ABC Sustainable Manufacturing Pvt. Ltd.",
        sector="Manufacturing",
        country="India",
        state="Maharashtra",
        city="Pune",
        employee_band="51-200",
        website="https://example.com/abc-demo",
        description="Fictional demonstration manufacturer used to walk through the GreenChain assessment.",
        year_established=2008,
        contact_name="Asha Kulkarni",
        contact_email="sme@greenchain.demo",
        contact_phone="",
        visibility="investors",
        passport_enabled=True,
        targets_defined=True,
        target_description="Reduce electricity use 15% by 2028 against the 2025-26 baseline.",
        project_title="Boiler and compressed-air efficiency project",
        project_description="Replace leaking compressed-air lines and add metering on the main production hall.",
        expected_outcome="Lower purchased electricity for the same output. The reduction will be measured from the utility bills already used in this assessment.",
        funding_need_min=2_500_000,
        funding_need_max=15_000_000,
        funding_currency="INR",
        impact_themes=["energy efficiency", "waste circularity"],
        is_demo=True,
    )
    db.add(abc)
    db.flush()
    db.add(CompanyMember(company_id=abc.id, user_id=users["sme"].id, permission="owner"))
    abc_period = ReportingPeriod(
        company_id=abc.id,
        label="FY 2025-26",
        start_date=None,
        end_date=None,
        baseline_year=2025,
    )
    db.add(abc_period)
    db.flush()
    _store_sample(
        db,
        abc,
        abc_period.id,
        users["sme"].id,
        "sample-electricity-bill.pdf",
        "application/pdf",
        _pdf(
            [
                "GreenChain sample document. Synthetic, not a real utility bill.",
                "Document type: electricity bill",
                "Supplier: Demo Power Distribution",
                "Period: 2025-04",
                "Electricity consumption: 186000 kWh",
                "Renewable electricity percentage: 28 %",
            ]
        ),
    )
    _store_sample(
        db,
        abc,
        abc_period.id,
        users["sme"].id,
        "sample-water-report.pdf",
        "application/pdf",
        _pdf(
            [
                "GreenChain sample document. Synthetic, not a real water report.",
                "Period: 2025-04",
                "Water withdrawal: 2400 m3",
            ]
        ),
    )
    _store_sample(
        db,
        abc,
        abc_period.id,
        users["sme"].id,
        "sample-waste-report.pdf",
        "application/pdf",
        _pdf(
            [
                "GreenChain sample document. Synthetic, not a real waste report.",
                "Period: 2025-04",
                "Total waste: 18000 kg",
                "Recycled waste: 19000 kg",
            ]
        ),
    )

    harbour_owner = User(
        name="Harbour Demo Owner",
        email="harbour@greenchain.demo",
        password_hash=hash_password(settings.demo_password),
        role="sme",
    )
    db.add(harbour_owner)
    db.flush()
    harbour = Company(
        owner_user_id=harbour_owner.id,
        name="Harbour Textiles Demo Pvt. Ltd.",
        sector="Textiles",
        country="India",
        state="Karnataka",
        city="Bengaluru",
        employee_band="51-200",
        description="Fictional textile unit with a completed demo credential so investor matching is visible before ABC is reviewed.",
        visibility="investors",
        passport_enabled=True,
        targets_defined=True,
        target_description="Cut dyeing electricity intensity by 10% by 2027.",
        project_title="Dye-house heat recovery",
        project_description="Recover heat from the dye-house effluent loop.",
        expected_outcome="Less purchased electricity per metre of finished fabric, tracked on the monthly bill.",
        funding_need_min=8_000_000,
        funding_need_max=20_000_000,
        funding_currency="INR",
        impact_themes=["energy efficiency"],
        is_demo=True,
        contact_name="Demo Desk",
        contact_email="harbour@greenchain.demo",
    )
    db.add(harbour)
    db.flush()
    period = ReportingPeriod(company_id=harbour.id, label="FY 2025-26", baseline_year=2025)
    db.add(period)
    db.flush()
    values = {
        "electricity_kwh": (120000, "kWh"),
        "renewable_electricity_pct": (55, "%"),
        "scope1_tco2e": (20, "tCO2e"),
        "scope2_tco2e": (40, "tCO2e"),
        "water_m3": (1500, "m3"),
        "waste_total_kg": (10000, "kg"),
        "waste_recycled_kg": (7000, "kg"),
        "safety_training_pct": (92, "%"),
        "has_workforce_policy": (None, "yes"),
        "has_grievance_process": (None, "yes"),
        "has_sustainability_policy": (None, "yes"),
        "has_compliance_process": (None, "yes"),
        "has_esg_oversight": (None, "yes"),
    }
    for key, (value, unit_or_text) in values.items():
        if key.startswith("has_"):
            normalized = normalize(key, None, "", unit_or_text, False)
        else:
            normalized = normalize(key, value, unit_or_text, "", False)
        db.add(
            SustainabilityMetric(
                company_id=harbour.id,
                reporting_period_id=period.id,
                metric_key=key,
                source_type="self-reported",
                confirmation_status="confirmed",
                entered_by=harbour_owner.id,
                **normalized,
            )
        )
    from app.models import Assessment

    assessment = Assessment(company_id=harbour.id, reporting_period_id=period.id, status="draft")
    db.add(assessment)
    db.flush()
    calculate_assessment(db, assessment, harbour)
    case = VerificationCase(assessment_id=assessment.id, reviewer_id=users["reviewer"].id, status="approved", reviewer_comment="Demo approval for the seeded textile profile.")
    assessment.status = "approved"
    db.add(case)
    db.flush()
    issue_for_assessment(db, assessment, harbour, case)

    db.add(
        InvestorProfile(
            user_id=users["investor"].id,
            organization_name="Green Horizon Capital",
            investor_type="Impact fund",
            sectors=["Manufacturing", "Textiles"],
            geographies=["India"],
            min_ticket=5_000_000,
            max_ticket=50_000_000,
            currency="INR",
            impact_themes=["energy efficiency", "waste circularity"],
            min_esg_score=40,
            min_verification="any",
            is_demo=True,
        )
    )
    opportunities = [
        FinanceOpportunity(
            provider="Demo State Finance Desk",
            opportunity_type="green loan",
            title="Demo green process loan",
            summary="Seeded sample for manufacturing process efficiency. Not a live offer.",
            sectors=["Manufacturing"],
            geographies=["India"],
            min_amount=2_000_000,
            max_amount=20_000_000,
            currency="INR",
            requirements=["Utility bills for one year", "Reviewer-approved assessment"],
            min_verification="approved",
            source_note="Demo opportunity. Not a live financial product and not an eligibility decision.",
            is_demo=True,
        ),
        FinanceOpportunity(
            provider="Demo Industry Association",
            opportunity_type="grant",
            title="Demo circularity grant",
            summary="Seeded sample grant record for waste and energy projects.",
            sectors=["Manufacturing", "Textiles"],
            geographies=["India"],
            min_amount=500_000,
            max_amount=5_000_000,
            currency="INR",
            requirements=["Project description", "Baseline resource data"],
            min_verification="any",
            source_note="Demo opportunity. No interest rate, contact, or application window is claimed.",
            is_demo=True,
        ),
        FinanceOpportunity(
            provider="Demo Agri Window",
            opportunity_type="impact investment",
            title="Demo agriculture transition note",
            summary="Seeded record outside the manufacturing and textile pilot, used to show hard filters.",
            sectors=["Agriculture"],
            geographies=["India"],
            min_amount=1_000_000,
            max_amount=10_000_000,
            currency="INR",
            requirements=["Farm-level production records"],
            min_verification="any",
            source_note="Demo opportunity.",
            is_demo=True,
        ),
    ]
    db.add_all(opportunities)
    _seed_partners_and_eco(db)


def _seed_partners_and_eco(db: Session) -> None:
    ensure_eco_defaults(db)
    partner_user = db.query(User).filter(User.email == "partner@greenchain.demo").one_or_none()
    if partner_user is None:
        partner_user = User(
            name="Vikram Deshmukh",
            email="partner@greenchain.demo",
            password_hash=hash_password(settings.demo_password),
            role="partner",
        )
        db.add(partner_user)
        db.flush()

    if db.query(PartnerProfile).count() == 0:
        partners = [
            PartnerProfile(
                user_id=partner_user.id,
                name="SunGrid Industrial Solar Pvt. Ltd.",
                logo_text="SG",
                description="Rooftop solar PPA and compressed-air energy efficiency partner for Indian manufacturing SMEs.",
                category="Renewable Energy Providers",
                services=["Rooftop Solar PPA", "Power Factor Correction", "Energy Metering"],
                expertise=["Manufacturing", "Textiles", "Cold Storage"],
                location="Pune, Maharashtra, India",
                contact_email="partner@greenchain.demo",
                website="https://example.com/sungrid-demo",
                opportunities=["Zero-capex rooftop solar pilot", "Sub-metering installation"],
                is_available=True,
                verification_status="verified",
                verification_note="Demo verified partner profile.",
                is_demo=True,
            ),
            PartnerProfile(
                name="CircularFlow Waste Solutions",
                logo_text="CF",
                description="Industrial waste segregation, metal/polymer recycling, and circularity tracking.",
                category="Waste Management Organizations",
                services=["Industrial Waste Audit", "Closed-Loop Polymer Recovery", "Hazardous Waste Compliance"],
                expertise=["Manufacturing", "Packaging", "Food Processing"],
                location="Mumbai & Pune, India",
                contact_email="circular-demo@example.com",
                opportunities=["90-day waste diversion sprint"],
                is_available=True,
                verification_status="verified",
                verification_note="Demo verified partner profile.",
                is_demo=True,
            ),
            PartnerProfile(
                name="EcoAdvisory ESG Consultants",
                logo_text="EA",
                description="GHG Protocol Scope 1 & 2 inventory setup and CSRD/BRSR readiness advisory for SMEs.",
                category="Sustainability Consultants",
                services=["GHG Inventory", "Water Efficiency Audit", "ESG Policy Drafting"],
                expertise=["Manufacturing", "Textiles", "Logistics"],
                location="Bengaluru, India",
                contact_email="advisory-demo@example.com",
                opportunities=["SME Baseline ESG Bootcamp"],
                is_available=True,
                verification_status="verified",
                verification_note="Demo verified partner profile.",
                is_demo=True,
            ),
            PartnerProfile(
                name="VeriGreen Environmental Auditors",
                logo_text="VG",
                description="Pre-certification evidence review and third-party environmental compliance verification.",
                category="Environmental Auditors",
                services=["Pre-Audit Evidence Check", "ISO 14001 Gap Analysis", "Utility Bill Verification"],
                expertise=["Manufacturing", "Chemicals", "Textiles"],
                location="Delhi NCR, India",
                contact_email="audit-demo@example.com",
                opportunities=["Express Evidence Readiness Check"],
                is_available=True,
                verification_status="verified",
                verification_note="Demo verified partner profile.",
                is_demo=True,
            ),
            PartnerProfile(
                name="Sahyadri Clean Energy NGO",
                logo_text="SC",
                description="Non-profit supporting MSME decarbonization workshops and worker safety training.",
                category="NGOs and Sustainability Organizations",
                services=["Worker Safety Training", "MSME Green Transition Grants Guidance"],
                expertise=["MSMEs", "Rural Manufacturing"],
                location="Pune, India",
                contact_email="ngo-demo@example.com",
                opportunities=["Free Safety & ESG Cohort"],
                is_available=True,
                verification_status="verified",
                verification_note="Demo verified partner profile.",
                is_demo=True,
            ),
            PartnerProfile(
                name="GreenTech IoT Sensors (Pending Review)",
                logo_text="GT",
                description="Smart sub-metering hardware provider awaiting administrator verification.",
                category="Green Technology Providers",
                services=["Smart Energy Meters", "Water Flow Sensors"],
                expertise=["Manufacturing"],
                location="Hyderabad, India",
                contact_email="iot-demo@example.com",
                opportunities=["Pilot meter kit"],
                is_available=True,
                verification_status="pending",
                verification_note="",
                is_demo=True,
            ),
        ]
        db.add_all(partners)
        db.flush()

    abc = db.query(Company).filter(Company.name == "ABC Sustainable Manufacturing Pvt. Ltd.").one_or_none()
    if abc:
        award_eco_tokens(
            db,
            abc.id,
            "evidence_uploaded",
            "seed:sample-bills",
            "Initial demo utility bills uploaded",
            verified=True,
        )
        award_eco_tokens(
            db,
            abc.id,
            "assessment_completed",
            "seed:fy25-26",
            "Initial FY 2025-26 ESG assessment calculated",
            verified=True,
        )

    _seed_expanded_demo_ecosystem(db)

    if db.query(BlogPost).count() == 0:
        posts = [
            BlogPost(
                slug="deterministic-esg-scoring-for-smes",
                title="Why Deterministic ESG Scoring Matters More Than Black-Box AI Scores",
                excerpt="How separating AI document extraction from rule-based ESG calculations prevents hallucinated ratings and builds lender trust.",
                content=(
                    "Small and medium-sized enterprises often struggle to turn utility bills and spreadsheets into credible sustainability metrics. "
                    "While large language models excel at reading messy PDFs and summarizing gaps, they should never invent numeric ESG scores.\n\n"
                    "GreenChain AI uses a strict separation of concerns: AI assists with extracting fields and explaining recommendations, while deterministic, versioned Python rules normalize units (kWh to MWh, litres, tCO2e) and calculate Environmental (50%), Social (25%), and Governance (25%) scores.\n\n"
                    "Missing metrics are never silently treated as zero—instead, Data Completeness and Evidence Coverage are surfaced alongside performance so reviewers and impact investors see the exact basis of every number."
                ),
                category="ESG Methodology",
                author_name="Asha Kulkarni & Engineering Team",
                read_minutes=4,
                is_demo=True,
            ),
            BlogPost(
                slug="from-utility-bills-to-sustainability-passport",
                title="From Monthly Utility Bills to a Verifiable Sustainability Passport",
                excerpt="A step-by-step walkthrough of how SMEs prepare evidence, pass human verification, and anchor a tamper-evident credential.",
                content=(
                    "Securing green finance requires more than self-declared claims. Lenders and impact investors need traceable evidence.\n\n"
                    "1. Upload supporting documents (electricity bills, water reports, waste manifests) into private off-chain storage.\n"
                    "2. Review AI-extracted values and confirm units before they enter your assessment.\n"
                    "3. Submit your assessment for human reviewer verification.\n"
                    "4. Once approved, GreenChain computes a canonical SHA-256 manifest hash and anchors only the credential ID and hash—keeping sensitive documents completely private.\n\n"
                    "Any recipient can verify the Sustainability Passport link to confirm the record has not been altered since anchoring."
                ),
                category="Verification & Trust",
                author_name="Rohan Mehta, Lead Reviewer",
                read_minutes=5,
                is_demo=True,
            ),
            BlogPost(
                slug="green-partnership-network-closing-esg-gaps",
                title="Closing SME Decarbonization Gaps Through the Green Partnership Network",
                excerpt="How gap-aware partner matching connects manufacturers with rooftop solar providers, waste circularity experts, and ESG auditors.",
                content=(
                    "Knowing your ESG score is only half the journey—the next question every SME asks is: 'Who can help us fix our highest-priority gaps?'\n\n"
                    "GreenChain AI's Green Partnership Network analyzes your assessment gaps (such as low renewable electricity share or unmeasured waste diversion) and recommends verified Renewable Energy Providers, Sustainability Consultants, Environmental Auditors, and Waste Management Organizations in your region.\n\n"
                    "Every partner goes through administrator verification before appearing as a verified ecosystem partner."
                ),
                category="Ecosystem & Partners",
                author_name="Vikram Deshmukh",
                read_minutes=3,
                is_demo=True,
            ),
            BlogPost(
                slug="eco-token-engagement-without-crypto-speculation",
                title="Designing ECO Token Incentives Without Cryptocurrency Speculation",
                excerpt="How non-tradable, rule-gated ECO tokens reward verified sustainability milestones without exposing SMEs to token price volatility.",
                content=(
                    "Sustainability platforms often fail when incentives feel detached from real-world verification. Conversely, speculative crypto tokens introduce regulatory and financial risk.\n\n"
                    "GreenChain AI's ECO Token Enhancement models a strictly non-tradable engagement credit: tokens have no monetary price and cannot be traded on exchanges. Instead, configurable rules reward verified actions—uploading evidence, completing assessments, passing human review, and collaborating with verified partners—while preventing duplicate claims."
                ),
                category="Product & Architecture",
                author_name="GreenChain Product Team",
                read_minutes=4,
                is_demo=True,
            ),
        ]
        db.add_all(posts)


def _store_sample(db: Session, company: Company, period_id: str, user_id: str, filename: str, mime: str, content: bytes) -> None:
    import hashlib

    digest = hashlib.sha256(content).hexdigest()
    document = Document(
        company_id=company.id,
        reporting_period_id=period_id,
        filename=filename,
        mime_type=mime,
        storage_key="",
        sha256_hash=digest,
        size_bytes=len(content),
        uploaded_by=user_id,
        document_type="other",
    )
    db.add(document)
    db.flush()
    folder = Path(settings.storage_dir) / company.id
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{document.id}.pdf"
    path.write_bytes(content)
    document.storage_key = str(path)


def _pdf(lines: list[str]) -> bytes:
    commands = ["BT", "/F1 11 Tf"]
    y_pos = 760
    for line in lines:
        safe = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        commands.append(f"1 0 0 1 48 {y_pos} Tm ({safe}) Tj")
        y_pos -= 18
    commands.append("ET")
    stream = "\n".join(commands).encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length " + str(len(stream)).encode("ascii") + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    output = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(output))
        output.extend(f"{index} 0 obj\n".encode("ascii"))
        output.extend(obj)
        output.extend(b"\nendobj\n")
    xref = len(output)
    output.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    output.extend(
        f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode("ascii")
    )
    return bytes(output)


def _seed_expanded_demo_ecosystem(db: Session) -> None:
    """Idempotently populate realistic fictional SMEs, partners, requests, opportunities, and ECO claims."""
    reviewer = db.query(User).filter(User.email == "reviewer@greenchain.demo").one_or_none()
    if reviewer is None:
        return

    extra_smes = [
        ("Sahyadri Agro Foods", "Food Processing", "Nashik", "51-200", 95000, 42, 18, 35, 1800, 9000, 6200, 88, "pending"),
        ("PackGreen Containers", "Packaging", "Pune", "11-50", 64000, 60, 12, 22, 920, 6000, 4800, 94, "approved"),
        ("Deccan Logistics Hub", "Logistics", "Nagpur", "201-500", 180000, 22, 65, 80, 2400, 14000, 5000, 79, "more_info_required"),
        ("Vindhya Solar Components", "Renewable Energy", "Indore", "51-200", 72000, 78, 8, 14, 700, 4500, 3900, 96, "approved"),
        ("Narmada Eco Construction", "Construction", "Bhopal", "51-200", 110000, 18, 44, 52, 3200, 18000, 6500, 72, "rejected"),
        ("Konkan Coastal Hospitality", "Hospitality", "Goa", "11-50", 48000, 48, 10, 19, 1100, 5000, 3400, 90, "pending"),
    ]
    for name, sector, city, band, kwh, ren, s1, s2, water, wt, wr, safety, case_status in extra_smes:
        if db.query(Company).filter(Company.name == name).one_or_none():
            continue
        email = f"{name.lower().replace(' ', '.')}@greenchain.demo"
        owner = db.query(User).filter(User.email == email).one_or_none()
        if owner is None:
            owner = User(name=f"{name} Desk", email=email, password_hash=hash_password(settings.demo_password), role="sme")
            db.add(owner)
            db.flush()
        comp = Company(
            owner_user_id=owner.id,
            name=name,
            sector=sector,
            country="India",
            city=city,
            employee_band=band,
            visibility="investors",
            passport_enabled=True,
            targets_defined=True,
            project_title=f"{sector} energy & waste circularity upgrade",
            project_description=f"Fictional demo sustainability project for {name}.",
            expected_outcome="Measurable reduction in grid intensity and waste landfilling.",
            funding_need_min=1_500_000,
            funding_need_max=10_000_000,
            funding_currency="INR",
            impact_themes=["energy efficiency", "waste circularity"],
            is_demo=True,
            contact_name=f"{name} Desk",
            contact_email=email,
        )
        db.add(comp)
        db.flush()
        period = ReportingPeriod(company_id=comp.id, label="FY 2025-26", baseline_year=2025)
        db.add(period)
        db.flush()
        vals = {
            "electricity_kwh": (kwh, "kWh"),
            "renewable_electricity_pct": (ren, "%"),
            "scope1_tco2e": (s1, "tCO2e"),
            "scope2_tco2e": (s2, "tCO2e"),
            "water_m3": (water, "m3"),
            "waste_total_kg": (wt, "kg"),
            "waste_recycled_kg": (wr, "kg"),
            "safety_training_pct": (safety, "%"),
            "has_workforce_policy": (None, "yes"),
            "has_grievance_process": (None, "yes"),
            "has_sustainability_policy": (None, "yes"),
            "has_compliance_process": (None, "yes"),
            "has_esg_oversight": (None, "yes"),
        }
        for key, (val, unit_or_text) in vals.items():
            norm = normalize(key, None, "", unit_or_text, False) if key.startswith("has_") else normalize(key, val, unit_or_text, "", False)
            db.add(
                SustainabilityMetric(
                    company_id=comp.id,
                    reporting_period_id=period.id,
                    metric_key=key,
                    source_type="self-reported",
                    confirmation_status="confirmed",
                    entered_by=owner.id,
                    **norm,
                )
            )
        assess = Assessment(company_id=comp.id, reporting_period_id=period.id, status="draft")
        db.add(assess)
        db.flush()
        calculate_assessment(db, assess, comp)
        assess.status = case_status if case_status != "pending" else "ready_for_review"
        case = VerificationCase(
            assessment_id=assess.id,
            reviewer_id=reviewer.id,
            status=case_status,
            reviewer_comment=f"Demo {case_status.replace('_', ' ')} status for {name}.",
        )
        db.add(case)
        db.flush()
        if case_status == "approved":
            issue_for_assessment(db, assess, comp, case)

    # Expand Green Partners to 10+ across all categories
    extra_partners = [
        ("Kaveri Water Stewardship", "KR", "Water Conservation", "Water audits & zero-liquid-discharge retrofits.", ["Water Audit", "Rainwater Harvesting"], ["Food Processing", "Textiles"], "Bengaluru, India", "verified"),
        ("GreenFin Advisory India", "GF", "Financial Institutions", "Green loan structuring and ESG-linked credit advisory.", ["Green Loan Advisory", "ESG Readiness"], ["Manufacturing", "Packaging"], "Mumbai, India", "verified"),
        ("TERI SME Climate Alliance", "TC", "NGOs and Sustainability Organizations", "Capacity building and SME decarbonization workshops.", ["Net-Zero Workshops", "ESG Training"], ["All Sectors"], "New Delhi, India", "verified"),
        ("IIT CleanTech Innovation Lab", "IC", "Research and Innovation Partners", "Industrial heat recovery & low-carbon materials R&D.", ["Heat Recovery Pilot", "Material Circularity"], ["Manufacturing", "Construction"], "Chennai, India", "verified"),
        ("CleanGrid Auditors LLP", "CG", "Environmental Auditors", "ISO 14001 & GHG inventory verification support.", ["GHG Assurance", "ISO 14001 Pre-Audit"], ["Logistics", "Manufacturing"], "Pune, India", "verified"),
        ("CircularPack Collective", "CP", "Waste Management Organizations", "Extended Producer Responsibility & packaging recovery.", ["EPR Compliance", "Plastic Recovery"], ["Packaging", "Food Processing"], "Ahmedabad, India", "pending"),
    ]
    for idx, (pname, init, cat, desc, svcs, exp, loc, vstat) in enumerate(extra_partners, start=1):
        if db.query(PartnerProfile).filter(PartnerProfile.name == pname).one_or_none():
            continue
        p_email = f"partner.demo{idx}@greenchain.demo"
        p_user = db.query(User).filter(User.email == p_email).one_or_none()
        if p_user is None:
            p_user = User(name=pname, email=p_email, password_hash=hash_password(settings.demo_password), role="partner")
            db.add(p_user)
            db.flush()
        db.add(
            PartnerProfile(
                user_id=p_user.id,
                name=pname,
                description=desc,
                category=cat,
                services=svcs,
                expertise=exp,
                location=loc,
                contact_email=p_email,
                opportunities=[svcs[0]],
                is_available=True,
                verification_status=vstat,
                verification_note="Demo partner record." if vstat == "verified" else "",
                is_demo=True,
            )
        )

    # Extra Finance Opportunities
    extra_opps = [
        ("Demo Clean Mobility Facility", "Demo Green NBFC", "green loan", ["Logistics", "Manufacturing"], "Indicative financing for EV fleet & warehouse solar."),
        ("Demo Agro & Water Resilience Grant", "Demo Rural Climate Fund", "grant", ["Agriculture", "Food Processing"], "Sample grant for drip irrigation and cold-chain solar."),
        ("Demo Packaging Circularity Credit", "Demo Industrial Bank", "sustainability-linked loan", ["Packaging", "Manufacturing"], "Sample SLL linked to verified recycled-content targets."),
    ]
    for title, provider, otype, sectors, summary in extra_opps:
        if db.query(FinanceOpportunity).filter(FinanceOpportunity.title == title).one_or_none() is None:
            db.add(
                FinanceOpportunity(
                    provider=provider,
                    opportunity_type=otype,
                    title=title,
                    summary=summary,
                    sectors=sectors,
                    geographies=["India"],
                    min_amount=1_000_000,
                    max_amount=15_000_000,
                    currency="INR",
                    requirements=["Verified Sustainability Passport", "Baseline ESG metrics"],
                    min_verification="any",
                    source_note="Demo opportunity. Not a live financial offer.",
                    is_demo=True,
                )
            )

    # Seed Partnership Requests for SunGrid Solar (/partner) & ABC Manufacturing (/sme)
    abc = db.query(Company).filter(Company.name == "ABC Sustainable Manufacturing Pvt. Ltd.").one_or_none()
    sungrid = db.query(PartnerProfile).filter(PartnerProfile.name == "SunGrid Solar Solutions").one_or_none()
    if abc and sungrid and db.query(PartnershipRequest).filter(PartnershipRequest.company_id == abc.id).count() == 0:
        db.add_all(
            [
                PartnershipRequest(
                    company_id=abc.id,
                    partner_id=sungrid.id,
                    requirements="Evaluating 150kW rooftop solar PPA for our Pune machining hall.",
                    proposal_note="Site survey available next week.",
                    status="in_discussion",
                ),
                PartnershipRequest(
                    company_id=abc.id,
                    partner_id=sungrid.id,
                    requirements="Requesting renewable energy certificate (REC) advisory for FY 2025-26.",
                    status="pending",
                ),
            ]
        )

    # Seed sample ECO Reward Activity claims (pending + approved) for ABC Manufacturing
    sme_user = db.query(User).filter(User.email == "sme@greenchain.demo").one_or_none()
    if abc and sme_user and db.query(EcoRewardActivity).filter(EcoRewardActivity.company_id == abc.id, EcoRewardActivity.evidence_ref == "DEMO-SOLAR-2026").one_or_none() is None:
        db.add(
            EcoRewardActivity(
                company_id=abc.id,
                user_id=sme_user.id,
                activity_key="renewable_energy_adopted",
                category="Sustainability Improvements",
                title="Renewable Energy Adoption",
                evidence_ref="DEMO-SOLAR-2026",
                note="Demo claim: 35% rooftop solar generation invoice awaiting admin verification.",
                verification_status="pending",
                reward_amount=150,
            )
        )
    db.flush()


def reset_demo_data(db: Session) -> None:
    """Re-ensure all idempotent demo records exist without touching real user accounts."""
    seed_demo(db)
    _seed_partners_and_eco(db)
    _seed_expanded_demo_ecosystem(db)
    db.flush()
