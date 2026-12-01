import { ArrowRight, AudioLines, Bell, BookOpen, Check, ChevronRight, ClipboardCheck, FileText, LockKeyhole, Network, Plus, ShieldCheck, X } from 'lucide-react'
import { Background, Controls, ReactFlow } from '@xyflow/react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { type Account, type GraphData, type Result, type Source } from './api'
import { Avatar, Badge, Brand, Eyebrow, Feedback, Loading, Status, useAction } from './components'

type Stage = 'capture' | 'discover' | 'extract' | 'preserve' | 'transfer' | 'assess'
type Command = 'update' | 'decision' | 'reply' | 'verify' | 'ask' | 'assess'
type Access = {id: string; token: string}
type DemoSession = {user: Account; token: string}
type DemoRole = 'employee' | 'new-joiner'
type Run = {
  id: string; version: number; role: 'employee' | 'joiner'; token?: string
  decision: string; decision_choices: {id: string; label: string}[]
  sources: (Source & {type: string})[]
  gaps: {id: string; title: string; reason: string; priority: string; status: string; evidence: Source[]}[]
  graph: GraphData | null
  questions: {text: string; source: string}[]; replies: string[]; draft: string; note: string
  outline: {label: string; text: string}[]
  rubric: string[]; sample_reply: string; sample_response: string; scenario: string | null
  assistant: {question: string; text: string; sources: Source[]; method: string} | null
  attempts: Result[]; audit: {who: string; label: string; at: string}[]
}
const storageKey = 'continuity-guided-run-v1'
const sessionKey = 'continuity-guided-session'
const accounts = {
  employee: {name: 'Maya Chen', label: 'Current employee', detail: 'Capture and publish a decision from your work.', apiRole: 'departing'},
  'new-joiner': {name: 'Leo Martins', label: 'New joiner', detail: 'Read your handover and practice a workplace scenario.', apiRole: 'replacement'},
} as const
const stages = [
  {id:'capture', label:'Capture', icon:FileText},
  {id:'discover', label:'Discover', icon:Network},
  {id:'extract', label:'Extract', icon:AudioLines},
  {id:'preserve', label:'Preserve', icon:ShieldCheck},
  {id:'transfer', label:'Transfer', icon:BookOpen},
  {id:'assess', label:'Verify', icon:ClipboardCheck},
] as const
const sourceTypes: Record<string,string> = {sop:'Work document',update:'Employee update',event:'Work event'}
const exampleQuestion = 'Why do I wait for acknowledgement before transferring incident ownership?'
const sourceStorage = () => {
  try { const value = JSON.parse(sessionStorage.getItem(storageKey) || '{}'); return value.id && value.token ? value as Access : null }
  catch { return null }
}

async function demoRequest<T>(path: string, method: string, headers: Record<string,string> = {}, body?: object): Promise<T> {
  const response = await fetch(path, {method, headers: {'Content-Type':'application/json', ...headers}, body: body ? JSON.stringify(body) : undefined})
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(typeof error.detail === 'string' ? error.detail : 'The step could not be saved. Try again.')
  }
  return response.status === 204 ? undefined as T : response.json()
}

function flowApi(token: string, access: Access | null, method: string, body?: object) {
  const headers: Record<string,string> = {Authorization:'Bearer ' + token}
  if (access?.token) headers['X-Continuity-Demo'] = access.token
  return demoRequest<Run>('/api/journey' + (access ? '/' + access.id : ''), method, headers, body)
}

function DependencyMap({data}: {data: GraphData}) {
  const [selected, setSelected] = useState<string|null>(null)
  const nodes = useMemo(() => {
    const columns: Record<string,number> = {Employee:0, Responsibility:1, Process:1, Project:2, System:2, Source:3, Knowledge:3, Verified:4}
    const offsets = [0,0,0,0,0]
    return data.nodes.map(node => {
      const column = columns[node.kind] ?? 0
      return {id:node.id, data:{label:node.label}, position:{x:column*177,y:offsets[column]++*67}, style:{
        width:146, padding:7, fontSize:12, borderRadius:7, color:'#1c1a2f', borderColor:node.kind === 'Knowledge' ? '#e3a989' : '#cbbceb',
        background:node.kind === 'Knowledge' ? '#fff1e6' : node.kind === 'Source' ? '#f7f6fb' : '#f0e8ff',
      }}
    })
  }, [data])
  const node = data.nodes.find(item => item.id === selected)
  return <><div className="journey-graph" aria-label="Interactive knowledge dependency map"><ReactFlow nodes={nodes} edges={data.edges.map(edge => ({...edge,label:undefined}))} fitView fitViewOptions={{padding:.15}} minZoom={.25} nodesDraggable={false} nodesConnectable={false} onNodeClick={(_,item) => setSelected(item.id)}><Background/><Controls showInteractive={false}/></ReactFlow></div>
    {node && <p className="journey-node-detail"><b>{node.label}</b> · {node.kind} · {node.connections} links{node.detail && ' · ' + node.detail}</p>}</>
}

