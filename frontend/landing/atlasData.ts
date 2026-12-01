import type { Config } from '../api'

export type HeroPreviewKey = 'capture' | 'gap' | 'verified' | 'practice'

export type HeroPreviewState = {
  key: HeroPreviewKey
  label: string
  stage: string
  badge: string
  badgeTone: 'orange' | 'red' | 'green' | 'purple'
  title: string
  subtitle: string
  actor: string
  role: string
  summary: string
  bullets: string[]
  footerNote: string
}

export const heroPreviewStates: HeroPreviewState[] = [
  {
    key: 'capture',
    label: '1. Shift capture',
    stage: 'INC-245 · Degraded',
    badge: 'Open incident',
    badgeTone: 'orange',
    title: 'Atlas API checkout failures',
    subtitle: 'Platform Engineering · Shift change',
    actor: 'Maya Chen',
    role: 'Departing engineer',
    summary: 'Atlas API checkout is degraded. The incident remains active at shift change while customer errors persist.',
    bullets: [
      'Affected service: Atlas API (PostgreSQL + PgBouncer)',
      'Runbook check: latency & pool saturation attached',
      'Shift decision: Wait for acknowledgement vs. escalate',
    ],
    footerNote: 'Local preview · no demo API calls',
  },
  {
    key: 'gap',
    label: '2. Decision gap',
    stage: 'Critical hypothesis',
    badge: 'Decision gap',
    badgeTone: 'red',
    title: 'Ownership transfer trigger missing',
    subtitle: 'Flagged from INC-184, INC-207 & INC-231',
    actor: 'Continuity engine',
    role: 'Gap analysis',
    summary: 'Runbooks state the checks, and tickets show Maya recovered service — but the escalation trigger and hold rule were left blank.',
    bullets: [
      'INC-184: Connection pool timeout · diagnostic decision omitted',
      'INC-207: Intermittent 503s · escalation trigger left blank',
      'INC-231: Coordinated DB recovery · steps unrecorded',
    ],
    footerNote: 'Evidence-linked · ready for follow-up',
  },
  {
    key: 'verified',
    label: '3. Verified handover',
    stage: 'Published guidance',
    badge: 'Verified',
    badgeTone: 'green',
    title: 'Atlas API on-call ownership rule',
    subtitle: 'Verified by Maya Chen · Published by Olivia Parker',
    actor: 'Maya Chen',
    role: 'Verified source',
    summary: 'Share the affected service and incident link, then keep ownership until the incoming engineer explicitly acknowledges.',
    bullets: [
      'Exception: Page the duty lead if no reply arrives',
      'Avoid: Treating a sent chat message as proof of transfer',
      'Cited source: Maya Chen · Interview Turn 2',
    ],
    footerNote: 'Two-person verification complete',
  },
  {
    key: 'practice',
    label: '4. Scenario check',
    stage: 'Rubric 2 / 2',
    badge: 'Reassessed',
    badgeTone: 'purple',
    title: 'Take over an active incident',
    subtitle: 'Incoming engineer rehearsal · Leo Martins',
    actor: 'Leo Martins',
    role: 'Replacement engineer',
    summary: 'Initial response scored 1/2 (missed acknowledgement rule). After reviewing Maya’s verified handover, reassessment reached 2/2.',
    bullets: [
      'Criterion 1 (Met): Pass along service & incident link',
      'Criterion 2 (Met): Hold ownership or page duty lead',
      'Next step: Supervised practice with the on-call team',
    ],
    footerNote: 'Evaluated against expert-approved rubric',
  },
]

