import hashlib
from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query as QueryParam, Request, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from . import intelligence as ai
from .collection import DEMO_EVENTS, DEMO_TRANSFER, capture_text, demo_events, lock_transfer, refresh_gaps, save_source
from .db import MODE, ROOT, Attempt, Document, Gap, Interview, Knowledge, Scenario, Transfer, User, initialize
from .documents import MAX_SIZE, export_docx, extract, reference
from .frontend_build import valid_frontend_build
from .journey import router as journey_router
from .pitch import router as pitch_router
from .schemas import (
    SECTIONS, Account, CaptureInput, Credentials, GapReview, InterviewInput, Query, ResponseInput, ReviewInput,
    ScenarioInput, ScenarioReview, TransferInput, TurnInput,
)
from .security import current_user, db_session, login_session, password_hash, password_matches, require, sign_in
from .workspace import audit, check_version, commit, fields, profile, record_for, related, source_metadata, summary, transfer_for, transfers_for

Db = Annotated[object, Depends(db_session)]
Actor = Annotated[User, Depends(current_user)]


@asynccontextmanager
async def lifespan(app):
    initialize()
    if MODE == "demo":
        from .seed import seed_demo
        seed_demo()
    yield


app = FastAPI(title="Continuity AI", lifespan=lifespan)
app.include_router(pitch_router)
app.include_router(journey_router)


@app.get("/api/config")
def config():
    return {"mode": MODE, "ai": ai.AI_MODE, "retrieval": "faiss" if ai.faiss is not None else "numpy"}


@app.post("/api/login")
def login(data: Credentials, db: Db):
    user = db.scalar(select(User).where(User.email == data.email.casefold()))
    if not user or not password_matches(data.password, user.password):
        raise HTTPException(401, "Email or password is incorrect.")
    return {"token": sign_in(db, user), "user": profile(user)}


@app.post("/api/demo/{role}")
def demo(role: Literal["manager", "departing", "replacement"], db: Db):
    if MODE != "demo":
        raise HTTPException(404)
    user = db.get(User, f"demo-{role}")
    return {"token": sign_in(db, user), "user": profile(user)}


@app.get("/api/me")
def me(user: Actor):
    return profile(user)


@app.post("/api/logout", status_code=204)
def logout(request: Request, db: Db):
    db.delete(login_session(request, db))
    commit(db)
    return Response(status_code=204)


@app.get("/api/accounts")
def accounts(db: Db, user: Actor):
    require(user, "manager")
    return [profile(person) for person in db.scalars(select(User).order_by(User.name))]


@app.post("/api/accounts", status_code=201)
def create_account(data: Account, db: Db, user: Actor):
    require(user, "manager")
    account = User(name=data.name, email=data.email.casefold(), password=password_hash(data.password), role=data.role)
    db.add(account)
    commit(db)
    return profile(account)


@app.get("/api/transfers")
def transfers(db: Db, user: Actor):
    return [summary(db, row, limited=user.role == "replacement") for row in transfers_for(db, user)]


@app.post("/api/transfers", status_code=201)
def create_transfer(data: TransferInput, db: Db, user: Actor):
    require(user, "manager")
    employee, replacement = db.get(User, data.employee_id), db.get(User, data.replacement_id)
    if not employee or not replacement or employee.role != "departing" or replacement.role != "replacement":
        raise HTTPException(422, "Choose a departing and a replacement employee.")
    names = [r.name.casefold() for r in data.responsibilities]
    if len(set(names)) != len(names):
        raise HTTPException(422, "Each responsibility requires a unique name.")
    row = Transfer(**data.model_dump(mode="json"))
    db.add(row)
    db.flush()
    audit(db, user, row.id, "Started knowledge transfer")
    commit(db)
    return {"id": row.id}


@app.get("/api/transfers/{tid}")
def detail(tid: str, db: Db, user: Actor):
    return summary(db, transfer_for(db, user, tid), detailed=True, limited=user.role == "replacement")


