import hashlib
import uuid
from collections import defaultdict
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import (
    Assessment,
    Company,
    EcoRedemption,
    EcoRewardActivity,
    EcoRule,
    EcoTransaction,
    EcoUtility,
    EcoWallet,
)
from app.services.blockchain import SIMULATED_NETWORK
from app.services.platform import audit, notify

DEFAULT_ECO_RULES = [
    {
        "activity_key": "assessment_completed",
        "category": "Certification",
        "title": "Complete Sustainability Assessment",
        "description": "Awarded once per assessment when deterministic ESG & Readiness scores are calculated.",
        "reward_amount": 25,
        "max_per_period": 2,
        "eligibility_condition": "Deterministic ESG assessment calculated with verified metrics",
        "requires_verification": False,
        "enabled": True,
    },
    {
        "activity_key": "evidence_uploaded",
        "category": "Certification",
        "title": "Upload Supporting Evidence",
        "description": "Awarded when a valid utility bill, report, or CSV evidence file is stored with SHA-256 hash.",
        "reward_amount": 15,
        "max_per_period": 10,
        "eligibility_condition": "SHA-256 hashed evidence document stored",
        "requires_verification": False,
        "enabled": True,
    },
    {
        "activity_key": "milestone_verified",
        "category": "Certification",
        "title": "Human-Reviewed Sustainability Milestone",
        "description": "Awarded only after an authorized reviewer approves an assessment case.",
        "reward_amount": 60,
        "max_per_period": 4,
        "eligibility_condition": "Reviewer approval & credential verification",
        "requires_verification": True,
        "enabled": True,
    },
    {
        "activity_key": "carbon_reduction_verified",
        "category": "Sustainability Improvements",
        "title": "Verified Carbon & Energy Reduction",
        "description": "Awarded when verified utility or emissions data shows measurable reduction.",
        "reward_amount": 100,
        "max_per_period": 2,
        "eligibility_condition": "Reviewer/admin verification of Scope 1/2 or kWh reduction",
        "requires_verification": True,
        "enabled": True,
    },
    {
        "activity_key": "water_efficiency_verified",
        "category": "Sustainability Improvements",
        "title": "Verified Water & Waste Efficiency",
        "description": "Awarded for verified water conservation or circular recycling improvements.",
        "reward_amount": 50,
        "max_per_period": 2,
        "eligibility_condition": "Reviewer/admin verification of water/waste efficiency evidence",
        "requires_verification": True,
        "enabled": True,
    },
    {
        "activity_key": "renewable_energy_adopted",
        "category": "Sustainability Improvements",
        "title": "Renewable Energy Adoption",
        "description": "Awarded for verified rooftop solar or certified renewable electricity adoption.",
        "reward_amount": 150,
        "max_per_period": 2,
        "eligibility_condition": "Verified renewable electricity PPA, meter, or solar invoice",
        "requires_verification": True,
        "enabled": True,
    },
    {
        "activity_key": "partnership_approved",
        "category": "Green Partnership",
        "title": "Approved Green Partnership",
        "description": "Awarded when a verified partner accepts a sustainability collaboration request.",
        "reward_amount": 40,
        "max_per_period": 5,
        "eligibility_condition": "Verified Green Partner acceptance",
        "requires_verification": True,
        "enabled": True,
    },
    {
        "activity_key": "improvement_completed",
        "category": "Green Partnership",
        "title": "Completed Sustainability Improvement",
        "description": "Awarded when an approved partnership improvement action is marked completed.",
        "reward_amount": 50,
        "max_per_period": 5,
        "eligibility_condition": "Partner & SME confirmed completion",
        "requires_verification": True,
        "enabled": True,
    },
    {
        "activity_key": "records_updated",
        "category": "Continuous Engagement",
        "title": "Maintain Updated Sustainability Records",
        "description": "Awarded for keeping reporting period metrics and targets up to date.",
        "reward_amount": 20,
        "max_per_period": 6,
        "eligibility_condition": "Updated reporting period ESG metrics",
        "requires_verification": False,
        "enabled": True,
    },
]