export const atlasComparison = {
  eyebrow: 'The context gap',
  heading: 'Runbooks list steps. They miss the judgment call.',
  summary: 'In the Northstar Labs Atlas API workspace, Maya Chen handles PostgreSQL and PgBouncer incidents. Tickets show she resolved outages, but leave the decision trigger undocumented until she walks through the handoff.',
  gapItems: [
    {
      source: 'platform-runbook.txt',
      kind: 'Runbook',
      excerpt: 'Atlas API runs on the PostgreSQL cluster and uses PgBouncer connection pools. Check request latency and connection saturation at the beginning of every on-call shift.',
      gapNote: 'Lists shift checks, not who holds incident ownership during an unanswered page.',
    },
    {
      source: 'incident-history.csv · INC-184 & INC-207',
      kind: 'Ticket history',
      excerpt: 'Connection pool timeout and intermittent 503 responses. Maya Chen owned incident triage. The incident escalation trigger was left blank.',
      gapNote: 'Records outcomes without diagnostic branching or escalation thresholds.',
    },
    {
      source: 'follow-up-incident.txt · INC-231',
      kind: 'Work event',
      excerpt: 'Atlas API returned intermittent 503s while connection acquisition latency climbed. The handoff did not record how Maya determined when to escalate.',
      gapNote: 'Flags a critical Decision hypothesis against Maya’s Atlas responsibility.',
    },
  ],
  verifiedOutcome: {
    title: 'Verified Atlas API handover',
    status: 'Published · Cited & testable',
    rule: 'I share the affected service and incident link. I wait for acknowledgement because someone must explicitly own the Atlas API incident before I leave the watch. If nobody acknowledges, I keep ownership and page the duty lead.',
    avoid: 'Avoid treating a sent message as proof of transfer.',
    citation: 'Interview with Maya Chen · Turn 2 · Standard operating procedures',
    progression: [
      { label: 'Initial attempt', score: '50% (1/2)', note: 'Included service and incident link; missed ownership confirmation.' },
      { label: 'Reassessment', score: '100% (2/2)', note: 'Added explicit acknowledgement gate and duty-lead escalation.' },
    ],
  },
}

export type EngineMode = 'offline' | 'models'

export const engineData = {
  eyebrow: 'Continuity engine',
  heading: 'Built to extract tacit rules, verify them with humans, and test transfer.',
  featured: {
    title: 'Adaptive decision extraction & verification',
    description: 'Turns work events and runbook gaps into targeted follow-up questions, drafts a 9-section handover, and gates publication behind employee verification and manager approval.',
    modes: {
      offline: {
        label: 'Offline rule engine (default demo)',
        badge: 'Zero API key required',
        points: [
          'Deterministic follow-up rules in local_ai.py probe reasoning, exceptions, and mistakes to avoid.',
          'Redacts emails and credentials before saving encrypted JourneyRun payloads.',
          'Searches verified handovers and grades scenario criteria offline.',
        ],
      },
      models: {
        label: 'Optional model adapters',
        badge: 'Gemini + OpenAI',
        points: [
          'Gemini Developer API (gemini-3.1-flash-lite) can generate the quick rehearsal opening question.',
          'OpenAI Responses API (gpt-4.1-mini) supplies structured extraction and grading when enabled.',
          'FAISS or NumPy vector search retrieves cited passages over published guidance.',
        ],
      },
    },
  },
  supporting: [
    {
      title: 'Dependency mapping & gap detection',
      badge: 'NetworkX graph',
      description: 'Links employees, responsibilities, systems (Atlas API, PostgreSQL, PgBouncer), and uploaded sources to surface critical coverage risks.',
      detail: 'Categories: Decision, Procedure, Exception · Impact: Critical, Medium, Low',
    },
    {
      title: 'Cited retrieval & rubric reassessment',
      badge: 'Source-backed',
      description: 'Answers successor questions strictly from published handovers with passage citations, or returns insufficient evidence when coverage is missing.',
      detail: 'Evaluates open-ended responses against expert-approved criteria and tracks reassessment gains.',
    },
  ],
}

export type WorkflowStepData = {
  number: string
  phase: string
  title: string
  desc: string
  actor: string
  atlasArtifact: string
  detail: string
}

