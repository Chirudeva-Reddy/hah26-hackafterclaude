import hashlib
import json

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from . import intelligence as ai
from .db import Document, Gap, Transfer
from .documents import extract, matches_term, reference
from .workspace import audit, commit, related


DEMO_TRANSFER = "northstar-platform"
DEMO_EVENTS = {
    "atlas-incident": {
        "kind": "event",
        "title": "INC-245 · Atlas API degraded while the cluster was healthy",
        "body": "Atlas API checkout degraded during a traffic spike. The incident record identifies Maya Chen and Nina Rao as responders. The team used a temporary workaround, but the record does not describe when to use it or how to verify that checkout recovered.",
    },
    "engineer-update": {
        "kind": "update",
        "title": "Maya Chen · Atlas API handoff update",
        "body": (
            "The Atlas API exception handling changed after INC-245. The team moved the checkout verification panel to the Atlas operations dashboard. The conditions for enabling the workaround still need to be documented.\n"
            "The rotation handoff also needs the new dashboard link in the handoff checklist. Review the published rotation handoff before the next shift."
        ),
        "change_reported": True,
    },
}


def lock_transfer(db, transfer):
    db.scalar(select(Transfer.id).where(Transfer.id == transfer.id).with_for_update())


def fingerprint(kind, title, body, change_reported=False):
    payload = json.dumps([kind, title, body, change_reported], ensure_ascii=False)
    return hashlib.sha256(payload.encode()).hexdigest()


def demo_events(db, transfer):
    recorded = {doc.digest for doc in related(db, Document, transfer.id)}
    return [
        {"id": key, "kind": value["kind"], "title": value["title"],
         "received": fingerprint(**value) in recorded}
        for key, value in DEMO_EVENTS.items()
    ]


def refresh_gaps(db, transfer, source=None, change_reported=False):
    documents = list(reversed(related(db, Document, transfer.id)))
    if source:
        # Put newly received passages first so that a capped evidence list includes them.
        documents = [source, *[doc for doc in documents if doc.id != source.id]]
    existing = {g.key: g for g in related(db, Gap, transfer.id)}
    candidates = list(ai.gap_candidates(transfer, documents))
    if source and change_reported:
        for responsibility in transfer.responsibilities:
            relevant = [reference(source, p) for p in source.passages if matches_term(p["text"], responsibility["terms"])]
            if relevant:
                if not any(g.title.startswith(responsibility["name"] + " ·") and g.status in {"resolved", "captured"} for g in existing.values()):
                    # A change can still require review before the first handover is published.
                    reason = "A source reports a workflow change. Confirm how this affects the registered procedure."
                else:
                    reason = "A source reports a workflow change that may affect previously captured or verified guidance."
                candidates.append((responsibility, f"Change:{source.id}", "reported process change", reason,
                                   "Review the evidence with the employee. Publish verified updated guidance if the change is confirmed.", relevant[:3]))

    created, updated = [], []
    for responsibility, category, topic, reason, action, evidence in candidates:
        key = hashlib.sha256(f'{responsibility["name"].casefold()}:{category}'.encode()).hexdigest()
        reason = f"{reason} Priority follows the registered {responsibility['impact']} business impact."
        evidence = evidence or [{
            "kind": "scope", "id": transfer.id, "title": "Registered responsibility",
            "location": responsibility["name"], "excerpt": ", ".join(responsibility["terms"]),
        }]
        gap = existing.get(key)
        if gap:
            if gap.status == "open" and (gap.reason != reason or gap.evidence != evidence):
                gap.reason, gap.evidence = reason, evidence
                if source and any(item["id"] == source.id for item in evidence):
                    updated.append(gap)
            continue
        gap = Gap(
            transfer_id=transfer.id, key=key, title=f'{responsibility["name"]} · {topic}',
            category="Change review" if category.startswith("Change:") else category,
            priority=responsibility["impact"], reason=reason, action=action, evidence=evidence,
        )
        db.add(gap)
        created.append(gap)
    return created, updated


def save_source(db, user, transfer, *, kind, title, digest, passages, change_reported=False, repeatable=False):
    lock_transfer(db, transfer)
    existing = db.scalar(select(Document).where(Document.transfer_id == transfer.id, Document.digest == digest))
    if existing:
        if repeatable:
            return {"id": existing.id, "created": 0, "updated": 0, "gap_id": None, "duplicate": True}
        raise HTTPException(409, "This document was already uploaded.")

    source = Document(
        transfer_id=transfer.id, name=title, kind=kind, digest=digest,
        passages=passages, findings=ai.extraction(passages),
    )
    db.add(source)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        if repeatable:
            existing = db.scalar(select(Document).where(Document.transfer_id == transfer.id, Document.digest == digest))
            if existing:
                return {"id": existing.id, "created": 0, "updated": 0, "gap_id": None, "duplicate": True}
        raise HTTPException(409, "This source was already received.") from None

    created, updated = refresh_gaps(db, transfer, source, change_reported)
    actions = {"event": "Captured a work event", "update": "Captured an employee update"}
    audit(db, user, transfer.id, actions.get(kind, "Uploaded and extracted a source"))
    audit(db, user, transfer.id, "Analyzed knowledge gaps")
    commit(db)
    linked = [gap for gap in [*created, *updated] if any(item["id"] == source.id for item in gap.evidence)]
    linked.sort(key=lambda gap: gap.category not in {"Change review", "Exception"})
    return {"id": source.id, "created": len(created), "updated": len(updated),
            "gap_id": linked[0].id if linked else None, "duplicate": False}


def capture_text(db, user, transfer, *, kind, title, body, change_reported=False):
    passages = extract("capture.txt", body.encode())
    label = "Event note" if kind == "event" else "Employee update"
    for passage in passages:
        passage["location"] = f'{label} · {passage["location"]}'
    return save_source(
        db, user, transfer, kind=kind, title=title, passages=passages,
        digest=fingerprint(kind, title, body, change_reported), change_reported=change_reported,
        repeatable=True,
    )
