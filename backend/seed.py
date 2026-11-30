import argparse
import getpass
import hashlib
import secrets
from datetime import timedelta

from sqlalchemy.exc import IntegrityError

from .db import MODE, ROOT, Attempt, Audit, Document, Gap, Interview, Knowledge, Scenario, Session, Transfer, User, initialize, utc
from .documents import categorized, extract
from .intelligence import gap_candidates, grade
from .schemas import Account, SECTIONS
from .security import password_hash

TRANSFER = "northstar-platform"
PEOPLE = {
    "manager": "Olivia Parker",
    "departing": "Maya Chen",
    "replacement": "Leo Martins",
}


def seed_demo():
    if MODE != "demo":
        raise RuntimeError("Demo fixtures are available only in demo mode.")
    now = utc()
    try:
        with Session.begin() as db:
            if db.get(Transfer, TRANSFER):
                return
            for role, name in PEOPLE.items():
                db.add(User(id=f"demo-{role}", email=f"{role}@northstar.example", name=name, role=role, password=password_hash(secrets.token_urlsafe(32))))
            db.flush()
            transfer = Transfer(
                id=TRANSFER, employee_id="demo-departing", replacement_id="demo-replacement",
                title="Senior Software Engineer", team="Platform Engineering",
                overview="Maya owns Atlas API reliability, release operations and Revenue Sync coordination at Northstar Labs. Leo is taking over the role's operational responsibilities.",
                due=(now.date() + timedelta(days=16)).isoformat(),
                responsibilities=[
                    {"name": "Database incident response", "project": "Atlas", "system": "PostgreSQL", "impact": "critical", "terms": ["Atlas API", "connection pool", "PgBouncer"]},
                    {"name": "Release coordination", "project": "Release Engineering", "system": "CI/CD", "impact": "medium", "terms": ["release rollback", "Release Engineering"]},
                    {"name": "Revenue sync", "project": "Billing Operations", "system": "Revenue Sync", "impact": "low", "terms": ["Revenue Sync"]},
                    {"name": "On-call rotation handoff", "project": "Atlas", "system": "Incident Tracker", "impact": "medium", "terms": ["rotation handoff"]},
                ],
                created_at=now - timedelta(days=7),
            )
            db.add(transfer)
            db.flush()
            docs = []
            for filename, kind in [("platform-runbook.txt", "sop"), ("incident-history.csv", "ticket"), ("release-checklist.txt", "sop"), ("atlas-dependency.txt", "project")]:
                raw = (ROOT / "demo" / filename).read_bytes()
                passages = extract(filename, raw)
                docs.append(Document(transfer_id=TRANSFER, name=filename, kind=kind, digest=hashlib.sha256(raw).hexdigest(), passages=passages, findings=categorized(passages), created_at=now-timedelta(days=4)))
            db.add_all(docs)
            db.flush()
            for r, category, topic, reason, action, evidence in gap_candidates(transfer, docs):
                key = hashlib.sha256(f'{r["name"].casefold()}:{category}'.encode()).hexdigest()
                gap = Gap(transfer_id=TRANSFER, key=key, title=f'{r["name"]} · {topic}', category=category, priority=r["impact"],
                          reason=f"{reason} Priority follows the registered {r['impact']} business impact.", action=action,
                          evidence=evidence or [{"kind": "scope", "id": TRANSFER, "title": "Registered responsibility", "location": r["name"], "excerpt": ", ".join(r["terms"])}], created_at=now-timedelta(days=3))
                db.add(gap)
                if r["name"] == "On-call rotation handoff":
                    db.flush()
                    complete_existing_handoff(db, gap, now)
            for ago, actor, action in [
                (6, PEOPLE["manager"], "Started knowledge transfer"),
                (4, PEOPLE["departing"], "Uploaded and extracted pilot sources"),
                (3, PEOPLE["manager"], "Analyzed knowledge gaps"),
                (2, PEOPLE["departing"], "Verified on-call handoff"),
                (1, PEOPLE["manager"], "Published verified handover"),
            ]:
                db.add(Audit(transfer_id=TRANSFER, actor=actor, action=action, created_at=now - timedelta(days=ago)))
    except IntegrityError:
        with Session() as db:
            if not db.get(Transfer, TRANSFER):
                raise


def complete_existing_handoff(db, gap, now):
    guidance = "Review active incidents and add the affected service and incident links to the rotation handoff. Confirm acknowledgement from the incoming engineer before leaving the watch."
    interview = Interview(transfer_id=TRANSFER, gap_id=gap.id, status="completed", turns=[
        {"speaker": "assistant", "action": "question", "text": "How do you transfer an active incident to the incoming engineer?"},
        {"speaker": "employee", "action": "answer", "text": guidance},
    ], created_at=now - timedelta(days=2))
    db.add(interview)
    db.flush()
    sections = dict.fromkeys(SECTIONS, "")
    sections.update(overview="Transfer unresolved on-call work during a scheduled engineer rotation.", procedures=guidance)
    knowledge = Knowledge(transfer_id=TRANSFER, gap_id=gap.id, interview_id=interview.id, title="On-call rotation handoff",
                          sections=sections, sources=[{"kind": "interview", "id": interview.id, "title": "Interview with Maya Chen", "location": "Turn 2", "excerpt": guidance}], status="published", created_at=now-timedelta(days=1))
    db.add(knowledge)
    db.flush()
    scenario = Scenario(transfer_id=TRANSFER, knowledge_id=knowledge.id, title="Take over an active incident", approved=True,
                        prompt="Your shift is ending and the Atlas API incident remains open. Explain what you would include in the handoff and how you would confirm that ownership has transferred.",
                        criteria=[
                            {"label": "Incident context", "guidance": "Include the affected service and links to active incidents.", "signals": ["service", "incident", "links"]},
                            {"label": "Confirm ownership", "guidance": "Get acknowledgement from the incoming engineer before leaving the watch.", "signals": ["acknowledgement", "incoming engineer", "watch"]},
                        ], created_at=now-timedelta(hours=20))
    db.add(scenario)
    db.flush()
    response = "I would list the affected service and share the incident links."
    db.add(Attempt(transfer_id=TRANSFER, user_id="demo-replacement", scenario_id=scenario.id, response=response,
                   result=grade(response, scenario, use_model=False), created_at=now-timedelta(hours=5)))
    gap.status = "resolved"


def main():
    parser = argparse.ArgumentParser(description="Initialize the database and create demo fixtures or the first manager.")
    parser.add_argument("--manager-email")
    parser.add_argument("--manager-name")
    args = parser.parse_args()
    initialize()
    if MODE == "demo":
        seed_demo()
        print("Demo workspace initialized.")
    else:
        if not args.manager_email or not args.manager_name:
            parser.error("Live mode requires --manager-email and --manager-name.")
        values = Account(email=args.manager_email, name=args.manager_name, role="manager", password=getpass.getpass("Manager password (10+ characters): "))
        with Session.begin() as db:
            db.add(User(email=values.email.casefold(), name=values.name, role=values.role, password=password_hash(values.password)))
        print("Live manager created.")


if __name__ == "__main__":
    main()
