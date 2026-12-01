# Continuity AI

**Hack After Hours 2026 · Future of Work / Productivity · Team Hack After Claude**

*Employees leave. Their knowledge shouldn't.*

## Problem and solution

Runbooks can describe a task while leaving out the judgment behind it. When an engineer changes roles, the next person may inherit a checklist without knowing when to wait, escalate, or confirm that someone owns the work. Continuity AI captures those decisions during everyday work, lets the employee verify what gets shared, and gives the new joiner a scenario to practice with feedback.

The prototype follows an Atlas API on-call handoff. Maya explains why she waited for acknowledgement before closing the handoff. Leo uses that explanation in a similar scenario. Checking the response against explicit criteria makes the transfer observable. Teams can use missed criteria to plan supervised practice and reassess later.

## Run the prototype

Use **Node.js 22**, **Python 3.12**, and a terminal in the repository root. Install dependencies and build once. Starting the API creates and seeds the fictional workspace. The guided demo offers separate one-click accounts for Maya Chen and Leo Martins and requires no API key.

<details open>
<summary>Windows PowerShell</summary>

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

</details>

<details>
<summary>macOS or Linux</summary>

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci
npm run build
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

</details>

Open [the guided demo](http://127.0.0.1:8000/demo), choose **Current employee**, and click **Sign in as Maya Chen**. Keep the terminal open while presenting.

The build command checks and records checksums for the frontend assets. If the app reports a build problem after an interrupted build or shutdown, rerun `npm run build` and restart the API.

| Pitch stage | Click and show |
| --- | --- |
| **Capture** | As Maya, select **Add handoff context**, then **Wait for acknowledgement**. Point to the automatic notification asking why. Open the captured shift update to show redaction. |
| **Discover** | Select **Review captured decision** in the notification. Point to the dependency map and the decision-criteria hypothesis. Expand **Supporting evidence** to show the work event behind it. |
| **Extract** | Select **Answer follow-up**. Use **Use sample answer → Record response** for both turns. Point out how the second question builds on the first answer and asks about an exception. |
| **Preserve** | Expand **See extracted reasoning and sources**. Review the editable draft and rubric, tick the verification checkbox, then select **Verify and publish**. |
| **Transfer** | Select **Back to sign-in → New joiner → Sign in as Leo Martins**, all in the same tab. Select **Ask assistant** and show the published handover and its citation. |
| **Verify and train** | Select **Open scenario → Check understanding**. Show the initial 50% coverage and **Review targeted practice**. Select **Use revised sample → Reassess** to show 100% coverage and the supervised-practice next step. |

Use **Restart demo** in Maya’s workspace for a fresh rehearsal. The browser tab remembers which Atlas rehearsal Leo should open after signing in. Maya publishes through her own account, and Leo’s account reads the published guidance and records his assessment. **Privacy and audit trail** shows the recorded events available to each role. The guided workflow applies basic email and credential redaction and encrypts its saved payload with a local Fernet key. The existing **Full workspace** also offers file upload, DOCX export, and management reporting.

### Guided demo and Gemini rehearsal

The guided demo runs on the FastAPI server. It uses local rules to ask a contextual follow-up and local text search to retrieve the verified handover. Both steps run offline without a model server or GPU inference.

The original [short Gemini rehearsal](http://127.0.0.1:8000/demo/quick) remains available at its own route. To enable Gemini there, create a local `.env` from [`.env.example`](.env.example), set `GEMINI_API_KEY`, and restart the API. That route sends the fictional handoff event to Gemini, and uses a labeled offline prompt if the provider is unavailable. [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)

## Architecture

```text
      React + TypeScript
               |
         FastAPI routes
               |
Work events and documents -> evidence and gap rules -> reviewed handover
               |                                       |
        NetworkX graph                        FAISS retrieval
                                                       |
                                          Scenario and rubric score

SQLite stores the fictional workspace, source records, handovers, and attempts.
```

- [`frontend/`](frontend/) contains the guided demo and the role-based workspace.
- [`backend/journey.py`](backend/journey.py) and [`backend/local_ai.py`](backend/local_ai.py) connect the guided work event, evidence, interview, encryption, published retrieval, and reassessment.
- [`backend/pitch.py`](backend/pitch.py) handles the demo’s simulated work event, verified explanation, and assessment state. [`backend/gemini.py`](backend/gemini.py) generates the optional live follow-up.
- [`backend/collection.py`](backend/collection.py), [`backend/documents.py`](backend/documents.py), and [`backend/workspace.py`](backend/workspace.py) handle source ingestion, gap refresh, dependency mapping, and reporting.
- [`backend/intelligence.py`](backend/intelligence.py) contains the gap rules, interview follow-ups, retrieval, and rubric evaluator. An optional OpenAI adapter uses typed outputs for capabilities such as interview questions and rubric evaluation.

## AI and data analytics

| Component | What it does | Why this approach |
| --- | --- | --- |
| **Evidence and gap detection** | Matches responsibility terms in source excerpts and checks whether SOPs document the relevant steps, decisions, or exceptions. A new source reruns analysis and can add evidence or flag a reported change. | Reviewers can inspect the exact excerpt, business impact, and reason behind each hypothesis. |
| **Contextual capture** | The incident action triggers the initial prompt. The guided demo uses the decision and the employee’s answer to select a follow-up. Gemini powers the separate quick rehearsal when a key is configured. | A short prompt tied to a specific decision gives the employee a concrete detail to explain. |
| **Source-grounded retrieval** | The guided assistant matches question terms against the published handover. It returns a cited excerpt or says when it finds insufficient evidence. The full workspace uses FAISS for retrieval. | Published sections and their provenance constrain the answer set. Local retrieval keeps the demo usable without an external AI service. |
| **Scenario scoring** | The offline evaluator scores a free-text response against signals in an approved rubric. For the Atlas handoff, the two criteria cover incident context and acknowledgement of ownership. | A small, inspectable rubric gives the new joiner actionable feedback and makes the sample repeatable for judges. |

### How we tested it

```powershell
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd run build
```

On macOS or Linux use `.venv/bin/python` and `npm`. The tests create temporary SQLite databases.

| Test case | Expected result |
| --- | --- |
| Simulated handoff and employee verification | The prompt appears after the event, and the employee’s exact shared text is saved for the new joiner. |
| Guided capture-to-reassessment workflow | The gap links to its source event, the employee verifies the redacted draft, the new joiner gets a cited answer, and both assessment scores are retained in the encrypted run. |
| Sample answer with context alone, then context and acknowledgement | The rubric gives **1 of 2**, then **2 of 2**. These are fixture results. |
| New incident followed by an employee update | The incident joins the graph, the gap gains evidence, and a change review opens while published guidance stays available. |
| Draft, verified, and published knowledge | The departing employee verifies the draft, the manager publishes it, and the assigned successor can retrieve the published material with citations. |
| Source files, permissions, and concurrent changes | PDF, TXT, DOCX and CSV paths are exercised. Unauthorized or stale writes are rejected and exports preserve the reviewed content. |
| Gemini follow-up | A successful call persists the generated question. The demo retries a temporary provider failure and uses the offline prompt if the provider stays unavailable. A live rehearsal verified a response from Gemini Flash-Lite. |
| Optional OpenAI integration | A mocked API verifies the structured response schema and disabled response storage. |

The offline score estimates rubric coverage from matching signals. Phrase variation can affect the score, so use the feedback to plan supervised practice. Gap detection likewise produces hypotheses for human review. The optional OpenAI API and a running PostgreSQL server require separate deployment validation.

## Data, models, libraries, and credits

**Data.** Northstar Labs, Atlas API, the people, and the incidents are fictional. The team-authored [sample work records](demo/), seed and rehearsal scenario ship with the repository. The prototype uses no external dataset.

**Models and APIs.** The guided demo uses local rules and text search. A configured Gemini Developer API key enables Gemini Flash-Lite for the separate quick rehearsal. The optional OpenAI Responses API uses `gpt-4.1-mini` by default in the full workspace, configurable via `OPENAI_MODEL`. Model access is governed by the provider’s service terms. The OpenAI Python SDK is Apache-2.0. [Gemini API](https://ai.google.dev/api/generate-content) · [OpenAI SDK](https://github.com/openai/openai-python)

| Libraries and assets | License and attribution |
| --- | --- |
| [React and React DOM](https://github.com/facebook/react), [React Router](https://github.com/remix-run/react-router), [Tailwind CSS and its Vite plugin](https://github.com/tailwindlabs/tailwindcss), [React Flow](https://github.com/xyflow/xyflow), [Recharts](https://github.com/recharts/recharts) | MIT |
| [Lucide icons](https://github.com/lucide-icons/lucide) | ISC, with MIT credit for Feather portions |
| [Vite](https://github.com/vitejs/vite), [Vite React plugin](https://github.com/vitejs/vite-plugin-react), [Rollup WebAssembly](https://github.com/rollup/rollup), [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped) | MIT |
| [TypeScript](https://github.com/microsoft/TypeScript), [python-multipart](https://github.com/Kludex/python-multipart) | Apache-2.0 |
| [FastAPI](https://github.com/fastapi/fastapi), [SQLAlchemy](https://github.com/sqlalchemy/sqlalchemy), [Pydantic](https://github.com/pydantic/pydantic), [pytest](https://github.com/pytest-dev/pytest) | MIT |
| [Uvicorn](https://github.com/Kludex/uvicorn), [NetworkX](https://github.com/networkx/networkx), [pypdf](https://github.com/py-pdf/pypdf), [python-dotenv](https://github.com/theskumar/python-dotenv), [HTTPX](https://github.com/encode/httpx) | BSD-3-Clause |
| [FAISS](https://github.com/facebookresearch/faiss) and [FAISS CPU wheels](https://github.com/kyamagu/faiss-wheels), [NumPy](https://github.com/numpy/numpy) | FAISS MIT. NumPy BSD-3-Clause, with bundled notices in its distribution |
| [SQLite](https://www.sqlite.org/copyright.html), [Psycopg](https://github.com/psycopg/psycopg) | SQLite public domain. Psycopg LGPL-3.0-only |
| [cryptography](https://github.com/pyca/cryptography) (Fernet encryption of the guided demo run) | Apache-2.0 or BSD-3-Clause |
| Pitch deck background art from a [Slidesgo](https://slidesgo.com) template | Slidesgo free license, attribution on the deck’s Q&A slide |
| [DM Sans](https://fontsource.org/fonts/dm-sans) by Colophon Foundry and [Manrope](https://fontsource.org/fonts/manrope) by Mikhail Sharanda, packaged by Fontsource | SIL Open Font License 1.1. Font files are served locally |

See [`package-lock.json`](package-lock.json) and [`requirements.txt`](requirements.txt) for dependency details and consult upstream notices for bundled components.

## Scope and next steps

The full workspace applies role-based access, transfer-level isolation, approval before publication, and audit logging. The fictional workspace uses a separate database. The default demo uses local inference rules. Keep API keys in environment variables and put real organizational data only in an authorized live workspace.

A production pilot would validate incident-system integrations, self-hosted LLM inference, organization-managed identity, secure retention, and rubric performance on reviewed real responses. Success measures would include how often critical knowledge gaps are addressed and whether new joiners cover more rubric criteria after practice. The prototype uses simulated events and gives teams a manual or authenticated API intake path.

<details>
<summary>Development and optional live configuration</summary>

Run the API on port 8000, then use `npm run dev` in a second terminal and open [Vite](http://127.0.0.1:5173). Interactive API docs are at [FastAPI docs](http://127.0.0.1:8000/docs).

Copy [`.env.example`](.env.example) to `.env` to configure the backend. The default demo stores records in `data/demo.db`. Set `DEMO_DATABASE_URL` to a separate SQLite path for a clean workspace rehearsal.

For live mode, set `CONTINUITY_MODE=live` and a separate `DATABASE_URL`. Use `sqlite:///data/live.db` or a provisioned PostgreSQL database with the `postgresql+psycopg` driver. Create the initial manager with the virtual environment’s Python.

```text
python -m backend.seed --manager-email manager@example.com --manager-name "Workspace Manager"
```

Setting `OPENAI_API_KEY` in live mode enables the optional provider. In demo mode it also requires setting `CONTINUITY_DEMO_OPENAI=true`. With the provider enabled, relevant authorized text is sent to OpenAI with response storage disabled. Use offline mode when you want to keep processing local.

If Windows application control blocks SQLAlchemy’s optional native extension, install the pure-Python build in the virtual environment and rerun the server.

```powershell
.\.venv\Scripts\python.exe -m pip install --force-reinstall --no-binary SQLAlchemy "SQLAlchemy>=2.0,<2.1"
```

</details>

## Team

| Member | Project role |
| --- | --- |
| Riyan Bhargava | Prototype engineering and repository maintenance |
| Sanya | Product research and problem framing |
| Chirudeva | Workflow design and demo testing |
| Frreya Mehta | Pitch development and visual communication |

## Pitch

The final team-authored deck goes in [`pitch/`](pitch/) as a PDF.
