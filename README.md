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
  <p><a href="#live-deployment">Live Deployment</a> · <a href="#high-level-deployment-architecture">High-Level Architecture</a> · <a href="#low-level-component-architecture">Low-Level Design</a> · <a href="#repository-structure">Repository Structure</a> · <a href="#ai-and-data-analytics">AI &amp; Data</a> · <a href="#key-features">Key Features</a> · <a href="#tech-stack">Tech Stack</a> · <a href="#local-development-setup">Local Setup</a></p>
</div>

## Live Deployment

| Layer | Service | What to open |
| --- | --- | --- |
| Frontend | React on Vercel | [Open the guided demo](https://continuity-ai-hackafterclaude.vercel.app/demo/login). Start as **Maya Chen**, then switch to **Leo Martins** in the same tab. |
| Backend API | FastAPI on Render | [Check the API configuration](https://continuity-ai-hackafterclaude.vercel.app/api/config) through the public Vercel URL. The hosted app reports demo mode, offline AI, and FAISS retrieval for the full workspace. Direct Render service URL placeholder is `https://<your-continuityai-backend>.onrender.com`. |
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

- **Browser.** Maya and Leo use the React guided demo. The browser sends same-origin requests to `/api/demo/{role}` for sign-in and `/api/journey` for the rehearsal.
- **API.** The public Vercel endpoint routes API traffic to FastAPI on Render. FastAPI validates the request and runs the guided interview rules, text search, or rubric scoring locally on the server.
- **Persistence.** SQLAlchemy reads and writes the rehearsal state in PostgreSQL on Render. The guided payload is encrypted with Fernet. Local demo runs default to SQLite.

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

`backend/main.py` initializes the schema and seeds the demo at startup. Authenticated workspace routes resolve an opaque bearer session through FastAPI dependencies and check transfer access. The guided router checks the role and rehearsal access separately. FastAPI and Pydantic validate inputs on the request path. The code registers the API and static serving without custom CORS or rate-limiting middleware.

In the full workspace, a transfer links its assigned users to source documents and gaps. An interview belongs to a gap, a handover can reference that interview, and an approved scenario references published knowledge. Assessment attempts reference the scenario and the user. The guided and quick rehearsals use separate tables for their run state. Gemini can generate the quick rehearsal question, while OpenAI can supply structured output in the full workspace. Both demo routers call `intelligence.grade(..., use_model=False)` for offline scoring.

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
| Backend | Python 3.12 for local setup, FastAPI `>=0.115,<1`, Uvicorn `>=0.34,<1`, Pydantic `>=2.9,<3`, NetworkX `>=3.4,<4`, NumPy `>=1.25,<3`, FAISS CPU `>=1.11,<2` (Windows `1.11.0.post1`), pypdf `>=6,<8`, cryptography `>=44,<51`, OpenAI SDK `>=1.75,<3`, HTTPX `>=0.28,<1` |
| Database | SQLite for local demo, PostgreSQL 18 on Render, SQLAlchemy `>=2.0,<2.1`, Psycopg `>=3.2,<4` |
| Deployment & Infrastructure | Vercel frontend, Render API and PostgreSQL, Node.js 22 for local setup, Vite 6.4.6, TypeScript 5.9.3, Rollup WASM 4.69.0, pytest `>=8,<10` |

## Repository Structure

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

### Frontend ↔ Backend Module Mapping

| UI flow | API and backend module | SQLAlchemy records |
| --- | --- | --- |
| Guided capture, verified guidance, and practice · `GuidedDemo.tsx` | `POST /api/demo/{role}` in `main.py`, then `POST /api/journey` and `GET/PATCH /api/journey/{run_id}` in `journey.py` | `User`, `Login`, `JourneyRun` |
| Quick rehearsal · `PitchDemo.tsx` | `POST /api/pitch` and `GET/PATCH /api/pitch/{run_id}` in `pitch.py` | `PitchRun`, optional `PitchQuestion` |
| Accounts and transfer overview · `App.tsx`, `overview.tsx` | `/api/login`, `/api/accounts`, and `/api/transfers` in `main.py` | `User`, `Login`, `Transfer` |
| Sources, graph, and gaps · `sources.tsx` | `POST /api/transfers/{tid}/documents`, `POST /api/transfers/{tid}/capture`, and `GET /api/transfers/{tid}` in `main.py`, using `collection.py` and `workspace.py` | `Document`, `Gap`, `Audit` |
| Interviews and handover review · `capture.tsx` | `POST /api/transfers/{tid}/interviews/{iid}/turns`, `POST /api/transfers/{tid}/interviews/{iid}/capture`, and `PATCH /api/transfers/{tid}/knowledge/{kid}` in `main.py` | `Interview`, `Gap`, `Knowledge`, `Audit` |
| Assistant and assessments · `learn.tsx` | `POST /api/transfers/{tid}/assistant`, `POST /api/transfers/{tid}/scenarios`, and `POST /api/transfers/{tid}/scenarios/{sid}/attempts` in `main.py`, using `intelligence.py` | Reads published `Knowledge`. Assessment writes use `Scenario`, `Attempt`, and `Audit`. |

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