DEFAULT_ECO_UTILITIES = [
    {
        "title": "ESG & Carbon Accounting Learning Hub",
        "description": "Unlock guided SME workshops on GHG Protocol, energy audits, and CSRD readiness.",
        "category": "Environmental Training",
        "cost_tokens": 30,
        "eligibility_requirement": "Any registered SME with >= 30 ECO",
        "stock_remaining": 100,
        "status": "demo_active",
    },
    {
        "title": "Partner Sustainability Service Fee Credit (Demo)",
        "description": "Simulated engagement voucher for fee discounts with verified Green Partners.",
        "category": "Sustainability Consulting",
        "cost_tokens": 75,
        "eligibility_requirement": "SME with >= 1 completed assessment",
        "stock_remaining": 25,
        "status": "demo_active",
    },
    {
        "title": "Priority Green Partnership Cohort Access",
        "description": "Early access to NGO & green-tech pilot cohorts and regional sustainability roundtables.",
        "category": "Partnership Benefits",
        "cost_tokens": 50,
        "eligibility_requirement": "SME with active Green Partnership",
        "stock_remaining": 40,
        "status": "proposed",
    },
    {
        "title": "Certification Readiness Pre-Audit Support",
        "description": "Simulated voucher for pre-submission ESG document readiness checklist review.",
        "category": "Certification Support",
        "cost_tokens": 40,
        "eligibility_requirement": "Any registered SME",
        "stock_remaining": 50,
        "status": "demo_active",
    },
]


def ensure_eco_defaults(db: Session) -> None:
    for item in DEFAULT_ECO_RULES:
        existing = db.query(EcoRule).filter(EcoRule.activity_key == item["activity_key"]).one_or_none()
        if existing is None:
            db.add(EcoRule(**item))
        else:
            if not existing.category:
                existing.category = item["category"]
            if not existing.eligibility_condition:
                existing.eligibility_condition = item["eligibility_condition"]
    if db.query(EcoUtility).count() == 0:
        for util in DEFAULT_ECO_UTILITIES:
            db.add(EcoUtility(**util, is_demo=True))
    db.flush()


def _sim_tx_hash(company_id: str, activity_key: str, unique_ref: str) -> str:
    raw = f"{company_id}:{activity_key}:{unique_ref}:{uuid.uuid4()}".encode()
    return "sim:eco:" + hashlib.sha256(raw).hexdigest()[:56]


def _sim_wallet_address(company_id: str) -> str:
    digest = hashlib.sha256(f"eco-wallet:{company_id}".encode()).hexdigest()[:38]
    return f"0xGC{digest}"


def sync_wallet(db: Session, company_id: str) -> EcoWallet:
    txs = db.query(EcoTransaction).filter(EcoTransaction.company_id == company_id).all()
    earned = sum(t.amount for t in txs if t.tx_type == "earn" and t.status == "confirmed")
    redeemed = sum(t.amount for t in txs if t.tx_type == "redeem" and t.status == "confirmed")
    pending = sum(
        a.reward_amount
        for a in db.query(EcoRewardActivity)
        .filter(
            EcoRewardActivity.company_id == company_id,
            EcoRewardActivity.verification_status == "pending",
        )
        .all()
    )
    wallet = db.query(EcoWallet).filter(EcoWallet.company_id == company_id).one_or_none()
    if wallet is None:
        wallet = EcoWallet(
            company_id=company_id,
            wallet_address=_sim_wallet_address(company_id),
            is_demo=settings.blockchain_mode == "simulated",
        )
        db.add(wallet)
    wallet.total_earned = earned
    wallet.total_redeemed = redeemed
    wallet.pending_rewards = pending
    wallet.balance = max(0, earned - redeemed)
    db.flush()
    return wallet