@app.post("/api/transfers/{tid}/documents", status_code=201)
def upload(tid: str, db: Db, user: Actor, file: Annotated[UploadFile, File()],
           kind: Annotated[Literal["sop", "ticket", "project", "other"], Form()], authorized: Annotated[bool, Form()]):
    require(user, "manager", "departing")
    transfer = transfer_for(db, user, tid)
    if not authorized:
        raise HTTPException(422, "Confirm that you are authorized to upload this document.")
    raw = file.file.read(MAX_SIZE + 1)
    if not raw or len(raw) > MAX_SIZE:
        raise HTTPException(413, "Upload a non-empty file no larger than 8 MB.")
    name = (file.filename or "").replace("\\", "/").split("/")[-1][:255]
    checksum = hashlib.sha256(raw).hexdigest()
    try:
        passages = extract(name, raw)
    except ValueError as error:
        raise HTTPException(422, str(error)) from None
    except Exception as error:
        raise HTTPException(422, "The file could not be read. Check its format and try again.") from error
    return save_source(db, user, transfer, kind=kind, title=name, digest=checksum, passages=passages)


@app.post("/api/transfers/{tid}/capture", status_code=201)
def capture_update(tid: str, data: CaptureInput, db: Db, user: Actor, response: Response):
    require(user, "manager", "departing")
    transfer = transfer_for(db, user, tid)
    if not data.authorized:
        raise HTTPException(422, "Confirm that you are authorized to share this update.")
    result = capture_text(db, user, transfer, **data.model_dump(exclude={"authorized"}))
    if result["duplicate"]:
        response.status_code = 200
    return result


@app.get("/api/transfers/{tid}/capture/demo")
def capture_demo_status(tid: str, db: Db, user: Actor):
    require(user, "manager", "departing")
    if MODE != "demo" or tid != DEMO_TRANSFER:
        return []
    return demo_events(db, transfer_for(db, user, tid))


@app.post("/api/transfers/{tid}/capture/demo/{event_id}", status_code=201)
def deliver_demo_event(tid: str, event_id: str, db: Db, user: Actor, response: Response):
    require(user, "manager", "departing")
    if MODE != "demo" or tid != DEMO_TRANSFER or event_id not in DEMO_EVENTS:
        raise HTTPException(404, "Demo event not found.")
    result = capture_text(db, user, transfer_for(db, user, tid), **DEMO_EVENTS[event_id])
    if result["duplicate"]:
        response.status_code = 200
    return result


@app.get("/api/transfers/{tid}/documents/{doc_id}")
def document_detail(tid: str, doc_id: str, db: Db, user: Actor):
    require(user, "manager", "departing")
    transfer_for(db, user, tid)
    return fields(record_for(db, Document, tid, doc_id), "id", "name", "kind", "passages", "findings")


@app.get("/api/transfers/{tid}/evidence")
def search_evidence(tid: str, db: Db, user: Actor, q: Annotated[str, QueryParam(min_length=2, max_length=150)]):
    require(user, "manager", "departing")
    transfer_for(db, user, tid)
    terms = q.casefold().split()
    if not terms:
        return []
    found = []
    for document in related(db, Document, tid):
        for passage in document.passages:
            haystack = f'{document.name} {passage["text"]}'.casefold()
            if all(term in haystack for term in terms):
                found.append(reference(document, passage))
                if len(found) == 30:
                    return found
    return found


