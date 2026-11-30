import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from secrets import token_urlsafe
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from backend import db, gemini, intelligence, journey, local_ai, main, pitch, security, seed
from backend.documents import export_docx, extract
from backend.main import app

TD = "/api/transfers/northstar-platform"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    engine = create_engine(f"sqlite:///{tmp_path / 'test.db'}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    sessions = sessionmaker(engine, expire_on_commit=False)
    for module in [db, security, seed]:
        monkeypatch.setattr(module, "Session", sessions)
    monkeypatch.setattr(db, "engine", engine)
    with TestClient(app) as http:
        yield http
    engine.dispose()


def as_role(client, role):
    response = client.post(f"/api/demo/{role}")
    assert response.status_code == 200, response.text
    return {"Authorization": "Bearer " + response.json()["token"]}


def test_corrupted_frontend_chunk_shows_recovery_message(client, monkeypatch, tmp_path):
    dist = tmp_path / "dist"
    assets = dist / "assets"
    assets.mkdir(parents=True)
    files = {
        "index.html": b'<script type="module" src="/assets/demo.js"></script>',
        "assets/demo.js": b'export const ready = true;',
    }
    for name, data in files.items():
        (dist / name).write_bytes(data)
    manifest = {name: hashlib.sha256(data).hexdigest() for name, data in files.items()}
    (dist / "asset-integrity.json").write_text(json.dumps(manifest))
    monkeypatch.setattr(main, "dist", dist)
    response = client.get("/demo")
    assert response.status_code == 200 and response.headers["cache-control"] == "no-store"

    (assets / "demo.js").write_bytes(bytes(len(files["assets/demo.js"])))
    response = client.get("/demo")
    assert response.status_code == 503 and "npm run build" in response.text
    assert client.get("/api/config").status_code == 200


def test_guided_demo_connects_capture_to_verified_reassessment(client, monkeypatch):
    from cryptography.fernet import Fernet
    key = Fernet(Fernet.generate_key())
    monkeypatch.setattr(journey, "cipher", lambda: key)

    def reject_outbound_requests(_transport, request):
        pytest.fail(f"The guided demo tried to contact {request.url.host}")

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", reject_outbound_requests)
    assert client.post("/api/journey").status_code == 401
    assert client.post("/api/journey", headers=as_role(client, "manager")).status_code == 403
    sign_in = as_role(client, "departing")
    joiner = as_role(client, "replacement")
    assert client.get("/api/me", headers=sign_in).json()["name"] == "Maya Chen"
    assert client.get("/api/me", headers=joiner).json()["name"] == "Leo Martins"
    assert client.post("/api/journey", headers=joiner).status_code == 403
    run = client.post("/api/journey", headers=sign_in).raise_for_status().json()
    path = "/api/journey/" + run["id"]
    employee = {**sign_in, "X-Continuity-Demo": run["token"]}
    assert {source["type"] for source in run["sources"]} == {"sop", "update"}
    assert "example.invalid" not in str(run["sources"])
    assert client.get(path, headers={"X-Continuity-Demo": run["token"]}).status_code == 401
    assert client.get(path, headers={**sign_in, "X-Continuity-Demo": "wrong"}).status_code == 403
    assert client.get(path, headers=joiner).status_code == 404

    def advance(state, role, action, text=""):
        response = client.patch(path, headers=role, json={"version":state["version"], "action":action, "text":text})
        return response.raise_for_status().json()

    run = advance(run, employee, "decision", "ack")
    assert "acknowledgement" in run["questions"][0]["text"]
    assert any(item["id"] == "Decision" for item in run["gaps"])
    assert any(node["id"] == "decision" for node in run["graph"]["nodes"])
    assert client.get(path, headers=joiner).status_code == 404
    run = advance(run, employee, "reply", run["sample_reply"] + " Contact me at owner@example.invalid.")
    assert run["questions"][1]["source"] == "Local rules"
    assert "never acknowledges" in run["questions"][1]["text"]
    assert "owner@example.invalid" not in str(run["replies"])
    run = advance(run, employee, "reply", run["sample_reply"])
    assert any(item["label"] == "Mistake to avoid" and item["text"] for item in run["outline"])
    run = advance(run, employee, "verify", run["draft"])
    verified = run["note"]
    assert client.patch(path, headers=employee, json={"version":run["version"],"action":"ask","text":"Who owns it?"}).status_code == 403
    assert client.post("/api/logout", headers=sign_in).status_code == 204
    assert client.get(path, headers=employee).status_code == 401
    run = client.get(path, headers=joiner).raise_for_status().json()
    assert run["role"] == "joiner" and run["note"] == verified
    assert not any(run[field] for field in ("replies", "sources", "questions", "draft", "gaps", "decision", "audit"))
    assert client.patch(path, headers=joiner, json={"version":run["version"],"action":"verify","text":"unauthorized edit"}).status_code == 403
    run = advance(run, joiner, "ask", "How do I configure VPN certificates?")
    assert "insufficient evidence" in run["assistant"]["text"]
    assert run["assistant"]["sources"] == []
    run = advance(run, joiner, "ask", "Why wait for incident ownership acknowledgement?")
    assert run["assistant"]["sources"] and run["assistant"]["text"] == verified
    assert run["assistant"]["method"] == "Local text search"
    run = advance(run, joiner, "assess", run["sample_response"])
    assert run["attempts"][0]["score"] == 50 and run["attempts"][0]["training"]
    run = advance(run, joiner, "assess", run["sample_response"])
    assert [item["score"] for item in run["attempts"]] == [50, 100]
    assert client.post("/api/logout", headers=joiner).status_code == 204
    assert client.get(path, headers=joiner).status_code == 401
    with db.Session() as session:
        stored = session.get(db.JourneyRun, run["id"])
        assert "incident" not in stored.payload.casefold()
        assert "duty lead" in key.decrypt(stored.payload.encode()).decode()


def test_guided_follow_up_changes_with_decision_and_answer():
    assert "Once you page the duty lead" in local_ai.follow_up("escalate", "I paged the duty lead.")
    assert "I checked the incident timeline." in local_ai.follow_up("ack", "I checked the incident timeline.")


def test_one_minute_demo_keeps_event_note_and_assessment_in_one_run(client, monkeypatch):
    created = client.post("/api/pitch")
    assert created.status_code == 201
    run = created.json()
    path = "/api/pitch/" + run["id"]
    assert "acknowledge" in run["question"] and run["note"] is None
    assert run["question_provider"] == "offline"
    assert client.patch(path, json={"action":"assess", "text":run["example_response"], "version":1}).status_code == 409

    note = run["example_note"] + " Keep the incident owner visible."
    saved = client.patch(path, json={"action":"share", "text":note, "version":1})
    assert saved.status_code == 200 and saved.json()["note"] == note
    assert client.patch(path, json={"action":"share", "text":"Different note", "version":1}).status_code == 409
    low = client.patch(path, json={"action":"assess", "text":"I would post the affected service and incident link.", "version":saved.json()["version"]}).json()
    assert low["result"]["earned"] == 1 and low["result"]["total"] == 2
    high = client.patch(path, json={"action":"assess", "text":run["example_response"], "version":low["version"]}).json()
    assert high["result"]["earned"] == 2 and high["result"]["total"] == 2
    assert client.get(path).json()["note"] == note
    assert client.post("/api/pitch").json()["note"] is None

    monkeypatch.setattr(pitch, "MODE", "live")
    assert client.post("/api/pitch").status_code == 404
    assert client.get(path).status_code == 404


@pytest.mark.parametrize("temporary_error", [False, True])
def test_gemini_question_is_generated_from_the_event_and_persisted(client, monkeypatch, temporary_error):
    credential = token_urlsafe(24)
    monkeypatch.setenv("GEMINI_API_KEY", credential)
    monkeypatch.setenv("GEMINI_MODEL", gemini.DEFAULT_MODEL)
    calls = []
    question = "Why did you wait for the next engineer before closing the Atlas handoff?"

    def fake_post(url, *, headers, json, timeout):
        calls.append(url)
        assert url.startswith("https://generativelanguage.googleapis.com/v1beta/models/")
        assert headers["x-goog-api-key"] == credential and credential not in url
        assert "Fictional Atlas API incident" in json["contents"][0]["parts"][0]["text"]
        assert json["generationConfig"]["responseMimeType"] == "application/json"
        if temporary_error and len(calls) == 1:
            return httpx.Response(503, request=httpx.Request("POST", url))
        return httpx.Response(200, request=httpx.Request("POST", url), json={"candidates":[
            {"finishReason":"STOP", "content":{"parts":[{"text":gemini.HandoffFollowUp(question=question).model_dump_json()}]}},
        ]})

    monkeypatch.setattr(gemini.httpx, "post", fake_post)
    result = client.post("/api/pitch")
    assert credential not in result.text
    run = result.json()
    assert run["question"] == question and run["question_provider"] == "gemini"
    path = "/api/pitch/" + run["id"]
    assert client.get(path).json()["question"] == question
    assert client.patch(path, json={"action":"share", "text":run["example_note"], "version":run["version"]}).json()["question_provider"] == "gemini"
    assert len(calls) == (2 if temporary_error else 1)


def test_pitch_recovers_when_gemini_is_unavailable(client, monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", token_urlsafe(24))

    def unavailable(url, **kwargs):
        return httpx.Response(429, request=httpx.Request("POST", url))

    monkeypatch.setattr(gemini.httpx, "post", unavailable)
    response = client.post("/api/pitch")
    assert response.status_code == 201
    assert response.json()["question_provider"] == "offline"


def test_complete_transfer(client):
    manager = as_role(client, "manager")
    employee = as_role(client, "departing")
    successor = as_role(client, "replacement")
    assert client.get(TD).status_code == 401
    assert client.post(TD + "/analyze", headers=successor).status_code == 403
    file = Path("demo/follow-up-incident.txt")
    uploaded = client.post(TD + "/documents", headers=employee, files={"file": (file.name, file.read_bytes())}, data={"kind": "ticket", "authorized": "true"})
    assert uploaded.status_code == 201, uploaded.text
    evidence = client.get(TD + "/evidence", headers=manager, params={"q":"connection acquisition latency"})
    assert evidence.status_code == 200 and any(hit["title"] == file.name for hit in evidence.json())
    assert client.get(TD + "/documents/" + uploaded.json()["id"], headers=successor).status_code == 403
    assert client.post(TD + "/analyze", headers=manager).status_code == 200
    state = client.get(TD, headers=manager).json()
    gap = next(g for g in state["gaps"] if g["title"] == "Database incident response · troubleshooting procedure")
    assert gap["priority"] == "critical" and gap["evidence"]
    initial_resolved = state["metrics"]["resolved"]
    started = client.post(TD + "/interviews", headers=manager, json={"gap_id": gap["id"]})
    assert started.status_code == 201, started.text
    interview = TD + "/interviews/" + started.json()["id"]
    assert client.post(interview + "/turns", headers=manager, json={"action": "answer", "text": "Some answer", "version": 1}).status_code == 403
    answer = client.post(interview + "/turns", headers=employee, json={"action": "answer", "text": "Restart the connection pool.", "version": 1})
    assert answer.status_code == 200, answer.text
    assert "signals" in answer.json()["turns"][-1]["text"]
    assert client.post(interview + "/turns", headers=employee, json={"action": "skip", "version": 1}).status_code == 409
    corrected = "Check connection pool saturation and PostgreSQL latency. If PostgreSQL is healthy, restart the pool one instance at a time and verify checkout latency. Escalate to the database on-call if latency remains elevated."
    assert client.post(interview + "/turns", headers=employee, json={"action": "correct", "text": corrected, "version": answer.json()["version"]}).status_code == 200
    captured = client.post(interview + "/capture", headers=employee)
    assert captured.status_code == 200, captured.text
    assert client.post(interview + "/capture", headers=employee).json() == captured.json()
    kid = captured.json()["id"]
    handover = TD + "/knowledge/" + kid
    draft = next(k for k in client.get(TD, headers=employee).json()["knowledge"] if k["id"] == kid)
    assert corrected in draft["sections"]["troubleshooting"]
    assert len([s for s in draft["sources"] if s["kind"] == "interview"]) == 1
    assert client.patch(handover, headers=manager, json={"action": "publish", "version": 1}).status_code == 409
    assert client.get(handover + "/download", headers=successor).status_code == 404
    assert not client.post(TD + "/assistant", headers=successor, json={"question":"What PostgreSQL saturation checks are approved?"}).json()["citations"]
    verify = client.patch(handover, headers=employee, json={"action": "verify", "version": 1})
    assert verify.status_code == 200, verify.text
    publish = client.patch(handover, headers=manager, json={"action": "publish", "version": verify.json()["version"], "resolve_gap": True})
    assert publish.status_code == 200, publish.text
    downloadable = client.get(handover + "/download", headers=successor)
    assert corrected in " ".join(p["text"] for p in extract("handover.docx", downloadable.content))
    cited = client.post(TD + "/assistant", headers=successor, json={"question":"When do I restart the connection pool during an incident?"}).json()
    assert any(corrected == c["text"] for c in cited["citations"])
    unrelated = client.post(TD + "/assistant", headers=successor, json={"question":"What is the cafeteria breakfast menu?"}).json()
    assert not unrelated["sufficient"] and not unrelated["citations"]
    scenario = client.post(TD + "/scenarios", headers=manager, json={"knowledge_id": kid})
    assert scenario.status_code == 201, scenario.text
    sid = scenario.json()["id"]
    draft_scenario = next(s for s in client.get(TD, headers=employee).json()["scenarios"] if s["id"] == sid)
    assert all(k["id"] != sid for k in client.get(TD, headers=successor).json()["scenarios"])
    route = TD + "/scenarios/" + sid
    approved = client.patch(route, headers=employee, json={k:draft_scenario[k] for k in ("title", "prompt", "criteria", "version")} | {"approved": True})
    assert approved.status_code == 200, approved.text
    assert "criteria" not in next(s for s in client.get(TD, headers=successor).json()["scenarios"] if s["id"] == sid)
    result = client.post(route + "/attempts", headers=successor, json={"response":"I would wait."})
    assert result.status_code == 201, result.text
    assert result.json()["score"] == 0 and result.json()["training"]
    success = client.post(route + "/attempts", headers=successor, json={"response":corrected})
    assert success.json()["score"] == 100
    final_state = client.get(TD, headers=manager).json()
    assert final_state["metrics"]["resolved"] == initial_resolved + 1
    assert len(final_state["attempts"]) == 3 and final_state["graph"]["edges"]
    assert any(a["action"] == "Published verified handover" for a in final_state["activity"])


def test_assignment_authorization_and_logout(client):
    manager = as_role(client, "manager")
    payload = {"name":"Avery Lane", "email":"avery@northstar.example", "password":token_urlsafe(24), "role":"replacement"}
    assert client.post("/api/accounts", headers=manager, json=payload).status_code == 201
    login = client.post("/api/login", json={"email":payload["email"], "password":payload["password"]})
    assert login.status_code == 200
    avery = {"Authorization":"Bearer " + login.json()["token"]}
    assert client.get("/api/transfers", headers=avery).json() == []
    assert client.get(TD, headers=avery).status_code == 404
    assert client.post(TD + "/assistant", headers=avery, json={"question":"What handovers exist?"}).status_code == 404
    assert client.post("/api/logout", headers=avery).status_code == 204
    assert client.get("/api/me", headers=avery).status_code == 401


def test_document_formats_and_validation(client):
    manager = as_role(client, "manager")
    docx = export_docx([("Title", "Release Control"), (None, "Check the rollout before requesting approval.")])
    assert any("rollout" in p["text"] for p in extract("release.docx", docx))
    assert extract("incidents.csv", b"ticket,impact\nINC-42,timeout\n")[0]["location"] == "Row 2"
    writer = PdfWriter()
    page = writer.add_blank_page(width=300, height=300)
    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 10 150 Td (Atlas incident evidence) Tj ET")
    page[NameObject("/Contents")] = stream
    page[NameObject("/Resources")] = DictionaryObject({
        NameObject("/Font"): DictionaryObject({
            NameObject("/F1"): DictionaryObject({NameObject("/BaseFont"): NameObject("/Helvetica"), NameObject("/Subtype"): NameObject("/Type1")})
        })
    })
    pdf = BytesIO()
    writer.write(pdf)
    assert extract("incident.pdf", pdf.getvalue())[0]["text"] == "Atlas incident evidence"
    route = TD + "/documents"
    upload = {"file": ("local.docx", docx)}
    assert client.post(route, headers=manager, files=upload, data={"kind":"sop","authorized":"false"}).status_code == 422
    assert client.post(route, headers=manager, files=upload, data={"kind":"sop","authorized":"true"}).status_code == 201
    assert client.post(route, headers=manager, files=upload, data={"kind":"sop","authorized":"true"}).status_code == 409
    assert client.post(route, headers=manager, files={"file":("bad.pdf",b"invalid")}, data={"kind":"sop","authorized":"true"}).status_code == 422


def test_only_one_concurrent_interview_reply(client):
    employee = as_role(client, "departing")
    gap = next(g for g in client.get(TD, headers=employee).json()["gaps"] if g["status"] == "open")
    interview = client.post(TD + "/interviews", headers=employee, json={"gap_id":gap["id"]}).json()["id"]

    def reply(text):
        return client.post(TD + "/interviews/" + interview + "/turns", headers=employee, json={"action":"answer","text":text,"version":1}).status_code

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(reply, ["Check the counters", "Inspect the queue"])) == [200,409]


def test_openai_structured_request_uses_schema_and_disables_storage(monkeypatch):
    def parse(**kwargs):
        assert kwargs["store"] is False
        assert kwargs["text_format"] is intelligence.InterviewNext
        assert "input" in kwargs and "Check latency" in kwargs["input"][1]["content"]
        return SimpleNamespace(output_parsed=intelligence.InterviewNext(question="Which latency threshold matters?"))

    monkeypatch.setattr(intelligence, "AI_MODE", "openai")
    monkeypatch.setattr(intelligence, "client", lambda: SimpleNamespace(responses=SimpleNamespace(parse=parse)))
    gap = SimpleNamespace(title="Database incident response", action="Capture an example")
    turns = [{"speaker": "employee", "action": "answer", "text": "Check latency"}]
    assert intelligence.next_question(gap, turns) == "Which latency threshold matters?"


def test_continuous_capture_updates_graph_and_gaps_without_publishing(client):
    manager = as_role(client, "manager")
    employee = as_role(client, "departing")
    successor = as_role(client, "replacement")
    demo = TD + "/capture/demo"
    state = client.get(TD, headers=manager).json()
    assert state["metrics"]["events"] == 0 and state["metrics"]["employee_updates"] == 0
    assert not any(event["received"] for event in client.get(demo, headers=manager).json())
    assert client.get(demo, headers=successor).status_code == 403
    captured = client.post(demo + "/atlas-incident", headers=manager)
    assert captured.status_code == 201, captured.text
    event = captured.json()
    assert event["created"] >= 1 and event["gap_id"]
    repeated = client.post(demo + "/atlas-incident", headers=manager)
    assert repeated.status_code == 200 and repeated.json()["duplicate"]
    assert repeated.json()["id"] == event["id"]
    update = client.post(demo + "/engineer-update", headers=employee).json()
    assert update["created"] >= 1 and update["updated"] >= 1
    state = client.get(TD, headers=manager).json()
    assert state["metrics"]["events"] == state["metrics"]["employee_updates"] == 1
    assert all(item["received"] for item in client.get(demo, headers=manager).json())
    gap = next(gap for gap in state["gaps"] if gap["id"] == event["gap_id"])
    assert gap["category"] == "Exception"
    assert {event["id"], update["id"]} <= {source["id"] for source in gap["evidence"]}
    assert next(g for g in state["gaps"] if g["id"] == update["gap_id"])["category"] == "Change review"
    graph = state["graph"]
    assert any(edge["target"] == event["id"] and edge["source"].startswith("process-") for edge in graph["edges"])
    snapshot = client.get(TD, headers=successor).json()
    assert snapshot["documents"] == []
    assert [item["title"] for item in snapshot["knowledge"]] == ["On-call rotation handoff"]
    payload = {"kind":"update", "title":"Shift note", "body":"Atlas API checkout escalated to platform support.", "authorized":False}
    assert client.post(TD + "/capture", headers=employee, json=payload).status_code == 422
    payload["authorized"] = True
    assert client.post(TD + "/capture", headers=successor, json=payload).status_code == 403
    posted = client.post(TD + "/capture", headers=employee, json=payload)
    assert posted.status_code == 201
    assert client.get(TD + "/documents/" + posted.json()["id"], headers=manager).json()["kind"] == "update"
