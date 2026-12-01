<div align="center">
  <img src="./assets/continuityai-banner.svg" alt="continuityAI — Capture on-call decisions and practice the handoff." width="100%">
  <p>continuityAI turns the reasoning behind an on-call decision into a handover the employee can verify. The new joiner can ask questions about the published guidance, practice a related incident, and see which criteria their response covers.</p>
  <p><strong>Hack After Hours 2026 · Future of Work / Productivity · Team Hack After Claude</strong></p>
  <p>
    <img src="https://img.shields.io/badge/React-19-087EA4?style=for-the-badge&amp;logo=react&amp;logoColor=white" alt="React 19">
    <img src="https://img.shields.io/badge/FastAPI-Python-047857?style=for-the-badge&amp;logo=fastapi&amp;logoColor=white" alt="FastAPI">
    <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=for-the-badge&amp;logo=postgresql&amp;logoColor=white" alt="PostgreSQL 18">
    <img src="https://img.shields.io/badge/Frontend-Vercel-171717?style=for-the-badge&amp;logo=vercel&amp;logoColor=white" alt="Frontend on Vercel">
    <img src="https://img.shields.io/badge/Backend%20%26%20DB-Render-5341C2?style=for-the-badge" alt="Backend and database on Render">
  </p>
  <p><a href="#live-deployment">Live Deployment</a> · <a href="#system-architecture">Architecture</a> · <a href="#ai-and-data-analytics">AI &amp; Data</a> · <a href="#key-features">Key Features</a> · <a href="#tech-stack">Tech Stack</a> · <a href="#local-development-setup">Local Setup</a></p>
</div>

## Live Deployment

