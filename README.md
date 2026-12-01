<div align="center">
  <img src="./assets/continuityai-banner.svg" alt="continuityAI — Capture on-call decisions and practice the handoff." width="100%">
  <p>continuityAI turns on-call decisions into verified handovers and gives new joiners a scenario to practice with rubric feedback.</p>
  <p><strong>Hack After Hours 2026 · Future of Work / Productivity · Team Hack After Claude</strong></p>
  <p>
    <img src="https://img.shields.io/badge/React-19-087EA4?style=for-the-badge&amp;logo=react&amp;logoColor=white" alt="React 19">
    <img src="https://img.shields.io/badge/FastAPI-Python-047857?style=for-the-badge&amp;logo=fastapi&amp;logoColor=white" alt="FastAPI">
    <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=for-the-badge&amp;logo=postgresql&amp;logoColor=white" alt="PostgreSQL 18">
    <img src="https://img.shields.io/badge/Frontend-Vercel-171717?style=for-the-badge&amp;logo=vercel&amp;logoColor=white" alt="Frontend on Vercel">
    <img src="https://img.shields.io/badge/Backend%20%26%20DB-Render-5341C2?style=for-the-badge" alt="Backend and database on Render">
  </p>
  <p><a href="#live-deployment">Live Deployment</a> · <a href="#high-level-deployment-architecture">High-Level Architecture</a> · <a href="#low-level-component-architecture">Low-Level Design</a> · <a href="#repository-structure">Repository Structure</a> · <a href="#ai-and-data-analytics">AI &amp; Data</a> · <a href="#key-features">Key Features</a> · <a href="#tech-stack">Tech Stack</a> · <a href="#local-development-setup">Local Setup</a></p>
</div>

## Live Deployment

