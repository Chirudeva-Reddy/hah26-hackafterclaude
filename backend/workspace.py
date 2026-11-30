from collections import Counter

import networkx as nx
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm.exc import StaleDataError

from .db import Attempt, Audit, Document, Gap, Interview, Knowledge, Scenario, Transfer, User
from .documents import matches_term, reference
from .schemas import SECTIONS


def fields(row, *keys):
    return {key: getattr(row, key) for key in keys}


def profile(user):
    return fields(user, "id", "name", "role", "email")


def transfer_for(db, user, transfer_id):
    row = db.get(Transfer, transfer_id)
    if not row or (user.role != "manager" and user.id not in {row.employee_id, row.replacement_id}):
        raise HTTPException(404, "Transfer not found.")
    return row


def transfers_for(db, user):
    query = select(Transfer).order_by(Transfer.created_at, Transfer.id)
    if user.role != "manager":
        query = query.where((Transfer.employee_id == user.id) | (Transfer.replacement_id == user.id))
    return db.scalars(query).all()


def related(db, table, transfer_id):
    return db.scalars(select(table).where(table.transfer_id == transfer_id).order_by(table.created_at, table.id)).all()


def record_for(db, table, transfer_id, record_id):
    row = db.get(table, record_id)
    if not row or row.transfer_id != transfer_id:
        raise HTTPException(404, "Record not found.")
    return row


def audit(db, user, transfer_id, action):
    db.add(Audit(actor=user.name, transfer_id=transfer_id, action=action))


def commit(db):
    try:
        db.commit()
    except (IntegrityError, StaleDataError):
        db.rollback()
        raise HTTPException(409, "This record already exists or changed. Refresh and try again.") from None


def check_version(row, version):
    if row.version != version:
        raise HTTPException(409, "This record changed. Refresh and try again.")


def coverage_risks(transfer, employee, docs, critical):
    risks = []
    for responsibility in transfer.responsibilities:
        if responsibility["impact"] != "critical" or not any(g.title.startswith(responsibility["name"] + " ·") for g in critical):
            continue
        history = [
            (doc, passage) for doc in docs if doc.kind in {"ticket", "event"}
            for passage in doc.passages if matches_term(passage["text"], responsibility["terms"])
        ]
        matching = [(doc, passage) for doc, passage in history if matches_term(passage["text"], [employee, employee.split()[0]])]
        concentrated = len(matching) >= 2 and len(matching) * 2 >= len(history)
        reason = (
            f"{employee} is named in {len(matching)} of {len(history)} matching incident passages. Confirm who else can run the undocumented steps."
            if concentrated else "A critical area has unresolved documentation hypotheses. Current sources provide limited evidence about backup coverage."
        )
        risks.append({
            "title": responsibility["name"], "concentrated": concentrated, "reason": reason,
            "evidence": [reference(doc, passage) for doc, passage in matching[:3]],
        })
    return risks


def graph(transfer, employee, replacement, docs, gaps, knowledge):
    network = nx.DiGraph()
    nodes = {}
    edges = []

    def node(key, label, kind, detail=""):
        network.add_node(key, kind=kind)
        nodes[key] = {"id": key, "label": label, "kind": kind, "detail": detail}
        return key

    def edge(source, target, label):
        if not network.has_edge(source, target):
            edges.append({"id": f"{source}-{target}", "source": source, "target": target, "label": label})
        network.add_edge(source, target)

    owner = node("owner", employee, "Employee", "Assigned departing employee")
    successor = node("successor", replacement, "Employee", "Assigned replacement employee")
    for i, r in enumerate(transfer.responsibilities):
        responsibility = node(f"responsibility-{i}", r["name"], "Responsibility", f'{r["impact"].title()} business impact')
        process = node(f"process-{i}", r["name"] + " workflow", "Process", "Workflow recorded in the transfer scope")
        project = node("project-" + r["project"], r["project"], "Project")
        system = node("system-" + r["system"], r["system"], "System")
        edge(owner, responsibility, "assigned")
        edge(responsibility, successor, "transfers to")
        edge(responsibility, process, "defines")
        edge(process, project, "supports")
        edge(process, system, "uses")
        for d in docs:
            if any(matches_term(p["text"], r["terms"]) for p in d.passages):
                edge(process, node(d.id, d.name, "Source", d.kind), "mentions")
        for g in gaps:
            if g.title.startswith(r["name"] + " ·") and g.status != "dismissed":
                edge(process, node(g.id, g.title.split(" · ")[-1].capitalize(), "Knowledge", g.status), "coverage")
                for k in knowledge:
                    if k.gap_id == g.id and k.status == "published":
                        edge(g.id, node(k.id, k.title, "Verified", "Approved handover"), "documented by")
    for d in docs:
        if d.id not in network:
            node(d.id, d.name, "Source", "No responsibility match yet")
    return {"nodes": [nodes[k] | {"connections": network.degree(k)} for k in network], "edges": edges}