export const workflowSteps: WorkflowStepData[] = [
  {
    number: '01',
    phase: 'Capture',
    title: 'Continuous knowledge capture',
    desc: 'Collect documents, work events, and employee updates in a single evidence feed.',
    actor: 'Maya Chen · Departing engineer',
    atlasArtifact: 'platform-runbook.txt · incident-history.csv · INC-245 shift update',
    detail: 'Uploads PDF, TXT, DOCX, or CSV files and captures authorized work events with redaction.',
  },
  {
    number: '02',
    phase: 'Discover',
    title: 'Knowledge dependency mapping',
    desc: 'Connect the evidence to responsibilities, systems, and the people who support them.',
    actor: 'Olivia Parker · Manager',
    atlasArtifact: 'Maya Chen → Database incident response → Atlas API / PostgreSQL',
    detail: 'Maps people, processes, systems, and source records to expose concentrated ownership.',
  },
  {
    number: '03',
    phase: 'Discover',
    title: 'Knowledge gap detection',
    desc: 'Check new evidence for missing guidance and reported changes.',
    actor: 'Gap analyzer',
    atlasArtifact: 'Critical Decision hypothesis · Escalation trigger left blank',
    detail: 'Flags missing procedures, undocumented decision criteria, and unrecorded exceptions.',
  },
  {
    number: '04',
    phase: 'Extract',
    title: 'Adaptive AI interviews',
    desc: 'Ask employees about the decisions and exceptions behind real work.',
    actor: 'Maya Chen · Interview session',
    atlasArtifact: '“Why did you wait for acknowledgement before handing off ownership?”',
    detail: 'Conducts focused turns with options to answer, correct an earlier claim, skip, or mark outside expertise.',
  },
  {
    number: '05',
    phase: 'Preserve',
    title: 'Human verification',
    desc: 'Have the employee verify captured guidance before the manager publishes it.',
    actor: 'Maya Chen → Olivia Parker',
    atlasArtifact: 'Draft → Verified by Maya → Published by Olivia',
    detail: 'Requires departing employee confirmation before manager publication into the approved library.',
  },
  {
    number: '06',
    phase: 'Preserve',
    title: 'Living knowledge base',
    desc: 'Keep approved guidance available and review fresh evidence as it arrives.',
    actor: 'Platform Engineering workspace',
    atlasArtifact: '9 structured handover sections + DOCX export',
    detail: 'Re-evaluates open hypotheses when new incidents or documents are added to the transfer.',
  },
  {
    number: '07',
    phase: 'Transfer',
    title: 'Intelligent handover and assistant',
    desc: 'Give the successor approved procedures and answers with source citations.',
    actor: 'Leo Martins · Replacement engineer',
    atlasArtifact: 'Cited answer · “Interview with Maya Chen · Turn 2”',
    detail: 'Retrieves only from published handovers and attaches source passage references to every claim.',
  },
  {
    number: '08',
    phase: 'Assess',
    title: 'Scenario-based assessment',
    desc: 'Evaluate how the successor explains a practical decision against an approved rubric.',
    actor: 'Leo Martins · Scenario attempt',
    atlasArtifact: 'Take over an active incident · 2 expert-approved criteria',
    detail: 'Scores responses for incident context and ownership acknowledgement without exposing internal prompts.',
  },
  {
    number: '09',
    phase: 'Assess',
    title: 'Retraining and reassessment',
    desc: 'Review missed criteria, practice with a supervisor, and compare subsequent attempts.',
    actor: 'Leo Martins · Reassessment',
    atlasArtifact: 'Attempt 1: 50% (1/2) → Attempt 2: 100% (2/2)',
    detail: 'Highlights missed criteria, surfaces targeted practice guidance, and logs attempt-over-attempt progress.',
  },
]

export type SpecTabKey = 'transfer' | 'gap' | 'handover'

