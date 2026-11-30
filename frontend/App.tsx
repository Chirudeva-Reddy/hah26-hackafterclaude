import { ArrowUpRight, AudioLines, BookOpen, ChevronDown, ClipboardCheck, Database, FileStack, LayoutGrid, LogOut, Menu, Network, RefreshCw, ShieldCheck, TriangleAlert, UsersRound, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api, hasSession, setSession, type Account, type Config, type Detail, type Role, type Transfer } from './api'
import { Avatar, Badge, Brand, Feedback, Loading, Message, roleLabels, useAction } from './components'
import { WorkspaceContext } from './store'

const Dashboard = lazy(() => import('./overview').then(module => ({default: module.Dashboard})))
const Employees = lazy(() => import('./overview').then(module => ({default: module.Employees})))
const Report = lazy(() => import('./overview').then(module => ({default: module.Report})))
const Documents = lazy(() => import('./sources').then(module => ({default: module.Documents})))
const Graph = lazy(() => import('./sources').then(module => ({default: module.Graph})))
const Gaps = lazy(() => import('./sources').then(module => ({default: module.Gaps})))
const InterviewPage = lazy(() => import('./capture').then(module => ({default: module.InterviewPage})))
const Handover = lazy(() => import('./capture').then(module => ({default: module.Handover})))
const Assistant = lazy(() => import('./learn').then(module => ({default: module.Assistant})))
const Assessments = lazy(() => import('./learn').then(module => ({default: module.Assessments})))
const PitchDemo = lazy(() => import('./PitchDemo').then(module => ({default: module.PitchDemo})))
const GuidedDemo = lazy(() => import('./GuidedDemo').then(module => ({default: module.GuidedDemo})))

const roles: Role[] = ['manager', 'departing', 'replacement']
const contributors: Role[] = ['manager', 'departing']
const stages = [
  {label: 'Overview', icon: LayoutGrid, roles, pages: [{path: '', label: 'Overview'}, {path: 'employee', label: 'Employee profile'}]},
  {label: 'Capture', icon: FileStack, roles: contributors, pages: [{path: 'documents', label: 'Continuous capture'}]},
  {label: 'Review', icon: ShieldCheck, roles: contributors, pages: [{path: 'gaps', label: 'Knowledge gaps'}, {path: 'interview', label: 'Interviews'}, {path: 'graph', label: 'Knowledge graph'}]},
  {label: 'Handover', icon: BookOpen, roles, pages: [{path: 'handover', label: 'Handover library'}, {path: 'assistant', label: 'Ask the assistant'}]},
  {label: 'Assess', icon: ClipboardCheck, roles, pages: [{path: 'assessments', label: 'Assessments'}, {path: 'report', label: 'Progress report'}]},
]

