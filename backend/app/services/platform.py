from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models import AgentRun, AuditLog, Notification


def audit(db: Session, actor_id: str | None, action: str, entity_type: str, entity_id: str, metadata: dict | None = None) -> None:
    db.add(
        AuditLog(
            actor_user_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            metadata_json=metadata or {},
        )
    )


def notify(db: Session, user_id: str, type_: str, title: str, body: str) -> None:
    db.add(Notification(user_id=user_id, type=type_, title=title, body=body))


def start_agent(
    db: Session,
    *,
    name: str,
    task_type: str,
    trace_id: str,
    company_id: str | None = None,
    assessment_id: str | None = None,
    tools: dict | None = None,
) -> AgentRun:
    run = AgentRun(
        company_id=company_id,
        assessment_id=assessment_id,
        agent_name=name,
        task_type=task_type,
        status="running",
        trace_id=trace_id,
        tool_summary=tools or {},
    )
    db.add(run)
    db.flush()
    return run


def finish_agent(run: AgentRun, status: str, summary: str) -> None:
    run.status = status
    run.result_summary = summary[:1000]
    run.completed_at = datetime.now(UTC)