@app.post("/api/transfers/{tid}/documents/{doc_id}/draft")
def document_draft(tid: str, doc_id: str, db: Db, user: Actor):
    require(user, "manager", "departing")
    transfer = transfer_for(db, user, tid)
    doc = record_for(db, Document, tid, doc_id)
    existing = next((k for k in related(db, Knowledge, tid) if k.interview_id is None and any(s["id"] == doc_id for s in k.sources)), None)
    if existing:
        return {"id": existing.id}
    sections = dict.fromkeys(SECTIONS, "")
    sections["overview"] = transfer.overview
    sections["responsibilities"] = "\n".join(r["name"] for r in transfer.responsibilities)
    selected = list(dict.fromkeys(f["index"] for f in doc.findings))[:8] or list(range(min(8, len(doc.passages))))
    sections["procedures"] = "\n".join(doc.passages[i]["text"] for i in selected)[:8000]
    item = Knowledge(transfer_id=tid, title="Handover · " + doc.name[:145], sections=sections, sources=[reference(doc, doc.passages[i]) for i in selected])
    db.add(item)
    audit(db, user, tid, "Drafted handover from a document")
    commit(db)
    return {"id": item.id}


@app.post("/api/transfers/{tid}/analyze")
def analyze(tid: str, db: Db, user: Actor):
    require(user, "manager", "departing")
    row = transfer_for(db, user, tid)
    lock_transfer(db, row)
    created, _ = refresh_gaps(db, row)
    audit(db, user, tid, "Analyzed knowledge gaps")
    commit(db)
    return {"created": len(created)}


@app.patch("/api/transfers/{tid}/gaps/{gid}")
def review_gap(tid: str, gid: str, data: GapReview, db: Db, user: Actor):
    require(user, "manager")
    transfer_for(db, user, tid)
    gap = record_for(db, Gap, tid, gid)
    if (data.dismiss is None) == (data.resolution_id is None):
        raise HTTPException(422, "Choose one gap decision.")
    if data.resolution_id is not None:
        knowledge = record_for(db, Knowledge, tid, data.resolution_id)
        if knowledge.gap_id != gap.id or knowledge.status != "published":
            raise HTTPException(422, "Resolution requires a published handover linked to this gap.")
        if gap.status == "dismissed":
            raise HTTPException(409, "Reopen this gap before marking it resolved.")
        if gap.status != "resolved":
            gap.status = "resolved"
            audit(db, user, tid, "Confirmed gap resolution from published handover")
            commit(db)
        return {"status": gap.status}
    if gap.status not in {"open", "dismissed"}:
        raise HTTPException(409, "A gap under review or resolved cannot be dismissed.")
    gap.status = "dismissed" if data.dismiss else "open"
    audit(db, user, tid, "Dismissed a gap hypothesis" if data.dismiss else "Reopened a gap hypothesis")
    commit(db)
    return {"status": gap.status}


@app.post("/api/transfers/{tid}/interviews", status_code=201)
def start_interview(tid: str, data: InterviewInput, db: Db, user: Actor):
    require(user, "manager", "departing")
    transfer_for(db, user, tid)
    gap = record_for(db, Gap, tid, data.gap_id)
    if gap.status == "dismissed":
        raise HTTPException(422, "Reopen this gap before starting a session.")
    item = Interview(transfer_id=tid, gap_id=gap.id, turns=[{"speaker": "assistant", "action": "question", "text": ai.opening(gap)}])
    db.add(item)
    audit(db, user, tid, "Started an interview")
    commit(db)
    return {"id": item.id}


@app.post("/api/transfers/{tid}/interviews/{iid}/turns")
def add_turn(tid: str, iid: str, data: TurnInput, db: Db, user: Actor):
    require(user, "departing")
    transfer_for(db, user, tid)
    item = record_for(db, Interview, tid, iid)
    check_version(item, data.version)
    if item.status != "active":
        raise HTTPException(409, "This interview has already been captured.")
    if len(item.turns) >= 121:
        raise HTTPException(422, "Capture this session before continuing in a new one.")
    if data.action in {"answer", "correct"} and len(data.text) < 2:
        raise HTTPException(422, "Enter a response before sending.")
    gap = db.get(Gap, item.gap_id)
    turns = [*item.turns, {"speaker": "employee", "action": data.action, "text": data.text}]
    item.turns = [*turns, {"speaker": "assistant", "action": "question", "text": ai.next_question(gap, turns)}]
    commit(db)
    return fields(item, "id", "turns", "version")


