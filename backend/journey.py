import hmac
import json
import os
import re
import threading
from datetime import timedelta, timezone
from functools import lru_cache
from secrets import token_urlsafe
from types import SimpleNamespace
from typing import Annotated, Literal

from cryptography.fernet import Fernet
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import Field

from . import local_ai
from .db import MODE, ROOT, JourneyRun, utc
from .documents import extract, reference
from .intelligence import gap_candidates, grade
from .schemas import Input
from .security import db_session, digest, login_session
from .workspace import commit, graph

router = APIRouter(prefix="/api/journey", tags=["Guided transfer demo"])
Db = Annotated[object, Depends(db_session)]
Access = Annotated[str | None, Header(alias="X-Continuity-Demo")]
KEY_LOCK = threading.Lock()
CASE = SimpleNamespace(id="atlas", responsibilities=[{
    "name": "On-call handoff", "project": "Checkout reliability", "system": "Atlas API",
    "impact": "critical", "terms": ["Atlas API"],
}])
DECISIONS = {
    "ack": (
        "Wait for acknowledgement",
        "Atlas API ownership decision: Maya requested explicit acknowledgement before transferring incident ownership.",
        "Why did you wait for acknowledgement before handing off ownership?",
        "I share the affected service and incident link. I wait for acknowledgement because someone must explicitly own the Atlas API incident before I leave the watch.",
    ),
    "escalate": (
        "Escalate to the duty lead",
        "Atlas API ownership decision: Maya escalated the incident to the duty lead while the incoming engineer was unavailable.",
        "Why did you page the duty lead while the incoming engineer was unavailable?",
        "I share the affected service and incident link. I page the duty lead because there is no available engineer to acknowledge ownership of the Atlas API incident.",
    ),
}
SOP = ("runbook", "Atlas on-call checklist", "sop", "Atlas API shift handoff: record the affected service, attach the active incident link, and leave a short status update.")
UPDATE = ("shift", "Maya’s shift update", "update", "Atlas API checkout is degraded. The incident remains active at shift change. Internal contact: maya@example.invalid.")
SCENARIO = "The next shift begins while Atlas checkout is still degraded. The incoming engineer hasn’t replied. What should you hand over, and who owns the incident until someone acknowledges?"
INITIAL = "I would share the affected service and active incident link."
REVISED = "I share the affected service and active incident link. I keep ownership until the incoming engineer acknowledges the handoff. If they do not respond, I page the duty lead."
RUBRIC = [
    {"label":"Pass along incident context","guidance":"Include the affected service and the active incident link.","signals":["service","incident","link"]},
    {"label":"Keep ownership until acknowledged","guidance":"Confirm acknowledgement before transferring ownership. Escalate to the duty lead if the incoming engineer is unavailable.","signals":["ownership","incoming engineer","acknowledges","duty lead"]},
]
REDACTIONS = [
    (re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b"), "[email redacted]"),
    (re.compile(r"(?i)\b(?:bearer\s+|(?:api[_ -]?key|password|token)\s*[:=]\s*)[^\s,;]+"), "[credential redacted]"),
]


class Action(Input):
    action: Literal["update", "decision", "reply", "verify", "ask", "assess"]
    version: int = Field(ge=1)
    text: str = Field(default="", max_length=4000)


@lru_cache
def cipher():
    configured = os.getenv("CONTINUITY_JOURNEY_ENCRYPTION_KEY")
    if configured:
        return Fernet(configured)
    path = ROOT / "data" / "journey.key"
    with KEY_LOCK:
        path.parent.mkdir(exist_ok=True)
        # An atomic hard link exposes only a fully written key, including with multiple workers.
        if not path.exists():
            temporary = path.with_name(token_urlsafe(16) + ".key")
            try:
                with os.fdopen(os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as handle:
                    handle.write(Fernet.generate_key())
                try:
                    os.link(temporary, path)
                except FileExistsError:
                    pass
            finally:
                temporary.unlink(missing_ok=True)
        return Fernet(path.read_bytes())


def redact(text):
    for pattern, replacement in REDACTIONS:
        text = pattern.sub(replacement, text)
    return text.strip()


def event(data, role, label):
    data["audit"] = [*data["audit"], {"who": role, "label": label, "at": utc().isoformat()}][-40:]


def sources(data):
    entries = [SOP, UPDATE]
    if data.get("update"):
        entries.append(("added-update", "Recorded shift update", "update", "Atlas API: " + data["update"]))
    if data["decision"]:
        entries.append(("decision", "Incident console event", "event", DECISIONS[data["decision"]][1]))
    return [SimpleNamespace(id=key, name=title, kind=kind, passages=extract("note.txt", redact(text).encode()))
            for key, title, kind, text in entries]


def discoveries(data, docs):
    if not data["decision"]:
        return []
    return [SimpleNamespace(id=category, title=f'{responsibility["name"]} · {topic}', category=category,
                            reason=reason, action=action, evidence=evidence,
                            status="addressed" if data["approved"] and category == "Decision" else "open",
                            priority=responsibility["impact"])
            for responsibility, category, topic, reason, action, evidence in gap_candidates(CASE, docs)]


def knowledge(data):
    note = data["approved"]
    if not note:
        return []
    return [SimpleNamespace(id="verified-handoff", title="Atlas API handoff", gap_id="Decision", status="published",
                            text=note, sources=[{
                                "kind": "interview", "id": "verified-handoff", "title": "Maya Chen · verified interview",
                                "location": "Decision and exception",
                            }])]


def state(run, data, role):
    docs = sources(data) if role == "employee" else []
    gaps = discoveries(data, docs) if role == "employee" else []
    return {
        "id": run.id, "version": run.version, "role": role,
        "decision": data["decision"] if role == "employee" else "",
        "decision_choices": [{"id": key, "label": value[0]} for key, value in DECISIONS.items()] if role == "employee" else [],
        "sources": [reference(doc, doc.passages[0]) | {"type": doc.kind} for doc in docs] if role == "employee" else [],
        "gaps": [vars(gap) for gap in gaps] if role == "employee" else [],
        "graph": graph(CASE, "Maya Chen", "Leo Martins", docs, gaps, knowledge(data)) if role == "employee" and data["decision"] else None,
        "questions": data["questions"] if role == "employee" else [],
        "replies": data["replies"] if role == "employee" else [],
        "draft": "\n\n".join(data["replies"]) if role == "employee" and len(data["replies"]) == 2 else "",
        "outline": reasoning_outline(data) if role == "employee" and len(data["replies"]) == 2 else [],
        "sample_reply": (DECISIONS[data["decision"]][3] if not data["replies"] else
                         "If nobody acknowledges the handoff, I keep ownership and page the duty lead. Avoid treating a sent message as proof of transfer.") if role == "employee" and data["decision"] else "",
        "note": data["approved"],
        "rubric": [criterion["label"] for criterion in RUBRIC],
        "scenario": SCENARIO if role == "joiner" else None,
        "sample_response": (REVISED if data["attempts"] else INITIAL) if role == "joiner" else "",
        "assistant": data["assistant"] if role == "joiner" else None,
        "attempts": data["attempts"] if role == "joiner" else [],
        "audit": data["audit"] if role == "employee" else [entry for entry in data["audit"] if entry["who"] == "Leo Martins"],
    }


def reasoning_outline(data):
    sentences = re.split(r"(?<=[.!?])\s+", data["replies"][1])
    mistake = next((line for line in sentences if re.search(r"\b(avoid|never|mistake|don't)\b", line, re.I)), "")
    return [
        {"label":"Observed decision", "text":DECISIONS[data["decision"]][0]},
        {"label":"Reasoning", "text":data["replies"][0]},
        {"label":"Exception or alternative", "text":" ".join(line for line in sentences if line != mistake)},
        {"label":"Mistake to avoid", "text":mistake},
    ]


def ensure_demo():
    if MODE != "demo":
        raise HTTPException(404, "The guided demo is available in the fictional workspace.")


def require_employee(request, db):
    if login_session(request, db).user_id != "demo-departing":
        raise HTTPException(403, "Sign in as Maya Chen to use the employee demo.")


def access(db, request, run_id, token):
    ensure_demo()
    user_id = login_session(request, db).user_id
    if user_id not in {"demo-departing", "demo-replacement"}:
        raise HTTPException(403, "Sign in to the assigned demo account.")
    run = db.get(JourneyRun, run_id)
    if not run or run.created_at.replace(tzinfo=timezone.utc) < utc() - timedelta(hours=24):
        raise HTTPException(404, "Start a new demo to continue.")
    if user_id == "demo-departing" and (not token or not hmac.compare_digest(run.employee_token, digest(token))):
        raise HTTPException(403, "This employee session cannot access that rehearsal.")
    data = json.loads(cipher().decrypt(run.payload.encode()))
    if user_id == "demo-replacement":
        if not data["approved"]:
            raise HTTPException(404, "Maya hasn’t published this handover yet.")
        return run, data, "joiner"
    return run, data, "employee"


def persist(db, run, data):
    run.payload = cipher().encrypt(json.dumps(data).encode()).decode()
    db.add(run)
    commit(db)


@router.post("", status_code=201)
def capture(request: Request, db: Db):
    ensure_demo()
    require_employee(request, db)
    token = token_urlsafe(32)
    run = JourneyRun(employee_token=digest(token))
    data = {"decision": "", "questions": [], "replies": [], "approved": "", "assistant": None, "attempts": [], "audit": []}
    event(data, "Maya Chen", "Captured the Atlas runbook and shift update")
    persist(db, run, data)
    return state(run, data, "employee") | {"token": token}


@router.get("/{run_id}")
def read(run_id: str, request: Request, db: Db, x_continuity_demo: Access = None):
    return state(*access(db, request, run_id, x_continuity_demo))


@router.patch("/{run_id}")
def advance(run_id: str, action: Action, request: Request, db: Db, x_continuity_demo: Access = None):
    run, data, role = access(db, request, run_id, x_continuity_demo)
    expected = "joiner" if action.action in {"ask", "assess"} else "employee"
    if role != expected:
        raise HTTPException(403, "Switch to the assigned role for this step.")
    if run.version != action.version:
        raise HTTPException(409, "Refresh the demo to get the latest state.")
    text = redact(action.text)
    if action.action in {"update", "reply", "verify", "ask", "assess"} and len(text) < 3:
        raise HTTPException(422, "Enter a response first.")
    if action.action == "reply" and len(text) > 1800:
        raise HTTPException(422, "Keep each interview response under 1,800 characters.")
    if action.action == "update":
        if data["approved"]:
            raise HTTPException(409, "This rehearsal’s guidance has already been shared.")
        data["update"] = text
        event(data, "Maya Chen", "Recorded an authorized shift update")
    elif action.action == "decision":
        if data["decision"] or text not in DECISIONS:
            raise HTTPException(409, "Choose one handoff decision.")
        data["decision"] = text
        data["questions"] = [{"text": DECISIONS[text][2], "source": "Work event"}]
        event(data, "Maya Chen", DECISIONS[text][0])
    elif action.action == "reply":
        if not data["decision"] or len(data["replies"]) >= 2:
            raise HTTPException(409, "Open the current interview prompt.")
        data["replies"].append(text)
        if len(data["replies"]) == 1:
            question = local_ai.follow_up(data["decision"], text)
            data["questions"].append({"text": question, "source": "Local rules"})
        event(data, "Maya Chen", "Recorded interview response")
    elif action.action == "verify":
        if len(data["replies"]) != 2 or data["approved"]:
            raise HTTPException(409, "Complete the interview before publishing.")
        data["approved"] = text
        event(data, "Maya Chen", "Verified guidance and approved the scenario rubric")
    elif action.action == "ask":
        hit = local_ai.find_verified_passage(text, knowledge(data))
        data["assistant"] = {
            "question": text,
            "text": hit.text if hit else "The verified handover has insufficient evidence for that question.",
            "sources": hit.sources if hit else [],
            "method": "Local text search",
        }
        event(data, "Leo Martins", "Queried published knowledge")
    else:
        result = grade(text, SimpleNamespace(prompt=SCENARIO, criteria=RUBRIC), use_model=False)
        data["attempts"] = [*data["attempts"], result][-10:]
        event(data, "Leo Martins", "Completed a scenario assessment")

    persist(db, run, data)
    return state(run, data, role)