def summary(db, transfer, detailed=False, limited=False):
    tid = transfer.id
    employee = db.get(User, transfer.employee_id).name
    replacement = db.get(User, transfer.replacement_id).name
    docs = related(db, Document, tid)
    all_gaps = related(db, Gap, tid)
    gaps = [gap for gap in all_gaps if gap.status != "dismissed"]
    knowledge = related(db, Knowledge, tid)
    interviews = related(db, Interview, tid)
    scenarios = related(db, Scenario, tid)
    attempts = related(db, Attempt, tid)
    published = [k for k in knowledge if k.status == "published"]
    approved = [s for s in scenarios if s.approved]
    newest = {}
    for attempt in attempts:
        newest[attempt.scenario_id] = attempt.result["score"]
    counts = Counter(g.status for g in gaps)
    critical = [g for g in gaps if g.priority == "critical" and g.status != "resolved"]
    uncovered = [] if limited else coverage_risks(transfer, employee, docs, critical)
    analyzed = bool(all_gaps) or any(a.action == "Analyzed knowledge gaps" for a in related(db, Audit, tid))
    stages = [
        {"name": "Sources collected", "done": bool(docs)},
        {"name": "Gaps analyzed", "done": analyzed},
        {"name": "Gaps addressed", "done": analyzed and counts["resolved"] == len(gaps)},
        {"name": "Handover published", "done": bool(published)},
        {"name": "Assessment completed", "done": bool(approved) and all(s.id in newest for s in approved)},
    ]
    result = fields(transfer, "id", "title", "team", "overview", "responsibilities", "due") | {
        "employee": employee, "replacement": replacement,
        "metrics": {
            "documents": sum(doc.kind not in {"event", "update"} for doc in docs), "gaps": len(gaps), "resolved": counts["resolved"],
            "events": sum(doc.kind == "event" for doc in docs),
            "employee_updates": sum(doc.kind == "update" for doc in docs),
            "critical": len(critical), "in_review": counts["captured"], "interviews": len(interviews),
            "interviews_completed": sum(i.status == "completed" for i in interviews),
            "published": len(published), "drafts": len(knowledge) - len(published),
            "scenarios": len(approved), "attempts": len(attempts),
            "score": round(sum(newest.values()) / len(newest)) if newest else None,
            "coverage": round(100 * counts["resolved"] / len(gaps)) if gaps else None,
            "progress": round(100 * sum(s["done"] for s in stages) / len(stages)),
        },
        "stages": stages, "risks": uncovered,
    }
    if detailed:
        result.update({
            "documents": [] if limited else [fields(d, "id", "name", "kind", "findings", "created_at") | {"passage_count": len(d.passages)} for d in docs],
            "gaps": [] if limited else [fields(g, "id", "title", "category", "priority", "reason", "action", "evidence", "status") for g in all_gaps],
            "interviews": [] if limited else [fields(i, "id", "gap_id", "turns", "status", "version", "created_at") for i in interviews],
            "knowledge": [knowledge_summary(k, limited) for k in (published if limited else knowledge)],
            "scenarios": [fields(s, "id", "title", "prompt", "approved", "knowledge_id", "version") | ({} if limited else {"criteria": s.criteria}) for s in (approved if limited else scenarios)],
            "attempts": [fields(a, "id", "scenario_id", "result", "created_at") for a in reversed(attempts)],
            "activity": [] if limited else [fields(a, "id", "actor", "action", "created_at") for a in related(db, Audit, tid)[-25:][::-1]],
            "graph": {"nodes": [], "edges": []} if limited else graph(transfer, employee, replacement, docs, all_gaps, knowledge),
            "section_labels": SECTIONS,
        })
    return result


def source_metadata(source):
    return {key: value for key, value in source.items() if key != "excerpt"}


def knowledge_summary(item, limited):
    item_data = fields(item, "id", "title", "gap_id", "sections", "sources", "status", "version")
    if limited:
        item_data["sources"] = [source_metadata(source) for source in item.sources]
    return item_data