| Layer | Service | What to open |
| --- | --- | --- |
| Frontend | React on Vercel | [Open the guided demo](https://continuity-ai-hackafterclaude.vercel.app/demo/login). Start as **Maya Chen**, then switch to **Leo Martins** in the same tab. |
| Backend API | FastAPI on Render | [Check the API configuration](https://continuity-ai-hackafterclaude.vercel.app/api/config) through the public Vercel URL. The hosted app reports demo mode, offline AI, and FAISS retrieval for the full workspace. |
| Database | PostgreSQL 18 on Render | [Render database dashboard](https://dashboard.render.com/d/dpg-dc71kjnlk1mc73c8957g-a) requires Render access. The `continuity-demo-db` instance contains the app’s demo schema. Local runs default to SQLite. |

[Read the hackathon pitch deck (PDF)](pitch/Continuity_AI_Final_Pitch.pdf)

## Problem and Solution

**Track.** Future of Work / Productivity. The prototype helps on-call teams transfer operational judgment and check whether a new joiner can apply it.

A runbook can describe how to hand off an incident and still leave the next engineer guessing when to wait, escalate, or confirm ownership. In the fictional Atlas API handoff, Maya explains why she waited for acknowledgement before closing the handoff. She reviews the resulting guidance before sharing it. Leo can then test his understanding in a similar incident and use the rubric feedback to prepare for supervised practice.

<details>
<summary>Walk through the Atlas API handoff</summary>

| Step | What to show |
| --- | --- |
| **Capture** | Sign in as Maya, select **Add handoff context**, then **Wait for acknowledgement**. Open the recorded shift update to see examples of redaction. |
| **Discover** | Open **Review captured decision** from the notification. Inspect the dependency map, the gap hypothesis, and its supporting evidence. |
| **Extract** | Select **Answer follow-up**. Use **Use sample answer** and **Record response** for both turns. The second question uses the selected decision and the first answer. |
| **Preserve** | Expand **See extracted reasoning and sources**, review the editable draft and rubric, tick the verification checkbox, and select **Verify and publish**. |
| **Transfer** | Select **Back to sign-in**, then **New joiner**, then **Sign in as Leo Martins**. Select **Ask assistant** to see the published guidance and its citation. |
| **Verify and train** | Select **Open scenario** and **Check understanding**. The built-in sample covers one of two criteria. Open **Review targeted practice**, select **Use revised sample**, and choose **Reassess** to see both criteria covered in the revised sample. |

Use **Restart demo** in Maya’s workspace for a fresh rehearsal. **Privacy and audit trail** shows the recorded events available to each role.

</details>

## System Architecture

The Atlas rehearsal has two roles. Maya captures and verifies the decision, then Leo asks about the published guidance and practices a related incident.

```mermaid
---
config:
  themeVariables:
    fontSize: "19px"
  flowchart:
    padding: 22
    rankSpacing: 48
    wrappingWidth: 325
---
flowchart TB
    accTitle: Hosted continuityAI guided demo
    accDescr: Maya and Leo use the React app on Vercel. Guided demo requests reach FastAPI on Render, which reads and writes encrypted rehearsal state in Render PostgreSQL.

    people(["Maya · Employee<br/>Leo · New joiner"]):::people

    subgraph web["Frontend · Vercel"]
        ui["React + Vite<br/>Handoff and onboarding screens"]:::frontend
    end

    subgraph services["Backend API · Render"]
        api["FastAPI · Guided demo<br/>Capture and verify guidance<br/>Retrieve answers and score practice"]:::backend
    end

    subgraph data["Database · Render"]
        db[("PostgreSQL 18<br/>Encrypted rehearsal payloads")]:::database
    end

    people -->|Use the demo| web
    web <-->|REST · /api/journey| services
    services <-->|SQLAlchemy reads and writes| data

    classDef people fill:#334155,stroke:#94A3B8,stroke-width:1.5px,color:#FFFFFF
    classDef frontend fill:#1E3A8A,stroke:#93C5FD,stroke-width:1.5px,color:#FFFFFF
    classDef backend fill:#065F46,stroke:#6EE7B7,stroke-width:1.5px,color:#FFFFFF
    classDef database fill:#5B21B6,stroke:#C4B5FD,stroke-width:1.5px,color:#FFFFFF
    style web fill:#17243C,stroke:#58779D,color:#E2E8F0
    style services fill:#122E2B,stroke:#4E8379,color:#E2E8F0
    style data fill:#27203E,stroke:#78669E,color:#E2E8F0
```

- **Capture and verify.** FastAPI redacts basic email and credential patterns from guided inputs, runs the interview with local rules, and saves Maya’s verified guidance in the Fernet-encrypted rehearsal payload.
- **Retrieve and practice.** The same API uses local text search to answer from the published guidance, checks Leo’s response against the rubric, and saves his attempts for reassessment.
- **Run locally.** The default demo uses SQLite.

## AI and Data Analytics

The guided demo uses the Atlas runbook, shift update, and recorded decision to identify what Maya needs to explain. Her verified answer then becomes the source Leo can retrieve. His scenario score identifies which parts of the handoff he should practice next. The guided flow runs locally on the server without a model API key.

| Component | What it does and why | How we tested it |
| --- | --- | --- |
| Evidence and gap detection | Compares the work event and matching runbook passages against rules for procedures, decisions, and exceptions. Each hypothesis links to an excerpt so Maya can see what prompted the question. | The Atlas fixture produces a decision gap and dependency-map node. In the full workspace, ingesting a follow-up adds source evidence and opens a change review. |
| Contextual interview | The selected handoff action supplies the opening question. Local rules use Maya’s first answer to pick the next question, which can ask what to do if ownership is never acknowledged. Maya reviews the draft before sharing it. | Tests exercise both handoff decisions and assert that the second question changes with the decision and answer. The integration test publishes the employee-reviewed draft. |
| Source-grounded retrieval | Matches Leo’s question against the published note and returns a cited excerpt when terms overlap. An unrelated question gets an insufficient-evidence response, leaving the published guidance as the basis for the answer. | The integration test checks a cited answer about incident ownership and an unrelated question that returns no citations. |
| Rubric scoring and targeted practice | Checks the free-text response for configured signals covering incident context and ownership acknowledgement. Missed criteria drive practice guidance and give Leo something specific to address on reassessment. | The built-in sample covers **1 of 2** criteria. The revised sample covers **2 of 2**. The test checks the practice guidance and the saved attempts. These are fixture results. |

The [workflow suite](tests/test_workflow.py) checks the guided path with outbound HTTP blocked. The optional provider tests use simulated Gemini and OpenAI responses to verify request handling, including Gemini retry and offline recovery and OpenAI structured output. The offline rubric estimates coverage using text signals and is sensitive to phrasing.

## Key Features

- **Capture decisions with evidence.** The guided demo prompts Maya after a simulated handoff decision. The full workspace accepts work updates and PDF, TXT, DOCX, and CSV uploads, and uses source excerpts to refresh gap hypotheses and the dependency graph.
- **Turn an interview into a reviewed handover.** A contextual follow-up asks the employee to explain a decision. The employee edits and publishes the guided draft. In the full workspace, the employee verifies the draft and a manager publishes it.
- **Retrieve published guidance with citations.** The guided assistant uses local text search. The full workspace uses FAISS over hashed text vectors, with NumPy similarity search when FAISS is unavailable.
- **Practice and reassess.** The new joiner submits a free-text response, sees criterion-level feedback, and can try again. Offline scores estimate rubric coverage from configured text signals, so phrasing can affect the result.
- **Manage a transfer.** The full workspace supports role-based access, assigned transfers, activity history, DOCX handover export, and a management report.

## Tech Stack

Frontend versions are resolved in [`package-lock.json`](package-lock.json). Python ranges come from [`requirements.txt`](requirements.txt).

| Layer | Libraries and versions |
| --- | --- |
| Frontend | React and React DOM 19.3.1, React Router DOM 7.18.7, Tailwind CSS 4.3.5, React Flow 12.12.1, Recharts 2.15.4, Lucide React 0.468.0 |
| Backend | Python 3.12 for local setup, FastAPI `>=0.115,<1`, Uvicorn `>=0.34,<1`, Pydantic `>=2.9,<3`, NetworkX `>=3.4,<4`, NumPy `>=1.25,<3`, FAISS CPU `>=1.11,<2` (Windows `1.11.0.post1`), pypdf `>=6,<8`, cryptography `>=44,<51` |
| Database | SQLite for local demo, PostgreSQL 18 on Render, SQLAlchemy `>=2.0,<2.1`, Psycopg `>=3.2,<4` |
| Deployment & Tooling | Vercel frontend, Render API and PostgreSQL, Node.js 22 for local setup, Vite 6.4.6, TypeScript 5.9.3, Rollup WASM 4.69.0, pytest `>=8,<10` |

## Repository Structure

```text
assets/       Animated README banner
backend/      FastAPI routes, SQLAlchemy models, retrieval and scoring
demo/         Fictional Atlas work records
frontend/     React views for the guided demo and full workspace
pitch/        Final pitch PDF and slide sources
scripts/      Frontend build verification
tests/        Workflow integration tests
```

## Local Development Setup

Install **Node.js 22** with npm, **Python 3.12**, and Git. Clone the repository.

```bash
git clone https://github.com/Chirudeva-Reddy/hah26-hackafterclaude.git
cd hah26-hackafterclaude
```

1. Create a Python virtual environment and install the backend dependencies.
2. Install the locked frontend dependencies and build the UI.
3. Start FastAPI. It creates and seeds the local demo database and serves the built React app.

**macOS or Linux**

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci
npm run build
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

<details>
<summary>Windows PowerShell commands</summary>

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

</details>

Open [the local guided demo](http://127.0.0.1:8000/demo), choose **Current employee**, and sign in as Maya. The default setup needs no `.env` file. For frontend hot reload, leave FastAPI running, start `npm run dev` in another terminal, and open [the Vite dev server](http://127.0.0.1:5173/demo). Vite proxies `/api` to port 8000.

<details>
<summary>Environment variables, API routes, and checks</summary>

Copy [`.env.example`](.env.example) to `.env` only when adding settings. The example lists `GEMINI_API_KEY`. The other keys below are read by the backend.

| Variable | When to set it |
| --- | --- |
| `GEMINI_API_KEY` | Enable Gemini for the [local quick rehearsal](http://127.0.0.1:8000/demo/quick). |
| `GEMINI_MODEL` | Override the quick rehearsal’s default `gemini-3.1-flash-lite`. |
| `CONTINUITY_MODE` | Defaults to `demo`. Set to `live` for an unseeded workspace. |
| `DEMO_DATABASE_URL` | Override the demo database, which defaults to `data/demo.db` on SQLite. |
| `DATABASE_URL` | Required in live mode. Use a separate SQLite database or a PostgreSQL URL with the `postgresql+psycopg` driver. |
| `CONTINUITY_JOURNEY_ENCRYPTION_KEY` | Set a Fernet key for saved guided runs. The local default is generated in `data/journey.key`. |
| `OPENAI_API_KEY` | Enable optional OpenAI features in live mode. Demo mode also requires `CONTINUITY_DEMO_OPENAI=true`. |
| `OPENAI_MODEL` | Override the full workspace’s default `gpt-4.1-mini`. |
| `CONTINUITY_DEMO_OPENAI` | Set to `true` to allow the full workspace demo to use a configured OpenAI key. |

For live-mode manager setup, run the following with the virtual environment’s Python. The command prompts for a password.

```bash
python -m backend.seed --manager-email manager@example.com --manager-name "Workspace Manager"
```

Open [interactive API docs](http://127.0.0.1:8000/docs) for request schemas. `/api/config` reports mode and retrieval, `/api/journey` drives the guided demo, `/api/pitch` drives the quick rehearsal, and `/api/transfers` serves the full workspace.

Run `npm run build` to type-check and verify the frontend bundle. Run `.venv/bin/python -m pytest -q` (PowerShell `.\.venv\Scripts\python.exe -m pytest -q`) for the workflow suite. The suite uses temporary SQLite databases and exercises the guided handoff, permissions, uploads, and concurrent edits.

</details>

## Data, Models, and Credits

| Resource | Use and attribution |
| --- | --- |
| Atlas API demo fixtures | Team-authored fictional [work records](demo/), [seed data](backend/seed.py), and [guided scenario and rubric](backend/journey.py). The repository uses these fixtures as its demo dataset and specifies no separate dataset license. |
| Google Gemini Developer API | Optional model `gemini-3.1-flash-lite` generates the opening question for the separate quick rehearsal. Access is governed by the [Gemini API terms](https://ai.google.dev/gemini-api/terms). |
| OpenAI Responses API | Optional model `gpt-4.1-mini` provides structured responses in the full workspace, including interview prompts and rubric evaluation. Access is governed by the [OpenAI Services Agreement](https://openai.com/policies/services-agreement/). The [OpenAI Python SDK](https://github.com/openai/openai-python) uses Apache-2.0. |

<details>
<summary>Library and asset licenses</summary>

| Libraries and assets | License and attribution |
| --- | --- |
| [React and React DOM](https://github.com/facebook/react), [React Router](https://github.com/remix-run/react-router), [Tailwind CSS and its Vite plugin](https://github.com/tailwindlabs/tailwindcss), [React Flow](https://github.com/xyflow/xyflow), [Recharts](https://github.com/recharts/recharts) | MIT |
| [Lucide icons](https://github.com/lucide-icons/lucide) | ISC, with MIT credit for Feather portions |
| [Vite](https://github.com/vitejs/vite), [Vite React plugin](https://github.com/vitejs/vite-plugin-react), [Rollup WebAssembly](https://github.com/rollup/rollup), [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped) | MIT |
| [TypeScript](https://github.com/microsoft/TypeScript), [python-multipart](https://github.com/Kludex/python-multipart) | Apache-2.0 |
| [FastAPI](https://github.com/fastapi/fastapi), [SQLAlchemy](https://github.com/sqlalchemy/sqlalchemy), [Pydantic](https://github.com/pydantic/pydantic), [pytest](https://github.com/pytest-dev/pytest) | MIT |
| [Uvicorn](https://github.com/Kludex/uvicorn), [NetworkX](https://github.com/networkx/networkx), [pypdf](https://github.com/py-pdf/pypdf), [python-dotenv](https://github.com/theskumar/python-dotenv), [HTTPX](https://github.com/encode/httpx) | BSD-3-Clause |
| [FAISS](https://github.com/facebookresearch/faiss) and [FAISS CPU wheels](https://github.com/kyamagu/faiss-wheels), [NumPy](https://github.com/numpy/numpy) | FAISS MIT. NumPy BSD-3-Clause, with bundled notices in its distribution |
| [SQLite](https://www.sqlite.org/copyright.html), [PostgreSQL](https://www.postgresql.org/about/licence/), [Psycopg](https://github.com/psycopg/psycopg) | SQLite public domain, PostgreSQL License, Psycopg LGPL-3.0-only |
| [cryptography](https://github.com/pyca/cryptography) (Fernet encryption of the guided demo run) | Apache-2.0 or BSD-3-Clause |
| Pitch deck background art from [Slidesgo](https://slidesgo.com) | [Slidesgo template usage and attribution terms](https://slidesgo.com/faqs). The deck’s Q&A slide credits Slidesgo. |
| [python-pptx](https://github.com/scanny/python-pptx), [PyYAML](https://github.com/yaml/pyyaml), [lxml](https://github.com/lxml/lxml) | Deck build tooling. python-pptx and PyYAML are MIT. lxml is BSD-3-Clause. |
| [Mermaid](https://github.com/mermaid-js/mermaid), [Shields.io](https://github.com/badges/shields) | README diagram and badges. Mermaid is MIT. Shields.io is MIT or Apache-2.0. |
| [DM Sans](https://fontsource.org/fonts/dm-sans) by Colophon Foundry and [Manrope](https://fontsource.org/fonts/manrope) by Mikhail Sharanda, packaged by Fontsource | SIL Open Font License 1.1. Font files are served locally |

See [`package-lock.json`](package-lock.json) and [`requirements.txt`](requirements.txt) for dependency details and consult upstream notices for bundled components.

</details>

## Team

| Member | Project role |
| --- | --- |
| Riyan Bhargava | Prototype engineering and repository maintenance |
| Sanya | Product research and problem framing |
| Chirudeva | Workflow design and demo testing |
| Frreya Mehta | Pitch development and visual communication |
