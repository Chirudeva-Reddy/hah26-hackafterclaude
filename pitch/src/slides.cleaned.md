# Continuity AI — hackathon pitch (cleaned source)

Single source of truth for `pitch/dist/presentation.pptx`. Each slide is one
fenced `yaml` block; `pitch/scripts/build_pptx.py` reads only those blocks.
Edit copy here, then run `python pitch/scripts/build_pptx.py`.

Follows the Hack After Hours pitch guide: 5 min live, then 3 min of judges' questions.
Problem ~1 min → Demo ~2 min → AI / data ~1 min → Impact ~1 min. Track: Future of Work.
Slides 9–12 are an appendix for the Q&A; skip them in the 5-minute run.

## 1. Title

```yaml
layout: title
transition: {type: fade, dur: 0.5}
kicker: Future of Work
title: Continuity AI
subtitle: Organizational knowledge transfer
tagline: Employees leave. Their knowledge shouldn't.
notes: 5 seconds. Track — Future of Work. Open with the tagline, then move.
```

## 2. Problem (~40 s)

```yaml
layout: stats
kicker: Problem Statement
transition: {type: morph, dur: 1.0}
title: Expertise leaves when people leave
intro: "Who is affected: successors and their managers. When experienced employees resign, retire or change roles, they lose years of practical knowledge, decision-making experience and problem-solving techniques."
stats:
  - {value: 84%, label: of surveyed senior leaders are concerned about knowledge loss from retiring employees}
  - {value: 41%, label: of surveyed organizations rarely or never capture knowledge from departing retirees}
  - {value: 8%, label: of surveyed organizations consistently capture knowledge from departing retirees}
costs_label: Business consequences
costs: [Loss of undocumented expertise, Longer employee onboarding, Repeated mistakes and operational disruptions, Heavy dependency on a few experienced people]
source: "Source: APQC, The Great Retirement: Knowledge Loss, AI and the Workforce Shift (2025). Global survey, not UAE-specific."
notes: |
  30 seconds. Who is affected: the departing expert, the successor who inherits the work,
  and the manager who owns the risk. Lead with 84%, land on 8%, then the consequences.
  https://www.apqc.org/resource-library/resource-listing/great-retirement-knowledge-loss-ai-and-workforce-shift-survey
  https://www.apqc.org/resource-library/resource/navigating-great-retirement-km-ai
```

## 3. Existing tools (~15 s)

```yaml
layout: table
kicker: Existing Solutions and Limitations
transition: {type: morph, dur: 0.8}
title: Storing knowledge isn't transferring it
head: [Today's tools, Where they fall short]
rows:
  - [Handover documents, Rushed. Miss the reasoning.]
  - [Notion / Confluence, Only as good as what people write]
  - [Enterprise AI search (RAG), Can't retrieve what was never captured]
  - [Learning platforms, Generic. Not organization-specific.]
  - [Tacivo / AI capture tools, Strong capture. We add successor verification.]
notes: |
  15 seconds. Category-level limitations, not verified absence of features.
  Tacivo: https://tacivo.com/ and https://tacivo.com/docs
```

## 4. Solution (~15 s)

```yaml
layout: loop
kicker: Proposed Solution
transition: {type: morph, dur: 0.8}
title: One loop, expert to successor
steps:
  - {n: "01", name: Continuous capture, body: Record decisions as work happens}
  - {n: "02", name: Gap detection, body: Flag critical undocumented expertise}
  - {n: "03", name: Adaptive interviews, body: Extract unwritten practical knowledge}
  - {n: "04", name: Verified knowledge base, body: Human-reviewed and source-linked}
  - {n: "05", name: Knowledge transfer, body: Personalized handover plus AI assistant}
  - {n: "06", name: Scenario verification, body: Test. Retrain. Reassess.}
footer: Offline by default. Employees verify drafts before anything is shared.
notes: |
  15 seconds. Walk the snake: capture, discover, extract, preserve, transfer, verify.
  Then: "Let me show you." Switch to the demo.
```