function destinationFor(role: Role, destination: string | null = null) {
  const match = destination?.match(/^\/app\/[a-zA-Z0-9-]+(?:\/([a-z-]+))?(?:\?[^#]*)?$/)
  if (!match) return '/app'
  const valid = stages.some(stage => stage.roles.includes(role) && stage.pages.some(page => page.path === (match[1] || '')))
  return valid ? destination! : '/app'
}

function Landing({config}: {config: Config | null}) {
  return <div className="landing">
    <header className="landing-nav"><Link to="/" aria-label="Continuity AI home"><Brand/></Link><div><a className="landing-workflow" href="#workflow">How it works</a><Link to="/login" className="btn secondary">Sign in</Link></div></header>
    <main id="main-content">
      <section className="landing-hero">
        <div className="landing-copy">
          <span className="landing-eyebrow"><span/> FUTURE OF WORK · KNOWLEDGE TRANSFER</span>
          <h1>Employees leave.<br/>Their knowledge <em>shouldn't.</em></h1>
          <p>Capture the experience behind the work. Give the next person a verified handover, answers with sources, and a way to practice the decisions that matter.</p>
          <div className="actions"><Link className="btn primary" to={config?.mode === 'live' ? '/login' : '/demo'}>{config?.mode === 'live' ? 'Open workspace' : 'Start guided demo'} <ArrowUpRight size={17}/></Link><a href="#workflow" className="btn secondary">See the workflow</a></div>
        </div>
        <div className="hero-visual" aria-label="Illustration of a verified engineer handover">
          <div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="orbit orbit-c"/>
          <div className="visual-card visual-document"><div className="visual-card-head"><span className="feature-icon"><BookOpen size={19}/></span><div><b>Engineering handover</b><small>Atlas API · Platform Engineering</small></div><span className="visual-verified"><ShieldCheck size={18}/></span></div>
            <div className="visual-card-body"><span><i/> Incident response</span><span><i/> Recovery checklist</span><span><i/> Escalation contacts</span></div>
            <div className="visual-card-foot"><Avatar name="Maya Chen"/><div><b>Maya Chen</b><small>Departing engineer</small></div><Badge tone="green">Verified</Badge></div></div>
          <div className="visual-float visual-gap"><TriangleAlert size={19}/><div><b>Knowledge gap</b><small>Recovery decision criteria</small></div></div>
          <div className="visual-float visual-interview"><AudioLines size={20}/><div><b>Interview captured</b><small>Recovery checks recorded</small></div></div>
        </div>
      </section>
      <section className="landing-process" id="workflow"><div className="process-heading"><h2>Complete system workflow</h2><p>Capture starts during everyday work and continues as procedures change.</p></div><ol className="process-grid">{([
        [FileStack, 'Continuous knowledge capture', 'Collect documents, work events, and employee updates in a single evidence feed.'],
        [Network, 'Knowledge dependency mapping', 'Connect the evidence to responsibilities, systems, and the people who support them.'],
        [TriangleAlert, 'Knowledge gap detection', 'Check new evidence for missing guidance and reported changes.'],
        [AudioLines, 'Adaptive AI interviews', 'Ask employees about the decisions and exceptions behind real work.'],
        [ShieldCheck, 'Human verification', 'Have the employee verify captured guidance before the manager publishes it.'],
        [Database, 'Living knowledge base', 'Keep approved guidance available and review fresh evidence as it arrives.'],
        [BookOpen, 'Intelligent handover and assistant', 'Give the successor approved procedures and answers with source citations.'],
        [ClipboardCheck, 'Scenario-based assessment', 'Evaluate how the successor explains a practical decision against an approved rubric.'],
        [RefreshCw, 'Retraining and reassessment', 'Review missed criteria, practice with a supervisor, and compare subsequent attempts.'],
      ] as const).map(([Step, title, desc]) => <li key={title}><span className="feature-icon"><Step size={22}/></span><h3>{title}</h3><p>{desc}</p></li>)}</ol></section>
    </main>
    <footer className="landing-footer"><Brand/><span>Built for knowledge transfer across teams.</span><Link to="/login">Open workspace</Link></footer>
  </div>
}

function Login({config, signedIn, switchRole}: {config: Config | null; signedIn: (account: Account) => void; switchRole: boolean}) {
  const action = useAction()
  const navigate = useNavigate()
  const params = new URLSearchParams(useLocation().search)
  const suggestedRole = params.get('role')
  async function connect(path: string, body?: unknown) {
    await action.run(async () => {
      const session = await api<{token: string; user: Account}>(path, 'POST', body)
      if (hasSession()) await api('/logout', 'POST').catch(() => undefined)
      setSession(session.token)
      signedIn(session.user)
      const target = switchRole && path.startsWith('/demo/') ? destinationFor(session.user.role, params.get('returnTo')) : '/app'
      const transferId = target.split('?')[0].split('/')[2]
      const allowed = !transferId || transferId === 'workspace' || (await api<Transfer[]>('/transfers').catch(() => [])).some(item => item.id === transferId)
      navigate(allowed ? target : '/app', {replace: true})
    })
  }
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    void connect('/login', Object.fromEntries(data))
  }
  return <main className="login-wrap" id="main-content"><Link to="/" className="login-brand"><Brand/></Link><div className="login-card panel"><span className="feature-icon"><ShieldCheck size={25}/></span><h1>{switchRole ? 'Switch workspace role' : 'Welcome to Continuity'}</h1><p className="muted">Access your knowledge transfer workspace.</p>
    {!config && <Loading text="Checking workspace configuration…"/>}
    {config?.mode === 'demo' && <div className="demo-login"><Badge tone="purple">Demo mode</Badge><p>Choose a role in the fictional Northstar Labs workspace.</p><div className="role-buttons">{([['manager', UsersRound], ['departing', AudioLines], ['replacement', BookOpen]] as const).map(([role, Icon]) => <button className={`role-button ${role === suggestedRole ? 'suggested-role' : ''}`} key={role} disabled={action.busy} onClick={() => void connect('/demo/' + role)}><Icon size={19}/><span>{roleLabels[role]}</span><ArrowUpRight size={16}/></button>)}</div></div>}
    <Feedback action={action}/>
    {(!switchRole || config?.mode === 'live') && (config?.mode === 'demo' ? <details className="work-login"><summary>Sign in with a work account</summary><CredentialsForm submit={onSubmit} busy={action.busy}/></details> : <CredentialsForm submit={onSubmit} busy={action.busy}/>)}
  </div></main>
}

function CredentialsForm({submit, busy}: {submit: (event: FormEvent<HTMLFormElement>) => void; busy: boolean}) {
  return <form className="form-stack" onSubmit={submit}>
    <label>Work email<input name="email" type="email" autoComplete="username" required/></label>
    <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
    <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
  </form>
}

function Shell({user, config, signOut}: {user: Account; config: Config; signOut: () => void}) {
  const {tid = 'workspace', '*': path = ''} = useParams()
  const [transfers, setTransfers] = useState<Transfer[]>([])
  const [transfer, setTransfer] = useState<Detail | null>(null)
  const [loaded, setLoaded] = useState('')
  const [error, setError] = useState('')
  const [drawer, setDrawer] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const navigation = useNavigate()
  const location = useLocation()
  const base = '/app/' + tid
  const refresh = useCallback(async () => {
    const list = await api<Transfer[]>('/transfers')
    setTransfers(list)
    if (tid !== 'workspace') setTransfer(await api<Detail>('/transfers/' + tid))
    else setTransfer(null)
  }, [tid])
  useEffect(() => {
    let cancelled = false
    setError('')
    void Promise.all([api<Transfer[]>('/transfers'), tid === 'workspace' ? Promise.resolve(null) : api<Detail>('/transfers/' + tid)]).then(([list, detail]) => {
      if (!cancelled) {setTransfers(list); setTransfer(detail); setLoaded(tid)}
    }).catch((failure: Error) => {if (!cancelled) {setError(failure.message); setLoaded(tid)}})
    return () => {cancelled = true}
  }, [tid, user.id])
  useEffect(() => {setDrawer(false); setAccountOpen(false)}, [path, tid])
  const permitted = stages.filter(stage => stage.roles.includes(user.role))
  const currentStage = permitted.find(stage => stage.pages.some(page => page.path === path))
  const page = currentStage?.pages.find(item => item.path === path)
  const switchLink = '/login?' + new URLSearchParams({switch: '1', returnTo: location.pathname + location.search})
  const initial = loaded !== tid
  return <WorkspaceContext.Provider value={{user, config, transfers, transfer: initial ? null : transfer, base, refresh}}>
    <div className="shell">
      {drawer && <button className="overlay" aria-label="Close navigation" onClick={() => setDrawer(false)}/>}
      <aside className={`sidebar ${drawer ? 'sidebar-open' : ''}`}>
        <Link className="sidebar-brand" to={base}><Brand/></Link>
        <div className="workspace-name">{config.mode === 'demo' ? 'Northstar Labs' : 'Continuity Workspace'}</div>
        <nav className="stage-nav nav-group" aria-label="Workflow navigation">{permitted.filter(stage => tid !== 'workspace' || stage.label === 'Overview').map(stage => {
          const Icon = stage.icon
          const route = stage.pages[0].path
          return <Link key={stage.label} className={currentStage === stage ? 'active' : ''} aria-current={currentStage === stage ? 'true' : undefined} to={base + (route ? '/' + route : '')}><Icon size={19}/><span>{stage.label}</span></Link>
        })}</nav>
        <div className="sidebar-foot">{accountOpen && <div className="account-menu"><span>{user.email}</span><button onClick={signOut}><LogOut size={15}/> Sign out</button></div>}
          <button className="user-menu" aria-expanded={accountOpen} onClick={() => setAccountOpen(!accountOpen)}><Avatar name={user.name}/><span><b>{user.name}</b><small>{roleLabels[user.role]}</small></span><ChevronDown size={16}/></button>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-header">
          <button className="icon-button mobile-menu" aria-label={drawer ? 'Close menu' : 'Open menu'} onClick={() => setDrawer(!drawer)}>{drawer ? <X size={22}/> : <Menu size={22}/>}</button>
          <div className="breadcrumbs"><b>{currentStage?.label || 'Overview'}</b></div>
          <div className="top-actions">{transfers.length > 1 && <select aria-label="Select transfer" value={tid} onChange={event => navigation('/app/' + event.target.value + (path ? '/' + path.split('/')[0] : ''))}><option disabled value="workspace">Select transfer</option>{transfers.map(t => <option key={t.id} value={t.id}>{t.employee}</option>)}</select>}
            {config.mode === 'demo' ? <><Badge tone="purple">Demo</Badge><Link className="top-demo" to={switchLink}>Switch role <ChevronDown size={13}/></Link></> : config.ai === 'offline' ? <Badge tone="purple">Offline AI</Badge> : <Badge tone="green">OpenAI enabled</Badge>}
          </div>
        </header>
        <main className="workspace-content" id="main-content">
          {initial ? <Loading/> : error ? <Message error>{error} <Link to="/app">Return to workspace</Link></Message> : !page ? <Navigate to={base} replace/> : !transfer && path !== 'employee' && path !== '' ? <Navigate to={base + '/employee'} replace/> : <div key={tid}>
          {transfer && currentStage && currentStage.label !== 'Overview' && currentStage.pages.length > 1 && <nav className="stage-tabs" aria-label={currentStage.label + ' pages'}>{currentStage.pages.map(tab => <NavLink key={tab.path} to={base + '/' + tab.path}>{tab.label}</NavLink>)}</nav>}
          <Suspense fallback={<Loading text="Loading page…"/>}><Routes>
            <Route index element={<Dashboard/>}/>
            <Route path="employee" element={<Employees/>}/>
            <Route path="documents" element={<Documents/>}/>
            <Route path="graph" element={<Graph/>}/>
            <Route path="gaps" element={<Gaps/>}/>
            <Route path="interview" element={<InterviewPage/>}/>
            <Route path="handover" element={<Handover/>}/>
            <Route path="assistant" element={<Assistant/>}/>
            <Route path="assessments" element={<Assessments/>}/>
            <Route path="report" element={<Report/>}/>
            <Route path="*" element={<Navigate to={base} replace/>}/>
          </Routes></Suspense></div>}
        </main>
      </div>
    </div>
  </WorkspaceContext.Provider>
}

function Start() {
  const [path, setPath] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    api<Transfer[]>('/transfers').then(list => {if (!cancelled) setPath(list[0] ? '/app/' + list[0].id : '/app/workspace/employee')})
      .catch((failure: Error) => {if (!cancelled) setError(failure.message)})
    return () => {cancelled = true}
  }, [])
  if (error) return <Message error>{error} <Link to="/login?switch=1">Return to sign in</Link></Message>
  return path ? <Navigate to={path} replace/> : <Loading/>
}

