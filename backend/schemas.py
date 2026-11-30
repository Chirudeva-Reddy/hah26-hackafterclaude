from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Long = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=8000)]
Role = Literal["manager", "departing", "replacement"]
Impact = Literal["critical", "medium", "low"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Credentials(Input):
    model_config = ConfigDict(str_strip_whitespace=False)

    email: str = Field(min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=1, max_length=128)


class Account(Credentials):
    name: Short
    role: Role
    password: str = Field(min_length=10, max_length=128)


class Responsibility(Input):
    name: Short
    project: Short
    system: Short
    impact: Impact
    terms: list[Short] = Field(min_length=1, max_length=10)


class TransferInput(Input):
    employee_id: str
    replacement_id: str
    title: Short
    team: Short
    overview: Long
    responsibilities: list[Responsibility] = Field(min_length=1, max_length=30)
    due: date


class InterviewInput(Input):
    gap_id: str


class CaptureInput(Input):
    kind: Literal["event", "update"]
    title: Short
    body: Long
    authorized: bool
    change_reported: bool = False


class TurnInput(Input):
    action: Literal["answer", "correct", "skip", "outside"]
    text: str = Field(default="", max_length=4000)
    version: int = Field(ge=1)


SECTIONS = {
    "overview": "Role overview",
    "responsibilities": "Daily responsibilities",
    "procedures": "Standard operating procedures",
    "troubleshooting": "Troubleshooting",
    "decisions": "Decision-making rules",
    "mistakes": "Common mistakes",
    "exceptions": "Exceptional situations",
    "escalation": "Escalation procedures",
    "practices": "Best practices",
}


class ReviewInput(Input):
    action: Literal["save", "verify", "publish", "return"]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=180)] | None = None
    sections: dict[str, str] | None = None
    resolve_gap: bool = False
    version: int = Field(ge=1)


class Query(Input):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1500)]
    context: list[Annotated[str, StringConstraints(min_length=3, max_length=1500)]] = Field(default_factory=list, max_length=3)


class ScenarioInput(Input):
    knowledge_id: str


class Criterion(Input):
    label: Short
    guidance: Long
    signals: list[Short] = Field(min_length=1, max_length=12)


class ScenarioReview(Input):
    title: Short
    prompt: Long
    criteria: list[Criterion] = Field(min_length=1, max_length=10)
    version: int = Field(ge=1)
    approved: bool = False


class ResponseInput(Input):
    response: Long


class GapReview(Input):
    dismiss: bool | None = None
    resolution_id: str | None = None