## 5. Live demo (~2 min)

```yaml
layout: closing
transition: {type: morph, dur: 1.2}
kicker: Live demo
title: Maya hands over on-call to Leo
tagline: Capture. Verify. Transfer. Assess.
notes: |
  120 seconds. Atlas API on-call handoff (fictional data).
  1. Incident event triggers Maya's prompt; she explains why she waited for acknowledgement.
  2. Maya verifies the redacted draft; the manager publishes it.
  3. Leo asks the assistant and gets a cited answer.
  4. Leo answers the scenario: context only scores 1 of 2; with acknowledgement 2 of 2.
  Central message: we capture why experts act, transfer it, and check the successor understood.
```

## 6. AI / data component (~1 min)

```yaml
layout: ai
kicker: AI & Data Component
transition: {type: morph, dur: 1.0}
title: Four AI parts, each one tested
parts:
  - {name: Gap detection, does: Matches responsibilities against SOPs and flags undocumented steps, tested: A new incident adds evidence and opens a change review}
  - {name: Contextual capture, does: A work event triggers the prompt and the answer picks the follow-up, tested: Gemini follow-up is saved; offline prompt if the API fails}
  - {name: Grounded retrieval, does: Answers only from the published handover with citations, tested: Cites the source or says evidence is insufficient}
  - {name: Scenario scoring, does: Scores the new joiner's answer against the expert's rubric, tested: Context only scores 1 of 2; with acknowledgement 2 of 2}
evidence: "13 automated tests pass (pytest), covering capture to reassessment end to end."
caption: "Guided demo runs fully offline: rule-based follow-ups, keyword retrieval, rubric scoring. Full workspace adds FAISS search and optional OpenAI; Gemini powers the quick rehearsal."
notes: |
  55 seconds. AI is the core loop, not an add-on: it decides what to ask, what is
  missing, what to answer and whether the successor understood.
  Tests: python -m pytest -q (13 passed) and npm run build. Rubric results are fixtures.
  Limits: phrase variation can affect the offline score, so use it to plan practice.
  If asked "isn't this just rules?": the demo is deliberately offline and inspectable;
  the same interfaces take FAISS semantic search and an LLM (OpenAI gpt-4.1-mini in the
  full workspace, Gemini Flash-Lite in the quick rehearsal). Gap flags and scores are
  hypotheses for human review, not verdicts.
```

## 7. Impact & next steps (~1 min)

```yaml
layout: impact
kicker: Impact & Next Steps
transition: {type: morph, dur: 0.8}
title: Who benefits, and what we build next
benefits:
  label: Who benefits
  items:
    - {k: Departing experts, v: Hand over during everyday work}
    - {k: New joiners, v: Practice real scenarios with feedback}
    - {k: Managers, v: See gaps and readiness before handover}
    - {k: Organizations, v: Keep critical know-how when people move}
next:
  label: What we build next
  items:
    - {k: Pilot integrations, v: Connect real incident and work systems}
    - {k: Self-hosted LLM, v: Keep inference inside the company}
    - {k: Company sign-in, v: Managed identity and secure retention}
    - {k: Rubric validation, v: Test scoring on real reviewed answers}
measure: "Success measures: critical gaps closed, and more rubric criteria covered after practice."
notes: |
  40 seconds. Feasibility: the prototype already runs the full loop on fictional data;
  a pilot swaps simulated events for real integrations.
```

## 8. Thank you / Q&A

```yaml
layout: closing
transition: {type: morph, dur: 1.0}
kicker: Thank you
title: Questions?
tagline: Team Hack After Claude
team: Riyan Bhargava · Sanya · Chirudeva · Frreya Mehta
credit: Template art by Slidesgo
notes: 5 seconds, then 3 minutes of judges' questions. Appendix slides follow.
```

## 9. Appendix — Capture (drill-down of steps 01–03)