def award_eco_tokens(
    db: Session,
    company_id: str,
    activity_key: str,
    unique_ref: str,
    note: str,
    verified: bool = False,
    actor_user_id: str | None = None,
) -> dict | None:
    ensure_eco_defaults(db)
    rule = db.query(EcoRule).filter(EcoRule.activity_key == activity_key).one_or_none()
    if rule is None or not rule.enabled or rule.reward_amount <= 0:
        return None
    if rule.requires_verification and not verified:
        return None

    existing = (
        db.query(EcoTransaction)
        .filter(
            EcoTransaction.company_id == company_id,
            EcoTransaction.activity_key == activity_key,
            EcoTransaction.unique_ref == unique_ref,
        )
        .one_or_none()
    )
    if existing is not None:
        sync_wallet(db, company_id)
        return tx_out(existing)

    status = "confirmed" if settings.blockchain_mode == "simulated" else "pending"
    tx_hash = _sim_tx_hash(company_id, activity_key, unique_ref)
    row = EcoTransaction(
        company_id=company_id,
        activity_key=activity_key,
        unique_ref=unique_ref,
        tx_type="earn",
        amount=rule.reward_amount,
        status=status,
        tx_hash=tx_hash,
        network_label=SIMULATED_NETWORK if settings.blockchain_mode == "simulated" else f"RPC chain {settings.chain_id}",
        note=note,
        is_demo=True,
    )
    db.add(row)
    db.flush()

    company = db.get(Company, company_id)
    owner_id = actor_user_id or (company.owner_user_id if company else None)
    if owner_id:
        existing_act = (
            db.query(EcoRewardActivity)
            .filter(
                EcoRewardActivity.company_id == company_id,
                EcoRewardActivity.activity_key == activity_key,
                EcoRewardActivity.evidence_ref == unique_ref,
            )
            .one_or_none()
        )
        if existing_act is None:
            db.add(
                EcoRewardActivity(
                    company_id=company_id,
                    user_id=owner_id,
                    activity_key=activity_key,
                    category=rule.category or "Sustainability",
                    title=rule.title,
                    evidence_ref=unique_ref,
                    note=note,
                    verification_status="approved",
                    reward_amount=rule.reward_amount,
                    approved_by=actor_user_id,
                    approved_at=datetime.now(UTC),
                    tx_id=row.id,
                    tx_hash=tx_hash,
                )
            )
            db.flush()

    sync_wallet(db, company_id)
    audit(
        db,
        actor_user_id,
        "eco.award",
        "eco_transaction",
        row.id,
        {"activity_key": activity_key, "amount": row.amount, "status": row.status},
    )
    return tx_out(row)


def submit_reward_claim(
    db: Session,
    company_id: str,
    user_id: str,
    activity_key: str,
    evidence_ref: str,
    note: str,
) -> dict:
    ensure_eco_defaults(db)
    rule = db.query(EcoRule).filter(EcoRule.activity_key == activity_key).one_or_none()
    if rule is None or not rule.enabled:
        raise ValueError("Selected ECO reward rule is unavailable or disabled.")

    clean_ref = evidence_ref.strip()
    if len(clean_ref) < 3:
        raise ValueError("Please provide a valid activity or evidence reference.")

    dup = (
        db.query(EcoRewardActivity)
        .filter(
            EcoRewardActivity.company_id == company_id,
            EcoRewardActivity.activity_key == activity_key,
            EcoRewardActivity.evidence_ref == clean_ref,
        )
        .one_or_none()
    )
    if dup is not None:
        raise ValueError("A reward claim for this activity and evidence reference already exists.")

    if rule.max_per_period and rule.max_per_period > 0:
        count = (
            db.query(EcoRewardActivity)
            .filter(
                EcoRewardActivity.company_id == company_id,
                EcoRewardActivity.activity_key == activity_key,
                EcoRewardActivity.verification_status.in_(["pending", "approved"]),
            )
            .count()
        )
        if count >= rule.max_per_period:
            raise ValueError(f"Maximum limit ({rule.max_per_period}) reached for this reward activity.")

    act = EcoRewardActivity(
        company_id=company_id,
        user_id=user_id,
        activity_key=activity_key,
        category=rule.category or "Sustainability",
        title=rule.title,
        evidence_ref=clean_ref,
        note=note.strip(),
        verification_status="pending",
        reward_amount=rule.reward_amount,
    )
    db.add(act)
    db.flush()
    sync_wallet(db, company_id)
    audit(
        db,
        user_id,
        "eco.claim_submitted",
        "eco_reward_activity",
        act.id,
        {"activity_key": activity_key, "evidence_ref": clean_ref},
    )
    return activity_out(act)