function Evidence({sources}: {sources: Run['sources']}) {
  return <aside className="journey-evidence"><h3>Captured evidence</h3>{sources.length === 0 && <p>Sources appear as work is recorded.</p>}{sources.map(source => <details key={source.id}><summary><FileText size={16}/><span><b>{source.title}</b><small>{sourceTypes[source.type]}</small></span></summary><p>{source.excerpt}</p></details>)}</aside>
}

export function GuidedDemo() {
  const location = useLocation()
  const navigate = useNavigate()
  const [session,setSession] = useState<DemoSession|null>(null)
  const [checking,setChecking] = useState(() => Boolean(sessionStorage.getItem(sessionKey)))
  const login = useAction()
  const loginRole = location.pathname === '/demo/login/employee' ? 'employee'
    : location.pathname === '/demo/login/new-joiner' ? 'new-joiner' : null
  const workspaceRole = location.pathname === '/demo/employee' ? 'employee'
    : location.pathname === '/demo/onboarding' ? 'new-joiner' : null
  const sessionRole = session?.user.role === 'replacement' ? 'new-joiner' : session ? 'employee' : null

  useEffect(() => {
    const token = sessionStorage.getItem(sessionKey)
    if (!token) return
    let active = true
    demoRequest<Account>('/api/me','GET',{Authorization:'Bearer ' + token})
      .then(user => {
        if (user.id !== 'demo-departing' && user.id !== 'demo-replacement') throw new Error('Choose a demo account.')
        if (active) setSession({user,token})
      })
      .catch(() => {if (active) sessionStorage.removeItem(sessionKey)})
      .finally(() => {if (active) setChecking(false)})
    return () => {active = false}
  }, [])

  function signIn(role: DemoRole) {
    void login.run(async () => {
      const value = await demoRequest<DemoSession>('/api/demo/' + accounts[role].apiRole,'POST')
      if (session) endSession(session.token)
      sessionStorage.setItem(sessionKey,value.token)
      setSession(value)
      navigate(role === 'employee' ? '/demo/employee' : '/demo/onboarding', {replace:true})
    })
  }

  function endSession(token: string) {
    void demoRequest<void>('/api/logout','POST',{Authorization:'Bearer ' + token}).catch(() => undefined)
  }

  function signOut() {
    if (session) endSession(session.token)
    sessionStorage.removeItem(sessionKey)
    setSession(null)
  }

  if (checking) return <Loading text="Opening your demo session…"/>
  if (workspaceRole) return session && sessionRole === workspaceRole
    ? <GuidedWorkspace key={session.token} session={session} role={workspaceRole} signOut={signOut}/>
    : <Navigate to={session ? `/demo/login/${workspaceRole}` : '/demo/login'} replace/>
  if (!loginRole && location.pathname !== '/demo/login') return <Navigate to="/demo/login" replace/>

  const account = loginRole ? accounts[loginRole] : null
  return <main className="login-wrap" id="main-content">
    <Link to="/" className="login-brand" aria-label="Continuity AI home"><Brand/></Link>
    <section className="panel login-card guided-login">
      <div className="login-card-head">
        <Eyebrow>Guided demo · Atlas API</Eyebrow>
        <Badge tone="purple">Fictional workspace</Badge>
      </div>
      <h1>{account ? account.label + ' sign-in' : 'Choose your guided role'}</h1>
      <p className="muted">{account ? 'Start this tab session to continue the Atlas checkout handoff.' : 'Use one browser tab to walk through Maya’s handoff and Leo’s onboarding.'}</p>
      {loginRole && account ? <>
        <div className="guided-login-account"><Avatar name={account.name}/><div><b>{account.name}</b><small>{account.detail}</small></div></div>
        <Feedback action={login}/>
        <button className="btn primary" onClick={() => signIn(loginRole)} disabled={login.busy}>{login.busy ? 'Signing in…' : 'Sign in as ' + account.name}<ArrowRight size={16}/></button>
        <Link className="btn quiet journey-spaced" to="/demo/login">Back to account selection</Link>
      </> : <div className="guided-account-options">
        {(['employee', 'new-joiner'] as const).map(role => {
          const choice = accounts[role]
          return <Link key={role} className="guided-login-account" to={`/demo/login/${role}`}><Avatar name={choice.name}/><div><b>{choice.label}</b><small>{choice.name} · {choice.detail}</small></div><ArrowRight size={17}/></Link>
        })}
      </div>}
      <div className="guided-login-foot">
        <Link className="text-link" to="/demo/quick">Try 1-minute demo</Link>
        <Link className="text-link" to="/login">Full workspace</Link>
      </div>
    </section>
  </main>
}

