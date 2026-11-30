# Continuity AI — hackathon pitch (cleaned source)

Single source of truth for `pitch/dist/presentation.pptx`. Each slide is one
fenced `yaml` block; `pitch/scripts/build_pptx.py` reads only those blocks.
Edit copy here, then run `python pitch/scripts/build_pptx.py`.

Timing: ~2.5 min of slides + ~2.5 min live demo. Track: Future of Work.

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

## 2. Problem

```yaml
layout: stats
kicker: Problem Statement
transition: {type: push, dir: u, dur: 0.6}
title: Expertise leaves when people leave
stats:
  - {value: 84%, label: Leaders worried about retiree knowledge loss}
  - {value: 41%, label: Rarely or never capture}
  - {value: 8%, label: Capture it consistently}
costs: [Tacit expertise lost, Slower onboarding, Repeated mistakes, Single-person dependencies]
source: "Source: APQC, The Great Retirement survey (2025). Global, not UAE-specific."
notes: |
  25 seconds. Lead with 84%, land on 8%. Then the four costs in one breath.
  https://www.apqc.org/resource-library/resource-listing/great-retirement-knowledge-loss-ai-and-workforce-shift-survey
  https://www.apqc.org/resource-library/resource/navigating-great-retirement-km-ai
```

## 3. Existing tools

```yaml
layout: table
kicker: Existing Solutions and Limitations
transition: {type: fade, dur: 0.4}
title: Storing knowledge isn't transferring it
head: [Today's tools, Where they fall short]
rows:
  - [Handover documents, Rushed. Miss the reasoning.]
  - [Notion / Confluence, Only as good as what people write]
  - [Enterprise RAG chatbots, Can't retrieve what was never captured]
  - [Learning platforms, Generic. Not organization-specific.]
  - [Tacivo / AI capture tools, Strong capture. We add successor verification.]
notes: |
  20 seconds. Category-level limitations, not verified absence of features.
  Tacivo: https://tacivo.com/ and https://tacivo.com/docs
```

## 4. Solution

```yaml
layout: loop
kicker: Proposed Solutions
transition: {type: push, dir: l, dur: 0.6}
title: One loop, expert to successor
steps:
  - {n: "01", name: Continuous capture, body: Record decisions as work happens}
  - {n: "02", name: Gap detection, body: Flag critical undocumented expertise}
  - {n: "03", name: Adaptive interviews, body: Extract unwritten practical knowledge}
  - {n: "04", name: Verified knowledge base, body: Human-reviewed and source-linked}
  - {n: "05", name: Knowledge transfer, body: Personalized handover plus AI assistant}
  - {n: "06", name: Scenario verification, body: Test. Retrain. Reassess.}
footer: Privacy-first. Runs on company-controlled local AI.
notes: |
  25 seconds. Walk the snake: capture, discover, extract, preserve, transfer, verify.
  Continuity AI captures, organizes, preserves and transfers knowledge — and checks
  whether successors can apply it.
```

## 5. Capture (drill-down of steps 01–03)

```yaml
layout: rows
transition: {type: morph, dur: 1.0}
title: Don't wait until employees leave
rows:
  - {n: "01", name: Continuous capture, body: Short AI check-ins after key events}
  - {n: "02", name: Gap detection, body: Find single points of knowledge failure}
  - {n: "03", name: Adaptive interviews, body: Targeted follow-ups. Expert-reviewed answers.}
takeaway: Continuous, not last-minute.
caption: Authorized work records only. No employee surveillance.
notes: |
  25 seconds. Captures what was decided and why, alternatives, mistakes, lessons.
  Compares responsibilities against documentation to find undocumented procedures.
  Authorized triggers and employee-confirmed micro-interviews — not surveillance.
```

## 6. Transfer + verify (drill-down of steps 04–06) — primary USP

```yaml
layout: flow
transition: {type: morph, dur: 1.0}
title: Captured ≠ transferred
kb: {n: "04", name: Verified knowledge base, body: Procedures and decision reasoning}
transfer: {n: "05", name: Handover + AI assistant, body: Personalized and source-grounded}
assess: {n: "06", name: Scenario assessment, body: Against expert-approved criteria}
pass: {name: Understanding shown, body: Supervised practice}
fail: {name: Gaps remain, body: Retrain and reassess}
usp: Closed-loop transfer
usp_body: "Our edge: we test whether successors can apply it."
notes: |
  25 seconds. Primary USP. Assessment indicates demonstrated knowledge, not
  guaranteed competence. If gaps remain: retrain, then reassess.
```

## 7. Privacy

```yaml
layout: privacy
transition: {type: fade, dur: 0.4}
title: Your knowledge stays in-house
arch_label: Proposed · company-controlled
arch:
  top: {name: Authorized org data, body: Documents and interviews}
  left: {name: Local LLM, body: Inference}
  right: {name: Local vector DB, body: Retrieval}
  bottom: {name: Continuity AI app, body: Employees and successors}
controls:
  - {k: Access, v: Role-based permissions}
  - {k: Protection, v: Encryption and data redaction}
  - {k: Oversight, v: Audit logs and human review}
  - {k: Independence, v: No external AI APIs}
caption: "Stack: React · FastAPI · Ollama · local LLMs · vector DB · RAG"
notes: |
  15 seconds. Proposed local-first architecture. Reduces privacy risk; does not
  guarantee complete security, and is not a claim of current implementation.
  Also: knowledge graphs, local embedding models.
```

## 8. Differentiation

```yaml
layout: compare
transition: {type: fade, dur: 0.4}
title: Where we're different
head: [Capability, Traditional KM, Tacivo, Continuity AI]
rows:
  - [Dependency mapping, Varies, Not confirmed, ✓]
  - [Successor scenario assessment, Varies, Not confirmed, ✓]
  - [Retrain and reassess loop, Varies, Not confirmed, ✓]
  - [Fully local AI, Varies, Not confirmed, Proposed]
caption: "Tacivo already covers capture and AI interviews. Ours are proposed; “not confirmed” = not publicly verified. Source: tacivo.com"
notes: |
  10 seconds. Shared ground (documentation, interviews, continuous capture,
  decision extraction) omitted — all three or two of three cover it.
  Differentiation is the combination: proactive risk detection, continuous
  decision capture, closed-loop successor assessment, local AI. Don't claim exclusivity.
```

## 9. Demo

```yaml
layout: closing
transition: {type: push, dir: u, dur: 0.6}
kicker: Live demo
title: From human expertise to organizational intelligence
tagline: Capture. Preserve. Transfer. Verify.
credit: Template art by Slidesgo
notes: |
  150 seconds. Say "Let's see it" and switch to the demo.
  Central message: Continuity AI captures why experts know what they know,
  transfers it, and checks the successor understood it.
```
