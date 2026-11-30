from datetime import timedelta, timezone
from types import SimpleNamespace
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field

from .db import MODE, PitchQuestion, PitchRun, utc
from .gemini import generate_handoff_follow_up
from .intelligence import grade
from .schemas import Input
from .security import db_session
from .workspace import commit

router = APIRouter(prefix="/api/pitch", tags=["Fictional pitch demo"])
Db = Annotated[object, Depends(db_session)]
QUESTION = "Why did you wait for the incoming engineer to acknowledge the handoff before closing it?"
HANDOFF_EVENT = {
    "work_item": "Fictional Atlas API incident",
    "event": "on_call_handoff_completed",
    "decision": "The employee waited for the incoming engineer to acknowledge ownership before closing the handoff.",
}
EXAMPLE_NOTE = "I include the affected service and links to the active incident. I wait for acknowledgement from the incoming engineer so the incident has a clear owner before I leave the watch."
PROMPT = "Your shift is ending, but the Atlas API incident is still open. What do you hand over, and how do you confirm who owns it?"
EXAMPLE_RESPONSE = "I share the affected service and links to the active incident. I get acknowledgement from the incoming engineer before I leave the watch."
CRITERIA = [
    {"label": "Share the incident context", "guidance": "Include the affected service and a link to the active incident.", "signals": ["service", "incident", "link"]},
    {"label": "Confirm ownership", "guidance": "Get acknowledgement from the incoming engineer before leaving the watch.", "signals": ["acknowledgement", "incoming engineer", "watch"]},
]


class PitchInput(Input):
    action: Literal["share", "assess"]
    text: str = Field(min_length=3, max_length=1600)
    version: int = Field(ge=1)


def ensure_demo():
    if MODE != "demo":
        raise HTTPException(404, "The pitch demo is available only in demo mode.")


def read_run(db, run_id):
    ensure_demo()
    run = db.get(PitchRun, run_id)
    if not run or run.created_at.replace(tzinfo=timezone.utc) < utc() - timedelta(hours=24):
        raise HTTPException(404, "This rehearsal has expired. Start a new one.")
    return run


def state(db, run):
    question = db.get(PitchQuestion, run.id)
    return {
        "id": run.id, "version": run.version, "question": question.text if question else QUESTION,
        "question_provider": "gemini" if question else "offline",
        "example_note": EXAMPLE_NOTE, "note": run.note, "scenario": PROMPT,
        "example_response": EXAMPLE_RESPONSE, "result": run.result,
    }


@router.post("", status_code=201)
def simulate(db: Db):
    ensure_demo()
    follow_up = generate_handoff_follow_up(HANDOFF_EVENT)
    run = PitchRun()
    db.add(run)
    if follow_up:
        db.flush()
        db.add(PitchQuestion(run_id=run.id, text=follow_up))
    commit(db)
    return state(db, run)


@router.get("/{run_id}")
def resume(run_id: str, db: Db):
    return state(db, read_run(db, run_id))


@router.patch("/{run_id}")
def advance(run_id: str, data: PitchInput, db: Db):
    run = read_run(db, run_id)
    if run.version != data.version:
        raise HTTPException(409, "This rehearsal changed. Refresh the page and try again.")
    if data.action == "share":
        if run.note is not None:
            raise HTTPException(409, "This explanation is already shared.")
        run.note = data.text
    else:
        if run.note is None:
            raise HTTPException(409, "Share the employee’s explanation before assessing the new joiner.")
        rubric = SimpleNamespace(prompt=PROMPT, criteria=CRITERIA)
        run.result = grade(data.text, rubric, use_model=False)
        run.response = data.text
    commit(db)
    return state(db, run)