```yaml
layout: rows
kicker: Continuous Knowledge Capture & Extraction
transition: {type: morph, dur: 1.0}
title: Don't wait until employees leave
rows:
  - {n: "01", name: Continuous capture, body: Short AI check-ins after key events}
  - {n: "02", name: Gap detection, body: Find single points of knowledge failure}
  - {n: "03", name: Adaptive interviews, body: Targeted follow-ups. Expert-reviewed answers.}
takeaway: Continuous, not last-minute.
caption: Authorized work records only. No employee surveillance.
notes: |
  Appendix for Q&A. Captures what was decided and why, alternatives, mistakes, lessons.
  Authorized triggers and employee-confirmed micro-interviews — not surveillance.
```

## 10. Appendix — Transfer + verify (drill-down of steps 04–06)

```yaml
layout: flow
kicker: Knowledge Transfer & Verification
transition: {type: morph, dur: 1.0}
title: Captured isn't transferred
kb: {n: "04", name: Verified knowledge base, body: Procedures and decision reasoning}
transfer: {n: "05", name: Handover + AI assistant, body: Personalized and source-grounded}
assess: {n: "06", name: Scenario assessment, body: Against expert-approved criteria}
pass: {name: Understanding shown, body: Supervised practice}
fail: {name: Gaps remain, body: Retrain and reassess}
usp: Closed-loop transfer
usp_body: "Our edge: we test whether successors can apply it."
notes: |
  Appendix for Q&A. Assessment indicates demonstrated knowledge, not guaranteed
  competence. If gaps remain: retrain, then reassess.
```

## 11. Appendix — Architecture & privacy (what is built)

```yaml
layout: privacy
kicker: Privacy-First Architecture
transition: {type: morph, dur: 0.8}
title: Offline by default, verified by people
arch_label: Built in the prototype
arch:
  top: {name: Work events and documents, body: "Incidents, SOPs and uploads"}
  left: {name: Gap rules, body: Evidence graph}
  right: {name: FAISS retrieval, body: Cited answers}
  bottom: {name: React + FastAPI app, body: SQLite and rubric scoring}
controls:
  - {k: Access, v: Role-based access and approval before publishing (full workspace)}
  - {k: Protection, v: Encrypted demo run and redacted drafts}
  - {k: Oversight, v: Audit logs (full workspace) and employee verification}
  - {k: AI, v: Offline rules by default; OpenAI and Gemini optional}
caption: "Stack: React · TypeScript · FastAPI · SQLite · NetworkX · FAISS · OpenAI / Gemini (optional). Pilot: self-hosted LLM."
notes: |
  Appendix for Q&A. With a Gemini or OpenAI key configured, relevant authorized text
  goes to that provider (OpenAI with response storage disabled). Offline mode keeps
  processing local. Self-hosted inference is a pilot item, not built yet.
```

## 12. Appendix — Differentiation

```yaml
layout: compare
kicker: What Makes Us Different?
transition: {type: morph, dur: 0.8}
title: Beyond knowledge preservation
head: [Feature, Traditional KM, Tacivo, Continuity AI]
rows:
  - [Knowledge documentation, ✓, ✓, ✓]
  - [Adaptive AI interviews, —, ✓, ✓]
  - [Continuous knowledge capture, Manual, ✓, ✓]
  - [Decision reasoning extraction, Manual, ✓, ✓]
  - [Knowledge dependency visualization, Varies, Not confirmed, ✓]
  - [Scenario-based successor assessment, Varies, Not confirmed, ✓]
  - [Personalized retraining and reassessment, Varies, Not confirmed, ✓]
  - [Fully local AI deployment, Varies, Not confirmed, Proposed]
note: Tacivo already supports continuous capture, AI interviews, connected knowledge bases and knowledge-risk assessments.
claim: "Our differentiation: closed-loop successor assessment — we test whether the successor can apply the knowledge, then retrain."
caption: "Unconfirmed competitor features are not necessarily absent. Source: tacivo.com / tacivo.com/docs"
notes: |
  Appendix for Q&A. "Not confirmed" means not verified publicly; do not claim exclusivity.
```