@app.post("/api/transfers/{tid}/interviews/{iid}/capture")
def capture(tid: str, iid: str, db: Db, user: Actor):
    require(user, "departing")
    transfer = transfer_for(db, user, tid)
    item = record_for(db, Interview, tid, iid)
    prior = db.scalar(select(Knowledge).where(Knowledge.interview_id == iid))
    if prior:
        return {"id": prior.id}
    gap = db.get(Gap, item.gap_id)
    if not any(t["action"] in {"answer", "correct"} for t in item.turns):
        raise HTTPException(422, "Capture at least one practical answer first.")
    if gap.status == "dismissed":
        raise HTTPException(409, "Reopen this gap before capturing knowledge.")
    sections, responses = ai.handover(transfer, gap, item.turns)
    sources = [*gap.evidence, *[
        {"kind": "interview", "id": iid, "title": f"Interview with {user.name}", "location": f"Turn {i + 1}", "excerpt": turn["text"][:450]}
        for i, turn in enumerate(item.turns) if any(turn is included for included in responses)
    ]]
    knowledge = Knowledge(transfer_id=tid, title=gap.title, gap_id=gap.id, interview_id=iid, sections=sections, sources=sources)
    item.status = "completed"
    if gap.status == "open":
        gap.status = "captured"
    db.add(knowledge)
    audit(db, user, tid, "Captured interview as an unverified draft")
    commit(db)
    return {"id": knowledge.id}


@app.patch("/api/transfers/{tid}/knowledge/{kid}")
def review_knowledge(tid: str, kid: str, data: ReviewInput, db: Db, user: Actor):
    transfer_for(db, user, tid)
    item = record_for(db, Knowledge, tid, kid)
    check_version(item, data.version)
    if data.action in {"save", "verify"}:
        require(user, "departing")
        if item.status != "draft":
            raise HTTPException(409, "Only draft handovers are editable.")
        if data.title:
            item.title = data.title
        if data.sections is not None:
            if set(data.sections) - SECTIONS.keys() or any(len(s) > 8000 for s in data.sections.values()):
                raise HTTPException(422, "Check section names and keep each section under 8,000 characters.")
            item.sections = {key: data.sections.get(key, "").strip() for key in SECTIONS}
        if data.action == "verify":
            if not any(item.sections.get(k, "").strip() for k in SECTIONS.keys() - {"overview", "responsibilities"}):
                raise HTTPException(422, "Add practical knowledge before verifying.")
            item.status = "verified"
    else:
        require(user, "manager")
        if item.status != "verified":
            raise HTTPException(409, "Employee verification is required before manager review.")
        item.status = "published" if data.action == "publish" else "draft"
        if item.status == "published" and item.gap_id and data.resolve_gap:
            db.get(Gap, item.gap_id).status = "resolved"
            audit(db, user, tid, "Confirmed gap resolution from published handover")
    audit(db, user, tid, {"save": "Edited handover draft", "verify": "Verified handover as departing employee", "publish": "Published verified handover", "return": "Returned handover for revision"}[data.action])
    commit(db)
    return fields(item, "id", "status", "version")


@app.get("/api/transfers/{tid}/knowledge/{kid}/download")
def download(tid: str, kid: str, db: Db, user: Actor):
    transfer_for(db, user, tid)
    item = record_for(db, Knowledge, tid, kid)
    if user.role == "replacement" and item.status != "published":
        raise HTTPException(404, "Handover not found.")
    content = [("Title", item.title), (None, f"Knowledge status: {item.status.title()}")]
    for key, label in SECTIONS.items():
        content.append(("Heading1", label))
        content.append((None, item.sections.get(key) or "No verified detail recorded in this section."))
    content.append(("Heading1", "Source references"))
    for source in item.sources:
        content.append((None, f'{source["title"]} · {source["location"]}'))
    content.append(("Heading1", "Remaining knowledge gaps"))
    gaps = [gap for gap in related(db, Gap, tid) if gap.status in {"open", "captured"}]
    if user.role == "replacement":
        content.append((None, f"{len(gaps)} hypotheses remain unresolved. Ask the manager for a review of outstanding topics."))
    else:
        for gap in gaps:
            content.append((None, gap.title))
        if not gaps:
            content.append((None, "No unresolved gap hypotheses are currently recorded."))
    return Response(export_docx(content), media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    headers={"Content-Disposition": f'attachment; filename="handover-{kid}.docx"'})