def admin_review_reward_activity(
    db: Session,
    activity_id: str,
    decision: str,
    admin_user_id: str,
    note: str = "",
) -> dict:
    act = db.get(EcoRewardActivity, activity_id)
    if act is None:
        raise ValueError("Reward activity not found.")
    if decision not in {"approve", "reject", "suspend"}:
        raise ValueError("Decision must be approve, reject, or suspend.")

    if decision == "approve":
        if act.verification_status == "approved" and act.tx_id:
            return activity_out(act)
        tx_res = award_eco_tokens(
            db,
            act.company_id,
            act.activity_key,
            act.evidence_ref,
            note or act.note or f"Admin verified: {act.title}",
            verified=True,
            actor_user_id=admin_user_id,
        )
        act.verification_status = "approved"
        act.approved_by = admin_user_id
        act.approved_at = datetime.now(UTC)
        if tx_res:
            act.tx_id = tx_res["id"]
            act.tx_hash = tx_res["tx_hash"]
        notify(
            db,
            act.user_id,
            "eco_reward_approved",
            "ECO Reward Approved",
            f"Your {act.title} claim was verified (+{act.reward_amount} ECO).",
        )
    else:
        act.verification_status = "rejected" if decision == "reject" else "suspended"
        act.approved_by = admin_user_id
        act.approved_at = datetime.now(UTC)
        if note:
            act.note = note
        notify(
            db,
            act.user_id,
            "eco_reward_rejected",
            f"ECO Reward {act.verification_status.title()}",
            f"Your claim for {act.title} was marked {act.verification_status}.",
        )

    db.flush()
    sync_wallet(db, act.company_id)
    audit(
        db,
        admin_user_id,
        f"admin.eco_activity_{decision}",
        "eco_reward_activity",
        act.id,
        {"company_id": act.company_id, "decision": decision},
    )
    return activity_out(act)


def redeem_eco_utility(db: Session, company_id: str, utility_id: str, actor_user_id: str | None = None) -> dict:
    ensure_eco_defaults(db)
    util = db.get(EcoUtility, utility_id)
    if util is None:
        raise ValueError("Reward item not found.")
    if util.status == "disabled":
        raise ValueError("This reward item is currently unavailable.")
    if util.stock_remaining == 0:
        raise ValueError("This reward item is out of stock.")

    wallet = sync_wallet(db, company_id)
    if wallet.balance < util.cost_tokens:
        raise ValueError(f"Insufficient ECO balance ({wallet.balance} available, {util.cost_tokens} required).")

    ref = f"redeem:{utility_id}:{uuid.uuid4().hex[:12]}"
    tx_hash = _sim_tx_hash(company_id, "redeem", ref)
    row = EcoTransaction(
        company_id=company_id,
        activity_key=f"redeem:{util.category.lower().replace(' ', '_')}",
        unique_ref=ref,
        tx_type="redeem",
        amount=util.cost_tokens,
        status="confirmed" if settings.blockchain_mode == "simulated" else "pending",
        tx_hash=tx_hash,
        network_label=SIMULATED_NETWORK if settings.blockchain_mode == "simulated" else f"RPC chain {settings.chain_id}",
        note=f"Redeemed: {util.title}",
        is_demo=True,
    )
    db.add(row)
    db.flush()

    if util.stock_remaining > 0:
        util.stock_remaining -= 1

    company = db.get(Company, company_id)
    uid = actor_user_id or (company.owner_user_id if company else None)
    if uid:
        red = EcoRedemption(
            company_id=company_id,
            user_id=uid,
            utility_id=util.id,
            utility_title=util.title,
            category=util.category,
            cost_tokens=util.cost_tokens,
            status="confirmed",
            tx_id=row.id,
            voucher_code=f"GC-ECO-{uuid.uuid4().hex[:6].upper()}",
        )
        db.add(red)
        db.flush()

    sync_wallet(db, company_id)
    audit(
        db,
        actor_user_id,
        "eco.redeem",
        "eco_transaction",
        row.id,
        {"utility_id": util.id, "cost_tokens": util.cost_tokens},
    )
    return tx_out(row)


def ai_eco_recommendations(db: Session, company_id: str) -> list[dict]:
    """Read-only AI-style sustainability-to-ECO recommendations. Never modifies balances."""
    latest = (
        db.query(Assessment)
        .filter(Assessment.company_id == company_id)
        .order_by(Assessment.created_at.desc())
        .first()
    )
    recs: list[dict] = []
    if latest is None or (latest.environmental_score or 0) < 70:
        recs.append(
            {
                "activity_key": "carbon_reduction_verified",
                "title": "Submit verified energy & carbon reduction report",
                "reason": "Your Environmental score has headroom; verified kWh/emissions reduction qualifies for ECO rewards after reviewer approval.",
                "potential_reward": 100,
            }
        )
    if latest is None or (latest.evidence_coverage or 0) < 80:
        recs.append(
            {
                "activity_key": "evidence_uploaded",
                "title": "Upload SHA-256 verified utility bills & water logs",
                "reason": "Increasing evidence coverage strengthens ESG verification and unlocks evidence & milestone rewards.",
                "potential_reward": 15,
            }
        )
    recs.append(
        {
            "activity_key": "renewable_energy_adopted",
            "title": "Adopt solar or certified renewable electricity",
            "reason": "Connecting with a verified Renewable Energy Partner and submitting verified meter/PPA proof qualifies for renewable adoption rewards.",
            "potential_reward": 150,
        }
    )
    return recs