export const technicalSpecData = {
  eyebrow: 'Technical architecture & contracts',
  heading: 'Grounded in the repository schema, REST API, and deployment stack.',
  summary: 'Explore the fictional Northstar Labs Atlas handover data model, a documented API exchange, and the hosted Vercel + Render architecture.',
  dataTabs: [
    {
      key: 'transfer' as SpecTabKey,
      label: 'Transfer & scope',
      endpoint: 'GET /api/transfers/northstar-platform',
      fields: [
        { key: 'id', value: '"northstar-platform"' },
        { key: 'employee / replacement', value: '"Maya Chen" → "Leo Martins"' },
        { key: 'team / title', value: '"Platform Engineering" · "Senior Software Engineer"' },
        { key: 'responsibilities[0]', value: '{ name: "Database incident response", project: "Atlas", system: "PostgreSQL", impact: "critical", terms: ["Atlas API", "connection pool", "PgBouncer"] }' },
      ],
    },
    {
      key: 'gap' as SpecTabKey,
      label: 'Gap & evidence',
      endpoint: 'POST /api/transfers/northstar-platform/analyze',
      fields: [
        { key: 'category / priority', value: '"Decision" · "critical"' },
        { key: 'status', value: '"open" → "captured" → "resolved"' },
        { key: 'evidence[]', value: 'platform-runbook.txt, incident-history.csv (INC-184, INC-207), atlas-dependency.txt' },
        { key: 'graph', value: 'Nodes: Employee, Responsibility, Process, Project, System, Knowledge, Source, Verified' },
      ],
    },
    {
      key: 'handover' as SpecTabKey,
      label: 'Handover & rubric',
      endpoint: 'PATCH /api/transfers/northstar-platform/knowledge/{kid}',
      fields: [
        { key: 'status gate', value: '"draft" (departing edits/verifies) → "verified" (manager publishes) → "published"' },
        { key: 'sections (9)', value: 'overview, responsibilities, procedures, troubleshooting, decisions, mistakes, exceptions, escalation, practices' },
        { key: 'scenario.criteria[0]', value: '{ label: "Incident context", signals: ["service", "incident", "links"] }' },
        { key: 'scenario.criteria[1]', value: '{ label: "Confirm ownership", signals: ["acknowledgement", "incoming engineer", "watch"] }' },
      ],
    },
  ],
  apiExchange: {
    method: 'POST',
    path: '/api/transfers/northstar-platform/assistant',
    contractNote: 'backend/main.py · Query → Answer (fictional values)',
    request: `{
  "question": "Who owns the Atlas API incident during shift change?",
  "context": []
}`,
    response: `{
  "answer": "Review active incidents and add the affected service and incident links to the rotation handoff. Confirm acknowledgement from the incoming engineer before leaving the watch.",
  "sufficient": true,
  "citations": [
    {
      "title": "On-call rotation handoff",
      "label": "Standard operating procedures",
      "text": "Confirm acknowledgement from the incoming engineer before leaving the watch.",
      "sources": [
        {
          "kind": "interview",
          "id": "demo-interview-01",
          "title": "Interview with Maya Chen",
          "location": "Turn 2"
        }
      ]
    }
  ]
}`,
  },
  deployment: {
    title: 'Deployment & module topology',
    subtitle: 'Grounded in README.md · Hosted & local modes',
    nodes: [
      {
        layer: 'Frontend · Vercel',
        title: 'React 19 + Vite SPA',
        meta: 'Same-origin HTTPS /api proxy',
        items: ['Landing · landing/Landing.tsx', 'Guided demo · GuidedDemo.tsx', 'Quick demo · PitchDemo.tsx', 'Workspace · overview, sources, capture, learn'],
      },
      {
        layer: 'Backend API · Render',
        title: 'FastAPI · Uvicorn',
        meta: 'Bearer sessions · Pydantic · Fernet',
        items: ['main.py · /api/transfers, /api/demo/{role}', 'journey.py · encrypted /api/journey', 'pitch.py · /api/pitch', 'intelligence.py · FAISS / NumPy + rubric grading'],
      },
      {
        layer: 'Persistence · Render / Local',
        title: 'PostgreSQL 18 / SQLite',
        meta: 'SQLAlchemy 2.0 + Psycopg',
        items: ['users, logins, transfers, documents, gaps', 'interviews, knowledge, scenarios, attempts, audit', 'journey_runs (Fernet), pitch_runs'],
      },
      {
        layer: 'Optional AI · HTTPS',
        title: 'Offline-first with adapters',
        meta: 'Zero keys required for guided demo',
        items: ['Gemini API · gemini-3.1-flash-lite (quick demo)', 'OpenAI Responses API · gpt-4.1-mini (live/opt-in)'],
      },
    ],
  },
}

export function primaryDestination(config: Config | null) {
  return config?.mode === 'live'
    ? { to: '/login', label: 'Open workspace' }
    : { to: '/demo', label: 'Start guided demo' }
}