export function App() {
  const [config, setConfig] = useState<Config | null>(null)
  const [configError, setConfigError] = useState('')
  const [user, setUser] = useState<Account | null>(null)
  const [checking, setChecking] = useState(hasSession)
  const location = useLocation()
  useEffect(() => {window.scrollTo(0, 0)}, [location.pathname])
  useEffect(() => {
    api<Config>('/config').then(setConfig).catch(() => setConfigError('The API is unavailable. Start the Continuity AI backend and reload this page.'))
    if (hasSession()) api<Account>('/me').then(setUser).catch(() => setSession()).finally(() => setChecking(false))
    const expire = () => setUser(null)
    window.addEventListener('continuity-expired', expire)
    return () => window.removeEventListener('continuity-expired', expire)
  }, [])
  const navigate = useNavigate()
  async function signOut() {await api('/logout', 'POST').catch(() => undefined); setSession(); setUser(null); navigate('/login')}
  const switchRole = new URLSearchParams(location.search).get('switch') === '1'
  const guidedDemo = config?.mode === 'demo' ? <Suspense fallback={<Loading/>}><GuidedDemo/></Suspense> : config?.mode === 'live' ? <Navigate to="/login" replace/> : <Loading/>
  return <><a className="skip-link" href="#main-content">Skip to main content</a>{configError && <Message error>{configError}</Message>}<Routes>
    <Route path="/" element={<Landing config={config}/>}/>
    <Route path="/demo/quick" element={config?.mode === 'demo' ? <Suspense fallback={<Loading/>}><PitchDemo/></Suspense> : config?.mode === 'live' ? <Navigate to="/login" replace/> : <Loading/>}/>
    <Route path="/demo/*" element={guidedDemo}/>
    <Route path="/login" element={checking ? <Loading/> : user && !switchRole ? <Navigate to="/app" replace/> : <Login config={config} signedIn={setUser} switchRole={switchRole}/>}/>
    <Route path="/app" element={checking ? <Loading/> : user ? <Start key={user.id}/> : <Navigate to="/login" replace/>}/>
    <Route path="/app/:tid/*" element={checking || (user && !config) ? <Loading/> : user && config ? <Shell key={user.id} user={user} config={config} signOut={() => void signOut()}/> : <Navigate to="/login" replace/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></>
}
