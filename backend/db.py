import os
import secrets
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import JSON, DateTime, ForeignKey, String, Text, UniqueConstraint, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
MODE = os.getenv("CONTINUITY_MODE", "demo")
if MODE not in {"demo", "live"}:
    raise RuntimeError("CONTINUITY_MODE must be demo or live.")
url = os.getenv("DATABASE_URL")
if MODE == "demo":
    url = os.getenv("DEMO_DATABASE_URL") or f"sqlite:///{ROOT / 'data' / 'demo.db'}"
elif not url or "demo.db" in url.casefold():
    raise RuntimeError("Live mode requires a separate DATABASE_URL.")
if url.startswith("sqlite:///") and not url.endswith(":memory:"):
    Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
engine = create_engine(url, pool_pre_ping=True, connect_args={"check_same_thread": False} if url.startswith("sqlite") else {})
if url.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def sqlite_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA busy_timeout=5000")
Session = sessionmaker(engine, expire_on_commit=False)


def uid():
    return secrets.token_hex(12)


def utc():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Record(Base):
    __abstract__ = True
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc)


class User(Record):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(16))
    password: Mapped[str] = mapped_column(String(250))


class Login(Record):
    __tablename__ = "logins"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    digest: Mapped[str] = mapped_column(String(64), unique=True)
    expires: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Transfer(Record):
    __tablename__ = "transfers"
    employee_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    replacement_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    title: Mapped[str] = mapped_column(String(120))
    team: Mapped[str] = mapped_column(String(100))
    overview: Mapped[str] = mapped_column(Text)
    responsibilities: Mapped[list] = mapped_column(JSON)
    due: Mapped[str] = mapped_column(String(10))


class Document(Record):
    __tablename__ = "documents"
    __table_args__ = (UniqueConstraint("transfer_id", "digest"),)
    transfer_id: Mapped[str] = mapped_column(ForeignKey("transfers.id"), index=True)
    name: Mapped[str] = mapped_column(String(255))
    kind: Mapped[str] = mapped_column(String(24))
    digest: Mapped[str] = mapped_column(String(64))
    passages: Mapped[list] = mapped_column(JSON)
    findings: Mapped[list] = mapped_column(JSON)


class Gap(Record):
    __tablename__ = "gaps"
    __table_args__ = (UniqueConstraint("transfer_id", "key"),)
    transfer_id: Mapped[str] = mapped_column(ForeignKey("transfers.id"), index=True)
    key: Mapped[str] = mapped_column(String(64))
    title: Mapped[str] = mapped_column(String(180))
    category: Mapped[str] = mapped_column(String(40))
    priority: Mapped[str] = mapped_column(String(16))
    reason: Mapped[str] = mapped_column(Text)
    action: Mapped[str] = mapped_column(Text)
    evidence: Mapped[list] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(16), default="open")


class Interview(Record):
    __tablename__ = "interviews"
    transfer_id: Mapped[str] = mapped_column(ForeignKey("transfers.id"), index=True)
    gap_id: Mapped[str] = mapped_column(ForeignKey("gaps.id"))
    turns: Mapped[list] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(20), default="active")
    version: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": version}


class Knowledge(Record):
    __tablename__ = "knowledge"
    transfer_id: Mapped[str] = mapped_column(ForeignKey("transfers.id"), index=True)
    gap_id: Mapped[str | None] = mapped_column(ForeignKey("gaps.id"))
    interview_id: Mapped[str | None] = mapped_column(ForeignKey("interviews.id"), unique=True)
    title: Mapped[str] = mapped_column(String(180))
    sections: Mapped[dict] = mapped_column(JSON)
    sources: Mapped[list] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(20), default="draft")
    version: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": version}


class Scenario(Record):
    __tablename__ = "scenarios"
    transfer_id: Mapped[str] = mapped_column(ForeignKey("transfers.id"), index=True)
    knowledge_id: Mapped[str] = mapped_column(ForeignKey("knowledge.id"))
    title: Mapped[str] = mapped_column(String(180))
    prompt: Mapped[str] = mapped_column(Text)
    criteria: Mapped[list] = mapped_column(JSON)
    approved: Mapped[bool] = mapped_column(default=False)
    version: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": version}


class Attempt(Record):
    __tablename__ = "attempts"
    transfer_id: Mapped[str] = mapped_column(ForeignKey("transfers.id"), index=True)
    scenario_id: Mapped[str] = mapped_column(ForeignKey("scenarios.id"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    response: Mapped[str] = mapped_column(Text)
    result: Mapped[dict] = mapped_column(JSON)


class Audit(Record):
    __tablename__ = "audit"
    transfer_id: Mapped[str] = mapped_column(ForeignKey("transfers.id"), index=True)
    actor: Mapped[str] = mapped_column(String(100))
    action: Mapped[str] = mapped_column(String(160))


class PitchRun(Record):
    __tablename__ = "pitch_runs"
    note: Mapped[str | None] = mapped_column(Text)
    response: Mapped[str | None] = mapped_column(Text)
    result: Mapped[dict | None] = mapped_column(JSON)
    version: Mapped[int] = mapped_column(default=1, nullable=False)
    __mapper_args__ = {"version_id_col": version}


class PitchQuestion(Base):
    __tablename__ = "pitch_questions"
    run_id: Mapped[str] = mapped_column(ForeignKey("pitch_runs.id"), primary_key=True)
    text: Mapped[str] = mapped_column(String(240))


class JourneyRun(Record):
    __tablename__ = "journey_runs"
    employee_token: Mapped[str] = mapped_column(String(64))
    joiner_token: Mapped[str | None] = mapped_column(String(64))
    payload: Mapped[str] = mapped_column(Text)
    version: Mapped[int] = mapped_column(default=1, nullable=False)
    __mapper_args__ = {"version_id_col": version}


class Workspace(Base):
    __tablename__ = "workspace"
    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    mode: Mapped[str] = mapped_column(String(10))


def initialize():
    Base.metadata.create_all(engine)
    with Session.begin() as db:
        workspace = db.get(Workspace, 1)
        if workspace is None:
            db.add(Workspace(mode=MODE))
        elif workspace.mode != MODE:
            raise RuntimeError("This database belongs to a different workspace mode.")