| Layer | Service | Access |
| --- | --- | --- |
| Frontend | React on Vercel | [Open the guided demo](https://continuity-ai-hackafterclaude.vercel.app/demo/login) |
| Backend | FastAPI on Render | [Public API configuration](https://continuity-ai-hackafterclaude.vercel.app/api/config) via Vercel |
| Database | PostgreSQL 18 on Render | [Render dashboard](https://dashboard.render.com/d/dpg-dc71kjnlk1mc73c8957g-a) (sign-in required) |

**Direct Render URL placeholder** `https://<your-continuityai-backend>.onrender.com`

[Read the hackathon pitch deck (PDF)](pitch/Continuity_AI_Final_Pitch.pdf)

## Problem and Solution

**Track · Future of Work / Productivity**

Runbooks list steps. On-call engineers still need to know when to wait, escalate, or confirm ownership. In the Atlas API demo, Maya explains and verifies a handoff decision. Leo asks about the published guidance, then practices a similar incident and gets feedback.

<details>
<summary>Try the Atlas API handoff</summary>

Use the same browser tab for both roles.

1. **Capture and discover.** Sign in as Maya. Choose **Add handoff context**, **Wait for acknowledgement**, then **Review captured decision**. Inspect the gap and its evidence.
2. **Extract and publish.** Choose **Answer follow-up**. Use and record the sample answers. Review the draft and rubric, tick the verification checkbox, and choose **Verify and publish**.
3. **Transfer and reassess.** Go **Back to sign-in**, sign in as Leo, and choose **Ask assistant**. Open the scenario, check understanding, then review targeted practice and reassess with the revised sample.

</details>

## System Architecture

### High-Level Deployment Architecture

```mermaid
---
config:
  flowchart:
    rankSpacing: 32
    nodeSpacing: 24
    wrappingWidth: 195
---
flowchart LR
    accTitle: Hosted continuityAI deployment
    accDescr: React on Vercel reaches FastAPI on Render through the same-origin API. FastAPI stores records in PostgreSQL and can call Gemini or OpenAI in the optional modes.

    subgraph web["Frontend (Vercel)"]
        ui["React + Vite<br/>Demo and workspace"]:::frontend
    end
    subgraph api["Backend API (Render)"]
        server["FastAPI · Uvicorn<br/>Handover API"]:::backend
    end
    subgraph data["Database & Persistence (Render)"]
        db[("PostgreSQL 18<br/>Workspace records")]:::database
    end
    subgraph external["External AI / Third-Party APIs"]
        providers["Gemini API<br/>OpenAI Responses API"]:::external
    end

    web <-->|HTTPS / REST| api
    api <-->|SQLAlchemy| data
    api -.->|Optional HTTPS| external

    classDef frontend fill:#1D4ED8,stroke:#93C5FD,stroke-width:2px,color:#FFFFFF
    classDef backend fill:#047857,stroke:#6EE7B7,stroke-width:2px,color:#FFFFFF
    classDef database fill:#6D28D9,stroke:#DDD6FE,stroke-width:2px,color:#FFFFFF
    classDef external fill:#B45309,stroke:#FDE68A,stroke-width:2px,color:#FFFFFF
    style web fill:#17243C,stroke:#58779D,color:#E2E8F0
    style api fill:#122E2B,stroke:#4E8379,color:#E2E8F0
    style data fill:#27203E,stroke:#78669E,color:#E2E8F0
    style external fill:#3B2718,stroke:#9A704F,color:#E2E8F0
```

- **Browser.** React signs Maya and Leo in via `/api/demo/{role}` and runs the rehearsal via `/api/journey`.
- **API.** Vercel forwards requests to FastAPI on Render. Guided interviews, search, and scoring run on the server.
- **Storage.** SQLAlchemy stores the Fernet-encrypted guided payload in PostgreSQL. Local demos use SQLite by default.

### Low-Level Component Architecture

```mermaid
---
config:
  themeVariables:
    fontSize: "17px"
  flowchart:
    padding: 14
    rankSpacing: 28
    nodeSpacing: 22
    wrappingWidth: 270
---
flowchart TB
    accTitle: continuityAI frontend, backend, and persistence modules
    accDescr: Three browser flows connect to the FastAPI entrypoint and two demo routers. The routers call local processing or optional model clients and persist their own records through SQLAlchemy.

    subgraph frontendLayer["Frontend · frontend/"]
        direction TB
        app["main.tsx · App.tsx<br/>BrowserRouter and app routes"]:::frontend
        guided["GuidedDemo.tsx<br/>Guided pages, tab state, demoRequest"]:::frontend
        workspacePages["overview.tsx · sources.tsx<br/>capture.tsx · learn.tsx · PitchDemo.tsx"]:::frontend
        uiSupport["store.ts · components.tsx<br/>Workspace context and shared UI hooks"]:::frontend
        client["api.ts<br/>REST client and workspace bearer session"]:::frontend

        app -->|Routes /demo/*| guided
        app -->|Workspace and quick rehearsal routes| workspacePages
        workspacePages -->|Consumes shared UI| uiSupport
        workspacePages -->|Calls api and download| client
    end

    subgraph backendLayer["Backend · backend/"]
        direction TB
        entry["main.py · security.py · schemas.py<br/>FastAPI, bearer sessions, roles and validation"]:::backend
        journey["journey.py<br/>Guided rehearsal router"]:::backend
        pitch["pitch.py<br/>Quick rehearsal router"]:::backend
        guidedRules["local_ai.py<br/>Follow-ups and verified-note search"]:::backend
        workspaceLogic["collection.py · workspace.py<br/>Capture, access, graph and audit"]:::backend
        processing["documents.py · intelligence.py<br/>Extraction, retrieval and rubric scoring"]:::backend
        geminiAdapter["gemini.py<br/>HTTPX model client"]:::backend
        gemini["Google Gemini API"]:::external
        openai["OpenAI Responses API"]:::external

        entry -->|Registers /api/journey| journey
        entry -->|Workspace routes| workspaceLogic
        entry -->|Registers /api/pitch| pitch
        journey -->|Calls follow_up and note search| guidedRules
        workspaceLogic -->|Parses passages and refreshes gaps| processing
        pitch -->|Requests an opening question| geminiAdapter
        processing -.->|Structured response if enabled| openai
        geminiAdapter -.->|Fictional handoff if enabled| gemini
    end

    subgraph persistence["Data · SQLAlchemy"]
        direction TB
        orm["backend/db.py<br/>Engine, Session and ORM models"]:::database
        records[("PostgreSQL or SQLite<br/>users, logins, transfers, documents, gaps<br/>interviews, knowledge, scenarios, attempts, audit<br/>journey_runs, pitch_runs, pitch_questions, workspace")]:::database
        orm -->|Creates tables and reads or writes rows| records
    end

    frontendLayer -->|"REST · /api/journey, /api/pitch, /api/transfers"| backendLayer
    backendLayer -->|Reads sessions and persists workspace or rehearsal state| persistence

    classDef frontend fill:#1D4ED8,stroke:#93C5FD,stroke-width:2px,color:#FFFFFF
    classDef backend fill:#047857,stroke:#6EE7B7,stroke-width:2px,color:#FFFFFF
    classDef database fill:#6D28D9,stroke:#DDD6FE,stroke-width:2px,color:#FFFFFF
    classDef external fill:#B45309,stroke:#FDE68A,stroke-width:2px,color:#FFFFFF
    style frontendLayer fill:#17243C,stroke:#58779D,color:#E2E8F0
    style backendLayer fill:#122E2B,stroke:#4E8379,color:#E2E8F0
    style persistence fill:#27203E,stroke:#78669E,color:#E2E8F0
```

- **Request handling.** `main.py` initializes and seeds the demo. FastAPI dependencies check sessions, roles, and transfer access. Pydantic validates inputs. The guided router also checks rehearsal access.
- **Data flow.** A transfer groups evidence and gaps. An interview produces a handover. A published handover supplies the scenario, and each attempt records the user and scenario.
- **Model calls.** Gemini can generate the quick rehearsal question. OpenAI can supply structured output in the full workspace. Both demo routers score offline.

## AI and Data Analytics

The guided demo turns work records into questions, verified guidance, and practice feedback. It runs without a model API key.

| Component | What it does and why | Test evidence |
| --- | --- | --- |
| **Gap detection** | Matches events and runbook excerpts to rules for missing procedures, decisions, and exceptions. Source links show why a gap was flagged. | Atlas produces a decision gap and graph node. A follow-up event adds evidence and opens a change review. |
| **Contextual interview** | Uses Maya’s decision and first answer to ask about the reasoning or an exception. | Both decisions are tested. The guided test records two replies and publishes the reviewed draft. |
| **Cited retrieval** | Searches the verified note so Leo can trace the answer to its source. | An ownership question gets a citation. An unrelated question returns insufficient evidence. |
| **Rubric scoring** | Checks for incident context and ownership acknowledgement. Missed criteria guide practice. | The built-in sample covers **1 of 2** criteria. The revised sample covers **2 of 2**. Both fixture attempts are saved. |

The [workflow suite](tests/test_workflow.py) blocks outbound HTTP for the guided test and simulates Gemini and OpenAI responses in provider tests. Offline scores estimate rubric coverage and are sensitive to phrasing.

## Key Features

- **Capture evidence.** Add work updates and upload PDF, TXT, DOCX, or CSV files. Inspect sources, gaps, and the dependency graph.
- **Verify and publish.** Employees review handovers. In the full workspace, a manager publishes the verified draft.
- **Retrieve and practice.** Get cited answers from published guidance, review missed rubric criteria, and reassess. The full workspace uses FAISS or NumPy search over hashed text vectors.
- **Track progress.** Manage assigned transfers and roles, review activity and reports, and export handovers as DOCX.

## Tech Stack

Frontend versions are resolved in [`package-lock.json`](package-lock.json). Python ranges come from [`requirements.txt`](requirements.txt).

| Layer | Libraries and versions |
| --- | --- |
| Frontend | React and React DOM 19.3.1, React Router DOM 7.18.7, Tailwind CSS 4.3.5, React Flow 12.12.1, Recharts 2.15.4, Lucide React 0.468.0 |
| Backend | Python 3.12 for local setup, FastAPI `>=0.115,<1`, Uvicorn `>=0.34,<1`, Pydantic `>=2.9,<3`, NetworkX `>=3.4,<4`, NumPy `>=1.25,<3`, FAISS CPU `>=1.11,<2` (Windows `1.11.0.post1`), pypdf `>=6,<8`, cryptography `>=44,<51`, OpenAI SDK `>=1.75,<3`, HTTPX `>=0.28,<1` |
| Database | SQLite for local demo, PostgreSQL 18 on Render, SQLAlchemy `>=2.0,<2.1`, Psycopg `>=3.2,<4` |
| Deployment & Infrastructure | Vercel frontend, Render API and PostgreSQL, Node.js 22 for local setup, Vite 6.4.6, TypeScript 5.9.3, Rollup WASM 4.69.0, pytest `>=8,<10` |

## Repository Structure

<details>
<summary>Annotated file tree</summary>

```text
.
├── .env.example                           # Optional Gemini API key template
├── .github/                               # GitHub automation
│   └── workflows/                         # Build workflows
│       └── build-deck.yml                 # Builds and uploads the pitch PowerPoint
├── assets/                                # README artwork
│   └── continuityai-banner.svg            # Animated README banner
├── index.html                             # Browser entry document and React mount
├── package.json                           # Frontend dependencies and npm commands
├── package-lock.json                      # Resolved JavaScript dependencies
├── requirements.txt                       # Python runtime and test dependencies
├── tsconfig.json                          # TypeScript compiler configuration
├── vite.config.ts                         # React/Tailwind plugins and local /api proxy
├── frontend/                              # React pages, client state, and HTTP requests
│   ├── main.tsx                           # React mount, error boundary, BrowserRouter
│   ├── App.tsx                            # Landing, sign-in, shell, and lazy routes
│   ├── GuidedDemo.tsx                     # Atlas rehearsal, demo client, and tab state
│   ├── PitchDemo.tsx                      # Quick rehearsal route
│   ├── overview.tsx                       # Dashboard, employees, and progress report
│   ├── sources.tsx                        # Capture, evidence, gaps, and dependency map
│   ├── capture.tsx                        # Interview and handover review
│   ├── learn.tsx                          # Assistant, rubric editor, and assessments
│   ├── api.ts                             # Typed REST client, session, and downloads
│   ├── store.ts                           # Workspace provider contract and hook
│   ├── components.tsx                     # Shared UI and async action feedback hook
│   └── style.css                          # Application styles and typography
├── backend/                               # FastAPI, domain logic, and persistence
│   ├── main.py                            # FastAPI startup, workspace routes, and SPA serving
│   ├── journey.py                         # Guided router, rehearsal access, and encryption
│   ├── pitch.py                           # Quick rehearsal router and run state
│   ├── security.py                        # Passwords, bearer sessions, and role dependencies
│   ├── schemas.py                         # Pydantic request contracts
│   ├── collection.py                      # Source ingestion and evidence-driven gap refresh
│   ├── documents.py                       # PDF/TXT/DOCX/CSV parsing and DOCX export
│   ├── workspace.py                       # Transfer access, dependency graph, summaries, and audit
│   ├── local_ai.py                        # Guided question rules and text search
│   ├── intelligence.py                    # Gap rules, FAISS/NumPy, scoring, and optional OpenAI
│   ├── gemini.py                          # Gemini HTTP client for the quick rehearsal
│   ├── db.py                              # Engine configuration, ORM models, and schema startup
│   ├── seed.py                            # Fictional demo records and live manager bootstrap
│   └── frontend_build.py                  # Validates the built frontend before FastAPI serves it
├── demo/                                  # Fictional Atlas reports, runbook, and checklist
├── pitch/                                 # Pitch source files and submission artifacts
│   ├── Continuity_AI_Final_Pitch.pdf      # Hackathon deck
│   ├── src/                               # Slide copy, theme, and art
│   ├── scripts/build_pptx.py              # Generates the editable PowerPoint
│   └── dist/presentation.pptx             # Built PowerPoint
├── scripts/                               # Frontend build tooling
│   └── verify-build.mjs                   # Checks and records the frontend build contents
└── tests/                                 # Workflow regression suite
    └── test_workflow.py                   # API integration and scoring tests
```

</details>

### Frontend ↔ Backend Module Mapping

| Flow and UI file | Backend routes | Main records |
| --- | --- | --- |
| Guided demo · `GuidedDemo.tsx` | `main.py` · `POST /api/demo/{role}`<br/>`journey.py` · `/api/journey` | `User`, `Login`, `JourneyRun` |
| Quick rehearsal · `PitchDemo.tsx` | `pitch.py` · `/api/pitch` | `PitchRun`, optional `PitchQuestion` |
| Accounts and overview · `App.tsx`, `overview.tsx` | `main.py` · `/api/login`, `/api/accounts`, `/api/transfers` | `User`, `Login`, `Transfer` |
| Evidence and gaps · `sources.tsx` | `main.py` · `/api/transfers/{tid}`, `…/documents`, `…/capture` | `Document`, `Gap`, `Audit` |
| Interviews and handover · `capture.tsx` | `main.py` · `…/interviews/{iid}/turns`, `…/interviews/{iid}/capture`, `…/knowledge/{kid}` | `Interview`, `Gap`, `Knowledge`, `Audit` |
| Assistant and assessments · `learn.tsx` | `main.py` · `…/assistant`, `…/scenarios`, `…/scenarios/{sid}/attempts` | `Knowledge`, `Scenario`, `Attempt`, `Audit` |

Ellipses stand for `/api/transfers/{tid}`. See [FastAPI’s local API docs](http://127.0.0.1:8000/docs) for methods and schemas.

## Local Development Setup

Requires **Node.js 22** with npm, **Python 3.12**, and Git.

```bash
git clone https://github.com/Chirudeva-Reddy/hah26-hackafterclaude.git
cd hah26-hackafterclaude
```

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

FastAPI seeds SQLite and serves the [local guided demo](http://127.0.0.1:8000/demo). No `.env` is needed. For hot reload, keep FastAPI running and run `npm run dev` in another terminal. [Vite dev server](http://127.0.0.1:5173/demo)

<details>
<summary>Environment variables, API routes, and checks</summary>

For optional settings, copy [`.env.example`](.env.example) to `.env` and add the keys you need.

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

Create the live-mode manager with the virtual environment active.

```bash
python -m backend.seed --manager-email manager@example.com --manager-name "Workspace Manager"
```

Run `npm run build` to check the bundle and `python -m pytest -q` in the virtual environment to test the workflows.

</details>

## Data, Models, and Credits

| Resource | Use and attribution |
| --- | --- |
| Atlas API demo fixtures | Team-authored fictional [work records](demo/), [seed data](backend/seed.py), and [scenario and rubric](backend/journey.py). No separate dataset license is specified. |
| Google Gemini Developer API | `gemini-3.1-flash-lite` can generate the quick rehearsal’s opening question. [Gemini API terms](https://ai.google.dev/gemini-api/terms) |
| OpenAI Responses API | `gpt-4.1-mini` can generate structured responses in the full workspace. [Service terms](https://openai.com/policies/services-agreement/) · [Python SDK (Apache-2.0)](https://github.com/openai/openai-python) |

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

</details>

## Team

| Member | Project role |
| --- | --- |
| Riyan Bhargava | Prototype engineering and repository maintenance |
| Sanya | Product research and problem framing |
| Chirudeva | Workflow design and demo testing |
| Frreya Mehta | Pitch development and visual communication |