function GuidedWorkspace({session, role, signOut}: {session: DemoSession; role: DemoRole; signOut: () => void}) {
  const isJoiner = role === 'new-joiner'
  const [access,setAccess] = useState<Access|null>(sourceStorage)
  const [run,setRun] = useState<Run|null>(null)
  const [pending,setPending] = useState(() => Boolean(sourceStorage()))
  const [step,setStep] = useState<Stage>(isJoiner ? 'transfer' : 'capture')
  const [loadError,setLoadError] = useState('')
  const [refreshCount,setRefreshCount] = useState(0)
  const [notice,setNotice] = useState(false)
  const [reply,setReply] = useState('')
  const [shiftUpdate,setShiftUpdate] = useState('')
  const [draft,setDraft] = useState('')
  const [confirmed,setConfirmed] = useState(false)
  const [question,setQuestion] = useState(exampleQuestion)
  const [response,setResponse] = useState('')
  const [training,setTraining] = useState(false)
  const action = useAction()

  useEffect(() => {
    const saved = sourceStorage()
    if (!saved) return
    let active = true
    flowApi(session.token,isJoiner ? {id:saved.id,token:''} : saved,'GET').then(value => {
      if (!active) return
      setRun(value)
      setDraft(value.draft)
      setResponse(value.sample_response)
      if (value.role === 'joiner') setStep(value.attempts.length ? 'assess' : 'transfer')
      else if (value.replies.length === 2) setStep('preserve')
      else if (value.questions.length) setStep('extract')
    }).catch(error => {if (active) setLoadError(error.message)})
      .finally(() => {if (active) setPending(false)})
    return () => {active = false}
  }, [session.token, isJoiner, refreshCount])

  const levels: Record<Stage,boolean> = {
    capture:run?.role !== 'joiner',
    discover:Boolean(run?.decision && run.role === 'employee'),
    extract:Boolean(run?.questions.length && run.role === 'employee'),
    preserve:Boolean(run?.replies.length === 2 && run.role === 'employee'),
    transfer:run?.role === 'joiner',
    assess:run?.role === 'joiner',
  }

  function saveAccess(value: Run) {
    if (!value.token) return
    const next = {id:value.id,token:value.token}
    sessionStorage.setItem(storageKey,JSON.stringify(next))
    setAccess(next)
  }

  function capture() {
    void action.run(async () => {
      const value = await flowApi(session.token,null,'POST')
      saveAccess(value)
      setRun(value)
    })
  }

  function send(command: Command, text = '') {
    if (!access || !run) return
    void action.run(async () => {
      const value = await flowApi(session.token,isJoiner ? {id:access.id,token:''} : access,'PATCH',{action:command,text,version:run.version})
      saveAccess(value)
      setRun(value)
      if (command === 'update') setShiftUpdate('')
      if (command === 'decision') setNotice(true)
      if (command === 'reply') {setReply('');if (value.draft) {setDraft(value.draft);setStep('preserve')}}
      if (command === 'assess') {setTraining(false)}
    })
  }

  function reset() {
    sessionStorage.removeItem(storageKey)
    setAccess(null);setRun(null);setStep('capture');setNotice(false);setReply('');setDraft('')
    setConfirmed(false);setQuestion(exampleQuestion);setResponse('');setTraining(false);setShiftUpdate('')
    setLoadError(''); action.setNotice('')
  }

  function submit(event: FormEvent, command: Command, text: string) {
    event.preventDefault()
    send(command,text)
  }

  function navigate(next: Stage) {setStep(next); setNotice(false)}
  const current = run?.questions.at(-1)
  const primaryGap = run?.gaps.find(gap => gap.id === 'Decision') ?? run?.gaps[0]
  const last = run?.attempts.at(-1)
  const openGap = run?.gaps.filter(gap => gap.status === 'open').length ?? 0

  const displayName = session.user.name
  return <div className="journey">
    <header className="journey-header">
      <Link to="/" aria-label="Continuity AI home"><Brand/></Link>
      <div className="journey-account"><Avatar name={displayName}/><span><b>{displayName}</b><small>{accounts[role].label}</small></span></div>
      <div className="actions">{!isJoiner && <button className="btn quiet small" disabled={action.busy || pending} onClick={reset}>Restart demo</button>}<button className="btn quiet small" disabled={action.busy} onClick={signOut}>Sign out</button><Link className="btn secondary small" to="/login">Full workspace</Link></div>
    </header>
    <main className="journey-main" id="main-content">
      <div className="journey-heading"><div><Eyebrow className="page-eyebrow">{isJoiner ? 'Stage 2 · Onboarding' : 'Stage 1 · Handover capture'}</Eyebrow><h1>{isJoiner ? 'Atlas onboarding' : 'Atlas checkout handoff'}</h1><p>{isJoiner ? 'Read your handover and practice an on-call decision.' : 'Capture an on-call decision and publish it for the next engineer.'}</p></div><Badge tone="purple">Fictional workspace</Badge></div>
      <nav className={`journey-steps ${isJoiner ? 'journey-steps-joiner' : ''}`} aria-label={isJoiner ? 'Onboarding steps' : 'Employee steps'}>{(isJoiner ? stages.slice(4) : stages.slice(0,4)).map(({id,label,icon:Icon}) => <button type="button" key={id} onClick={() => navigate(id)} disabled={!levels[id] || action.busy} aria-current={step === id ? 'step' : undefined}><Icon size={18}/>{isJoiner && id === 'assess' ? 'Assessment' : label}</button>)}</nav>
      {pending ? <Loading/> : <><Feedback action={action}/>
        {isJoiner && !run && <section className="panel journey-panel journey-reading"><h2>{access ? 'Handover unavailable' : 'No published handover yet'}</h2><p className="muted">{loadError || 'Sign in as Maya and publish the Atlas handover in this tab to begin onboarding.'}</p>{access && <button className="btn secondary journey-spaced" onClick={() => {setPending(true);setLoadError('');setRefreshCount(count => count + 1)}}>Check again</button>}</section>}
        {!isJoiner && loadError && <p className="message">{loadError} Use Restart demo to start a fresh rehearsal.</p>}
        {step === 'capture' && <div className="journey-columns">
          <section className="panel journey-panel">
            <div className="journey-panel-top"><div><h2>Incident console</h2><p>You're on call for Checkout Reliability. Your shift is ending.</p></div><Badge tone="orange">INC-245 · Degraded</Badge></div>
            <div className="journey-incident"><span className="journey-signal"/><div><b>Atlas API checkout failures</b><p>Customer errors persist. The incident still needs an owner when your shift ends.</p></div><Badge>Open incident</Badge></div>
            <div className="journey-control"><span className="stat-icon"><FileText size={18}/></span><div><b>{run ? 'Handoff context recorded' : 'Prepare the handoff'}</b><p>Attach the active incident, current status, and shift note.</p></div>{run ? <Check size={21}/> : <button className="btn primary" disabled={action.busy} onClick={capture}><Plus size={16}/> Add handoff context</button>}</div>
            {run && <div className="journey-choice"><h3>Who takes ownership next?</h3><p>Choose how you’ll handle the shift change while the incident stays open.</p><div className="actions">{run.decision_choices.map(choice => <button key={choice.id} className={`btn ${choice.id === 'ack' ? 'primary' : 'secondary'}`} onClick={() => send('decision',choice.id)} disabled={action.busy || Boolean(run.decision)}>{choice.label}</button>)}</div>{run.decision && <button className="btn quiet small" onClick={() => navigate('discover')}>Review captured decision</button>}
              {!run.note && <details className="quiet-disclosure journey-spaced"><summary>Record a shift update</summary><form className="form-stack" onSubmit={event => submit(event,'update',shiftUpdate)}><label>Authorized work note<input value={shiftUpdate} onChange={event => setShiftUpdate(event.target.value)} maxLength={400}/></label><button className="btn secondary self-start" disabled={action.busy || shiftUpdate.trim().length < 3}>Save update</button></form></details>}
            </div>}
          </section><Evidence sources={run?.sources || []}/>
        </div>}
        {step === 'discover' && run && <div className="journey-columns">
          <section className="panel journey-panel"><div className="journey-panel-top"><div><h2>Dependency map</h2><p>See the evidence linked to Maya’s on-call responsibility.</p></div><Badge tone="orange">{openGap} open</Badge></div>{run.graph && <DependencyMap data={run.graph}/>}<p className="muted caption">Assignments and incident records indicate involvement. Confirm backup ownership with the team.</p></section>
          <aside className="journey-evidence"><h3>Knowledge gaps</h3>{primaryGap && <div className="journey-gap"><Status value={primaryGap.priority}/><h3>{primaryGap.title.split(' · ').at(-1)}</h3><p>{primaryGap.reason}</p><details><summary>Supporting evidence</summary>{primaryGap.evidence.map(source => <p key={source.id}><b>{source.title}</b><br/>{source.excerpt}</p>)}</details></div>}
          <p className="journey-node-detail"><b>Coverage risk</b> · Maya is the documented on-call owner. Confirm who can take over if she is unavailable.</p><button className="btn primary journey-spaced" onClick={() => navigate('extract')}>Answer follow-up <ChevronRight size={17}/></button></aside>
        </div>}
        {step === 'extract' && run && <section className="panel journey-panel journey-reading">
          <div className="journey-panel-top"><div><h2>Decision interview</h2><p>Capture the reasoning, an exception, and a mistake to avoid.</p></div><Badge tone="purple">{run.replies.length} / 2 answered</Badge></div>
          <div className="journey-conversation">{run.questions.map((item,index) => <div key={index}><p className="journey-question"><b>{item.text}</b><small>{item.source === 'Work event' ? 'Triggered by your work' : item.source === 'Local rules' ? item.source : 'Saved follow-up'}</small></p>{run.replies[index] && <p className="journey-reply">{run.replies[index]}</p>}</div>)}</div>
          {run.replies.length < 2 ? <form className="form-stack" onSubmit={event => submit(event,'reply',reply)}><label>Your explanation<textarea rows={3} value={reply} onChange={event => setReply(event.target.value)} maxLength={1800} required/></label><div className="actions"><button className="btn primary" disabled={action.busy || reply.trim().length < 3}>{action.busy ? 'Preparing follow-up…' : 'Record response'}</button><button className="btn secondary" type="button" disabled={action.busy} onClick={() => setReply(run.sample_reply)}>Use sample answer</button></div></form> : <button className="btn primary" onClick={() => navigate('preserve')}>Review the draft</button>}
        </section>}
        {step === 'preserve' && run && <section className="panel journey-panel journey-reading">
          <div className="journey-panel-top"><div><h2>Verify the handover</h2><p>Review the guidance pulled from the interview before Leo can see it.</p></div><Badge tone={run.note ? 'green' : 'orange'}>{run.note ? 'Published' : 'Draft'}</Badge></div>
          {run.note ? <div className="form-stack"><blockquote className="journey-excerpt">{run.note}</blockquote><p className="muted">The handover is ready for Leo in the new joiner workspace.</p><button className="btn secondary self-start" onClick={signOut}>Back to sign-in <ArrowRight size={17}/></button></div>
          : <form className="form-stack" onSubmit={event => submit(event,'verify',draft)}><label>Decision and exception guidance<textarea rows={6} value={draft} onChange={event => setDraft(event.target.value)} maxLength={4000} required/></label>
            <details className="quiet-disclosure"><summary>See extracted reasoning and sources</summary><dl className="journey-outline">{run.outline.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.text || 'Ask Maya to clarify during review.'}</dd></div>)}</dl><p className="muted caption">Sources · Incident console event and Maya’s interview</p></details>
            <div><h3>Scenario rubric</h3><ul className="journey-list">{run.rubric.map(item => <li key={item}>{item}</li>)}</ul></div>
            <label className="checkbox"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)}/> I’ve verified this guidance and approved the scenario criteria.</label>
            <button className="btn primary self-start" disabled={!confirmed || action.busy || draft.trim().length < 3}><ShieldCheck size={17}/> Verify and publish</button>
          </form>}
        </section>}
        {step === 'transfer' && run && <div className="journey-columns">
          <section className="panel journey-panel"><div className="journey-panel-top"><div><h2>Ask about this handover</h2><p>Answers come from Leo’s assigned, published guidance.</p></div><Badge tone="green">Verified source</Badge></div>
          <form className="form-stack" onSubmit={event => submit(event,'ask',question)}><label>Your question<input value={question} onChange={event => setQuestion(event.target.value)} maxLength={1000}/></label><button className="btn primary self-start" disabled={action.busy || question.trim().length < 3}>{action.busy ? 'Searching approved material…' : 'Ask assistant'}</button></form>
          {run.assistant && <div className="journey-answer"><h3>{run.assistant.question}</h3><p>{run.assistant.text}</p><small>{run.assistant.method}</small>{run.assistant.sources.map(source => <div className="journey-citation" key={source.id}><BookOpen size={15}/>{source.title} · {source.location}</div>)}</div>}
          <button className="btn secondary journey-spaced" onClick={() => navigate('assess')}>Open scenario <ChevronRight size={17}/></button></section>
          <aside className="journey-evidence"><h3>Leo’s handover</h3><p>Atlas API · On-call engineer</p><blockquote className="journey-excerpt">{run.note}</blockquote><Badge tone="green">Verified by Maya</Badge></aside>
        </div>}
        {step === 'assess' && run && <section className="panel journey-panel journey-reading"><div className="journey-panel-top"><div><h2>Apply it to a new shift</h2><p>{run.scenario}</p></div><Badge tone="purple">Expert-approved rubric</Badge></div>
          {last && <div className="journey-assessment"><div><h3>{last.score}% rubric coverage</h3>{run.attempts.length > 1 && <small>Previous attempt {run.attempts.at(-2)?.score}%</small>}</div>{last.criteria.map(item => <p key={item.label}><Badge tone={item.demonstrated ? 'green' : 'orange'}>{item.demonstrated ? 'Met' : 'Practice'}</Badge> <b>{item.label}</b>{!item.demonstrated && <small>{item.guidance}</small>}</p>)}
            {last.earned < last.total ? <button className="btn secondary small" onClick={() => {setTraining(!training);setResponse('')}}>{training ? 'Hide targeted practice' : 'Review targeted practice'}</button> : <p className="caption">Next step · Supervised practice with the on-call team.</p>}
          </div>}
          {training && last && <div className="journey-answer"><h3>Practice the missed criterion</h3>{last.training.map(item => <p key={item}>{item}</p>)}<blockquote className="journey-excerpt">{run.note}</blockquote></div>}
          <form className="form-stack journey-spaced" onSubmit={event => submit(event,'assess',response)}><label>{last ? 'Reassessment response' : 'Your response'}<textarea rows={3} value={response} onChange={event => setResponse(event.target.value)} maxLength={4000} required/></label><div className="actions"><button className="btn primary" disabled={action.busy || response.trim().length < 3}>{action.busy ? 'Checking…' : last ? 'Reassess' : 'Check understanding'}</button><button className="btn secondary" type="button" disabled={action.busy} onClick={() => setResponse(run.sample_response)}>{last ? 'Use revised sample' : 'Use initial sample'}</button></div></form>
        </section>}
        <details className="journey-privacy"><summary><LockKeyhole size={16}/> Privacy and audit trail</summary><div><p>Separate sign-ins · Encrypted rehearsal records · Basic email and credential redaction · Offline interview and search</p>{run?.audit.map((entry,index) => <p key={index}><b>{entry.who}</b> · {entry.label}</p>)}</div></details>
      </>}
    </main>
    {notice && current && <aside className="journey-notification" aria-label="Work event notification"><div><Bell size={19}/><b>Continuity AI · Decision captured</b><button type="button" className="btn quiet small" onClick={() => setNotice(false)} aria-label="Dismiss notification"><X size={18}/></button></div><p role="status">{current.text}</p><button className="btn primary small" onClick={() => navigate('discover')}>Review captured decision</button></aside>}
  </div>
}