@app.post("/api/transfers/{tid}/assistant")
def ask(tid: str, data: Query, db: Db, user: Actor):
    transfer_for(db, user, tid)
    approved = [k for k in related(db, Knowledge, tid) if k.status == "published"]
    result = ai.assistant(data.question, approved, data.context)
    if user.role == "replacement":
        for citation in result["citations"]:
            citation["sources"] = [source_metadata(s) for s in citation["sources"]]
    return result


@app.post("/api/transfers/{tid}/scenarios", status_code=201)
def create_scenario(tid: str, data: ScenarioInput, db: Db, user: Actor):
    require(user, "manager", "departing")
    transfer_for(db, user, tid)
    knowledge = record_for(db, Knowledge, tid, data.knowledge_id)
    if knowledge.status != "published":
        raise HTTPException(422, "Publish the handover before generating a scenario.")
    title, prompt, criteria = ai.scenario(knowledge)
    if not criteria:
        raise HTTPException(422, "The handover requires actionable details to generate a scenario.")
    item = Scenario(transfer_id=tid, knowledge_id=knowledge.id, title=title, prompt=prompt, criteria=criteria)
    db.add(item)
    audit(db, user, tid, "Drafted scenario and rubric")
    commit(db)
    return {"id": item.id}


@app.patch("/api/transfers/{tid}/scenarios/{sid}")
def approve_scenario(tid: str, sid: str, data: ScenarioReview, db: Db, user: Actor):
    require(user, "departing")
    transfer_for(db, user, tid)
    item = record_for(db, Scenario, tid, sid)
    check_version(item, data.version)
    if item.approved:
        raise HTTPException(409, "Create a new scenario to change an approved rubric.")
    item.title, item.prompt, item.approved = data.title, data.prompt, data.approved
    item.criteria = [c.model_dump() for c in data.criteria]
    audit(db, user, tid, "Approved expert rubric" if item.approved else "Edited scenario rubric")
    commit(db)
    return {"id": item.id}


@app.post("/api/transfers/{tid}/scenarios/{sid}/attempts", status_code=201)
def attempt(tid: str, sid: str, data: ResponseInput, db: Db, user: Actor):
    require(user, "replacement")
    transfer_for(db, user, tid)
    item = record_for(db, Scenario, tid, sid)
    if not item.approved:
        raise HTTPException(404, "Scenario not found.")
    result = ai.grade(data.response, item)
    entry = Attempt(transfer_id=tid, scenario_id=sid, user_id=user.id, response=data.response, result=result)
    db.add(entry)
    audit(db, user, tid, "Completed a scenario assessment")
    commit(db)
    return result


dist = ROOT / "dist"
if (dist / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    if path in {"api", "assets"} or path.startswith(("api/", "assets/")):
        raise HTTPException(404)
    headers = {"Cache-Control": "no-store"}
    if not valid_frontend_build(dist):
        return HTMLResponse(
            '<!doctype html><html lang="en"><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>Continuity AI · Frontend unavailable</title>'
            '<main style="max-width:36rem;margin:4rem auto;padding:1rem;font:1rem system-ui">'
            '<h1>The frontend build needs repair</h1>'
            '<p>Run <code>npm run build</code> in the Continuity AI folder, '
            'restart the API server, and reload this page.</p></main></html>',
            status_code=503,
            headers=headers,
        )
    return FileResponse(dist / "index.html", headers=headers)