def eco_analytics(db: Session, company_id: str) -> dict:
    wallet = sync_wallet(db, company_id)
    txs = (
        db.query(EcoTransaction)
        .filter(EcoTransaction.company_id == company_id)
        .order_by(EcoTransaction.created_at.asc())
        .all()
    )
    monthly: dict[str, dict[str, int]] = defaultdict(lambda: {"earned": 0, "redeemed": 0})
    by_category: dict[str, int] = defaultdict(int)
    for t in txs:
        month_key = t.created_at.strftime("%Y-%m") if t.created_at else "2026-12"
        if t.tx_type == "earn" and t.status == "confirmed":
            monthly[month_key]["earned"] += t.amount
            by_category[t.activity_key] += t.amount
        elif t.tx_type == "redeem" and t.status == "confirmed":
            monthly[month_key]["redeemed"] += t.amount

    return {
        "wallet": wallet_out(wallet),
        "monthly_series": [{"month": m, **vals} for m, vals in sorted(monthly.items())],
        "earnings_by_activity": [{"activity_key": k, "amount": v} for k, v in by_category.items()],
        "ai_recommendations": ai_eco_recommendations(db, company_id),
    }


def eco_summary(db: Session, company_id: str) -> dict:
    ensure_eco_defaults(db)
    wallet = sync_wallet(db, company_id)
    txs = (
        db.query(EcoTransaction)
        .filter(EcoTransaction.company_id == company_id)
        .order_by(EcoTransaction.created_at.desc())
        .all()
    )
    activities = (
        db.query(EcoRewardActivity)
        .filter(EcoRewardActivity.company_id == company_id)
        .order_by(EcoRewardActivity.created_at.desc())
        .all()
    )
    redemptions = (
        db.query(EcoRedemption)
        .filter(EcoRedemption.company_id == company_id)
        .order_by(EcoRedemption.created_at.desc())
        .all()
    )
    rules = db.query(EcoRule).order_by(EcoRule.reward_amount.desc()).all()
    utilities = db.query(EcoUtility).all()
    analytics = eco_analytics(db, company_id)

    earned = wallet.total_earned
    if earned >= 500:
        level = "Impact Pioneer"
        next_level, next_threshold = None, None
    elif earned >= 300:
        level = "Green Leader"
        next_level, next_threshold = "Impact Pioneer", 500
    elif earned >= 150:
        level = "Sustainability Champion"
        next_level, next_threshold = "Green Leader", 300
    elif earned >= 50:
        level = "Eco Explorer"
        next_level, next_threshold = "Sustainability Champion", 150
    else:
        level = "Green Starter"
        next_level, next_threshold = "Eco Explorer", 50

    approved_keys = {a.activity_key for a in activities if a.verification_status == "approved"}
    achievements = [
        {"key": "assessment_completed", "title": "First Assessment Completed", "unlocked": "assessment_completed" in approved_keys},
        {"key": "evidence_uploaded", "title": "First Evidence Verified", "unlocked": "evidence_uploaded" in approved_keys},
        {"key": "milestone_verified", "title": "Human-Reviewed Milestone", "unlocked": "milestone_verified" in approved_keys},
        {"key": "partnership_approved", "title": "Verified Green Partnership", "unlocked": "partnership_approved" in approved_keys},
        {"key": "renewable_energy_adopted", "title": "Renewable Energy Milestone", "unlocked": "renewable_energy_adopted" in approved_keys},
    ]

    return {
        "wallet": wallet_out(wallet),
        "level": {"name": level, "next_level": next_level, "next_threshold": next_threshold},
        "achievements": achievements,
        "balance": wallet.balance,
        "total_earned": wallet.total_earned,
        "total_redeemed": wallet.total_redeemed,
        "pending_rewards": wallet.pending_rewards,
        "is_simulated": settings.blockchain_mode == "simulated",
        "disclaimer": (
            "ECO Tokens are simulated, non-tradable sustainability engagement incentives. "
            "They have no monetary price, cannot be exchanged, and are awarded only after verification."
        ),
        "transactions": [tx_out(t) for t in txs],
        "activities": [activity_out(a) for a in activities],
        "redemptions": [redemption_out(r) for r in redemptions],
        "rules": [rule_out(r) for r in rules],
        "utilities": [utility_out(u) for u in utilities],
        "analytics": analytics,
    }


def admin_eco_overview(db: Session) -> dict:
    ensure_eco_defaults(db)
    txs = db.query(EcoTransaction).order_by(EcoTransaction.created_at.desc()).limit(100).all()
    activities = db.query(EcoRewardActivity).order_by(EcoRewardActivity.created_at.desc()).limit(100).all()
    rules = db.query(EcoRule).order_by(EcoRule.activity_key.asc()).all()
    utilities = db.query(EcoUtility).all()
    wallets = db.query(EcoWallet).all()

    total_earned = sum(t.amount for t in txs if t.tx_type == "earn" and t.status == "confirmed")
    total_redeemed = sum(t.amount for t in txs if t.tx_type == "redeem" and t.status == "confirmed")
    pending_count = sum(1 for a in activities if a.verification_status == "pending")
    return {
        "totals": {
            "total_earned": total_earned,
            "total_redeemed": total_redeemed,
            "circulating_balance": max(0, total_earned - total_redeemed),
            "pending_activities": pending_count,
            "active_wallets": len(wallets),
        },
        "activities": [activity_out(a, db) for a in activities],
        "transactions": [tx_out(t) for t in txs],
        "rules": [rule_out(r) for r in rules],
        "utilities": [utility_out(u) for u in utilities],
    }


def wallet_out(row: EcoWallet) -> dict:
    return {
        "id": row.id,
        "company_id": row.company_id,
        "wallet_address": row.wallet_address,
        "balance": row.balance,
        "total_earned": row.total_earned,
        "total_redeemed": row.total_redeemed,
        "pending_rewards": row.pending_rewards,
        "is_demo": row.is_demo,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
    }


def activity_out(row: EcoRewardActivity, db: Session | None = None) -> dict:
    company_name = None
    if db is not None:
        comp = db.get(Company, row.company_id)
        company_name = comp.name if comp else None
    return {
        "id": row.id,
        "company_id": row.company_id,
        "company_name": company_name,
        "user_id": row.user_id,
        "activity_key": row.activity_key,
        "category": row.category,
        "title": row.title,
        "evidence_ref": row.evidence_ref,
        "note": row.note,
        "verification_status": row.verification_status,
        "reward_amount": row.reward_amount,
        "approved_by": row.approved_by,
        "approved_at": row.approved_at.isoformat() if row.approved_at else None,
        "tx_id": row.tx_id,
        "tx_hash": row.tx_hash,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def redemption_out(row: EcoRedemption) -> dict:
    return {
        "id": row.id,
        "utility_id": row.utility_id,
        "utility_title": row.utility_title,
        "category": row.category,
        "cost_tokens": row.cost_tokens,
        "status": row.status,
        "tx_id": row.tx_id,
        "voucher_code": row.voucher_code,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def tx_out(row: EcoTransaction) -> dict:
    return {
        "id": row.id,
        "activity_key": row.activity_key,
        "tx_type": row.tx_type,
        "amount": row.amount,
        "status": row.status,
        "tx_hash": row.tx_hash,
        "network_label": row.network_label,
        "note": row.note,
        "is_demo": row.is_demo,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def rule_out(row: EcoRule) -> dict:
    return {
        "id": row.id,
        "activity_key": row.activity_key,
        "category": row.category,
        "title": row.title,
        "description": row.description,
        "reward_amount": row.reward_amount,
        "max_per_period": row.max_per_period,
        "eligibility_condition": row.eligibility_condition,
        "requires_verification": row.requires_verification,
        "enabled": row.enabled,
    }


def utility_out(row: EcoUtility) -> dict:
    return {
        "id": row.id,
        "title": row.title,
        "description": row.description,
        "category": row.category,
        "cost_tokens": row.cost_tokens,
        "eligibility_requirement": row.eligibility_requirement,
        "stock_remaining": row.stock_remaining,
        "status": row.status,
        "is_demo": row.is_demo,
    }
