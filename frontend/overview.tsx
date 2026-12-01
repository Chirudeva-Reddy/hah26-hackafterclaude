import { Activity, AudioLines, BookCheck, CalendarDays, Check, ChevronRight, ClipboardCheck, FileText, ListChecks, Plus, Radio, ShieldCheck, UsersRound } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { api, type Account, type Detail, type Responsibility, type Role } from './api'
import { Avatar, Badge, dateLabel, Empty, Feedback, PageTitle, Progress, RiskList, roleLabels, Status, useAction } from './components'
import { useWorkspace } from './store'

function nextAction(transfer: Detail, role: Role) {
  if (role === 'replacement') {
    const latest = transfer.attempts[0]
    if (latest) return {title:'Review your assessment feedback', description:'See which criteria you demonstrated and what to practice next.', path:'assessments?scenario=' + latest.scenario_id, label:'Open assessment', icon:ClipboardCheck}
    return {title:'Read your verified handover', description:'Start with the published guidance for this transfer.', path:'handover', label:'Open handover', icon:BookCheck}
  }
  const handover = transfer.knowledge.filter(item => item.status === (role === 'manager' ? 'verified' : 'draft')).at(-1)
  if (handover) return {
    title: role === 'manager' ? 'Publish the verified handover' : 'Verify the handover draft',
    description: handover.title, path: 'handover?item=' + handover.id, label: 'Review handover', icon: ShieldCheck,
  }
  const interview = transfer.interviews.filter(session => session.status === 'active').at(-1)
  if (interview) return {
    title: role === 'manager' ? 'Review the open interview' : 'Continue your interview',
    description: transfer.gaps.find(gap => gap.id === interview.gap_id)?.title,
    path: 'interview?session=' + interview.id, label: 'Open interview', icon: AudioLines,
  }
  return {title:'Capture knowledge from everyday work', description:'Add a work event, employee update, or document to check for gaps.', path:'documents', label:'Open capture', icon:FileText}
}

export function Dashboard() {
  const {base, transfer, transfers, user} = useWorkspace()
  const manager = user.role === 'manager'
  const replacement = user.role === 'replacement'
  if (!transfer) return <><PageTitle title="Overview"/><div className="panel"><Empty title="No active transfers yet"><Link className="btn primary" to={base + '/employee'}>{manager ? 'Set up a transfer' : 'View employee profile'}</Link></Empty></div></>

  const m = transfer.metrics
  const to = (path: string) => base + '/' + path
  const steps = [
    {title:'Capture', description:'Collect documents, work events, and updates.', path:'documents', icon:FileText, show:!replacement},
    {title:'Review', description:'Check what’s missing and interview the expert.', path:'gaps', icon:ShieldCheck, show:!replacement},
    {title:'Handover', description:replacement ? 'Read verified guidance and ask questions.' : 'Verify and publish guidance for the successor.', path:'handover', icon:BookCheck, show:true},
    {title:'Assess', description:'Practice a scenario and review the result.', path:'assessments', icon:ClipboardCheck, show:true},
  ].filter(step => step.show)
  const next = nextAction(transfer, user.role)
  const metrics = [
    {label:'Sources captured', value:m.documents + m.events + m.employee_updates},
    {label:'Open knowledge gaps', value:m.gaps - m.resolved},
    {label:'Published handovers', value:m.published},
    {label:'Assessment coverage', value:m.score === null ? 'Pending' : m.score + '%'},
  ]

  return <div className="dashboard">
    <PageTitle eyebrow="Workspace overview" title="Transfer overview" description={transfer.team} action={<>
      <Link className="btn secondary" to={to('employee')}>Employee profile</Link>
      {manager && <Link className="btn secondary" to={to('employee?create=transfer')}><Plus size={17}/> New transfer</Link>}
    </>}/>
    <div className="overview-strip">
      <section className="panel overview-people-card" aria-label="Transfer assignment">
        <div className="overview-people-meta">
          <Badge tone="purple">{m.progress}% complete</Badge>
          <span className="muted caption">Due {dateLabel(transfer.due)}</span>
        </div>
        <div className="overview-people">
          <div><Avatar name={transfer.employee}/><span><b>{transfer.employee}</b><small>{transfer.title}</small></span></div>
          <span className="people-arrow" aria-label="Handing over to"><ChevronRight size={18}/></span>
          <div><Avatar name={transfer.replacement}/><span><b>{transfer.replacement}</b><small>Replacement employee</small></span></div>
        </div>
        <Progress value={m.progress}/>
      </section>
      <section className="overview-next" aria-label="Next action">
        <span className="feature-icon"><next.icon size={22}/></span>
        <div><h2>{next.title}</h2>{next.description && <p>{next.description}</p>}</div>
        <Link className="btn primary" to={to(next.path)}>{next.label}</Link>
      </section>
    </div>
    <div className="overview-columns">
      <section className="panel overview-workflow" aria-labelledby="workflow-heading">
        <div className="panel-heading"><h2 id="workflow-heading">Transfer workflow</h2><Badge tone="neutral">{steps.length} stages</Badge></div>
        <div className="workflow-grid">{steps.map(({title, description, path, icon: Icon}) => <Link className="workflow-card" to={to(path)} key={path}><span className="stat-icon"><Icon size={18}/></span><h3>{title}</h3><p>{description}</p><ChevronRight size={17} aria-hidden="true"/></Link>)}</div>
      </section>
      <section className="panel overview-summary" aria-labelledby="summary-heading">
        <div className="panel-heading"><h2 id="summary-heading">Progress at a glance</h2><Link className="text-link" to={to('report')}>View progress report</Link></div>
        <dl>{metrics.map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}</dl>
      </section>
    </div>
    {transfers.length > 1 && <section className="panel dashboard-panel active-transfer"><div className="panel-heading"><h2>Active transfers</h2></div>
      <div className="table-scroll"><table><thead><tr><th>Employee</th><th>Replacement</th><th>Due date</th><th>Transfer progress</th></tr></thead><tbody>{transfers.map(item => <tr key={item.id}><td><Link className="person-link" to={'/app/' + item.id}><Avatar name={item.employee}/><span><b>{item.employee}</b><small>{item.title}</small></span></Link></td><td>{item.replacement}</td><td>{dateLabel(item.due)}</td><td><div className="table-progress"><Progress value={item.metrics.progress}/><b>{item.metrics.progress}%</b></div></td></tr>)}</tbody></table></div>
    </section>}
  </div>
}

const defaultResponsibility: Responsibility = {name:'', project:'', system:'', impact:'medium', terms:[]}

export function Employees() {
  const {transfer, user, transfers} = useWorkspace()
  const {search} = window.location
  const [form, setForm] = useState<'account'|'transfer'|null>(new URLSearchParams(search).get('create') === 'transfer' ? 'transfer' : null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountsLoaded, setAccountsLoaded] = useState(false)
  const [rows, setRows] = useState<Responsibility[]>([{...defaultResponsibility}])
  const action = useAction()
  const navigate = useNavigate()
  function fetchAccounts() {
    return action.run(async () => {
      setAccounts(await api<Account[]>('/accounts'))
      setAccountsLoaded(true)
    })
  }
  useEffect(() => {
    if (form === 'transfer' && user.role === 'manager') void fetchAccounts()
  }, [form, user.role])
  function open(next: 'account'|'transfer') {
    setForm(next)
  }
  // An overview link can open the form before the account list has loaded.
  const needsAccounts = form === 'transfer' && !accountsLoaded
  function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    void action.run(async () => {
      const account = await api<Account>('/accounts', 'POST', fields)
      setAccounts(list => [...list, account])
      action.setNotice(account.name + ' was registered.')
      setForm(null)
    })
  }
  function submitTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    void action.run(async () => {
      const created = await api<{id:string}>('/transfers', 'POST', {...fields,responsibilities:rows})
      setForm(null)
      navigate('/app/' + created.id + '/employee')
    })
  }
  function update(index: number, data: Partial<Responsibility>) {setRows(list => list.map((row,i) => i === index ? {...row,...data} : row))}
  return <>
    <PageTitle title="Employee profile" description="Define who is transferring knowledge and what the handover should cover." action={user.role === 'manager' && <><button className="btn secondary" onClick={() => open('account')}><UsersRound size={16}/> Register employee</button><button className="btn primary" onClick={() => open('transfer')}><Plus size={17}/> New transfer</button></>}/>
    <Feedback action={action}/>
    {form === 'account' && user.role === 'manager' && <section className="panel section-card"><div className="panel-heading"><h2>Register employee</h2><button className="btn secondary small" onClick={() => setForm(null)}>Close</button></div><form className="form-stack" onSubmit={submitAccount}><div className="form-grid"><label>Full name<input name="name" required minLength={2}/></label><label>Work email<input name="email" type="email" required/></label><label>Role<select name="role">{(['departing','replacement','manager'] as const).map(role => <option key={role} value={role}>{roleLabels[role]}</option>)}</select></label><label>Initial password<input name="password" type="password" autoComplete="new-password" required minLength={10}/></label></div><button className="btn primary self-start" disabled={action.busy}>Register employee</button></form></section>}
    {form === 'transfer' && user.role === 'manager' && <section className="panel section-card"><div className="panel-heading"><h2>Start a knowledge transfer</h2><button className="btn secondary small" onClick={() => setForm(null)}>Close</button></div>
      {needsAccounts ? <button className="btn secondary" disabled={action.busy} onClick={() => void fetchAccounts()}>{action.busy ? 'Loading…' : 'Load eligible employees'}</button> : <form className="form-stack" onSubmit={submitTransfer}><div className="form-grid">
        <label>Departing employee<select name="employee_id" required><option value="">Select employee</option>{accounts.filter(a => a.role === 'departing').map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Replacement employee<select name="replacement_id" required><option value="">Select employee</option>{accounts.filter(a => a.role === 'replacement').map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Role title<input name="title" required/></label><label>Team<input name="team" required/></label><label>Transfer due date<input name="due" type="date" required/></label></div>
        <label>Role overview<textarea name="overview" rows={3} required/></label>
        {rows.map((row,i) => <fieldset key={i} className="form-grid"><legend>Responsibility {i+1}</legend><label>Name<input required value={row.name} onChange={e => update(i,{name:e.target.value})}/></label><label>Project<input required value={row.project} onChange={e => update(i,{project:e.target.value})}/></label><label>System<input required value={row.system} onChange={e => update(i,{system:e.target.value})}/></label><label>Business impact<select value={row.impact} onChange={e => update(i,{impact:e.target.value as Responsibility['impact']})}><option value="critical">Critical</option><option value="medium">Medium</option><option value="low">Low</option></select></label><label>Search terms (comma separated)<input required onChange={e => update(i,{terms:e.target.value.split(',').map(t => t.trim()).filter(Boolean)})}/></label>{rows.length > 1 && <button type="button" className="btn secondary self-end" onClick={() => setRows(list => list.filter((_,n) => n !== i))}>Remove responsibility</button>}</fieldset>)}
        <div className="actions"><button type="button" className="btn secondary" onClick={() => setRows(list => [...list,{...defaultResponsibility}])}><Plus size={16}/> Add responsibility</button><button className="btn primary" disabled={action.busy}>Start transfer</button></div>
      </form>}</section>}
    {transfer ? <><section className="panel section-card profile-top"><Avatar name={transfer.employee} className="avatar-large"/><div><h2>{transfer.employee}</h2><p>{transfer.title} · {transfer.team}</p><p>{transfer.overview}</p><div className="actions"><Badge tone="purple"><UsersRound size={14}/> Successor: {transfer.replacement}</Badge><Badge><CalendarDays size={14}/> Due {dateLabel(transfer.due)}</Badge></div></div></section>
      <section className="panel section-card"><div className="panel-heading"><h2>Transfer responsibilities</h2><Badge>{transfer.responsibilities.length} in scope</Badge></div>{transfer.responsibilities.map(r => <div className="line-row" key={r.name}><span className="stat-icon violet"><FileText size={17}/></span><div><b>{r.name}</b><small>{r.project} · {r.system}</small></div><Status value={r.impact}/></div>)}</section></> : <section className="panel"><Empty title="No employee transfer selected">{user.role === 'manager' ? 'Register employees and start a transfer to define the handover scope.' : 'Your manager can assign a transfer to this account.'}</Empty>{transfers.map(t => <Link className="line-row" key={t.id} to={'/app/' + t.id + '/employee'}>{t.employee}<ChevronRight size={16}/></Link>)}</section>}
  </>
}

export function Report() {
  const {transfer, base, user} = useWorkspace()
  if (!transfer) return null
  const m = transfer.metrics
  const coverage = [
    {name:'Resolved', value:m.resolved, color:'#6847df'},
    {name:'Awaiting review', value:m.in_review, color:'#ad9af9'},
    {name:'Open', value:m.gaps-m.resolved-m.in_review, color:'#ece8fe'},
  ]
  return <><PageTitle title="Progress report" description={transfer.employee + ' → ' + transfer.replacement} action={<button className="btn secondary" onClick={() => window.print()}>Print report</button>}/>
    <div className="dashboard-grid">
      <section className="panel section-card"><div className="panel-heading"><div><h2>Transfer milestones</h2><p>{transfer.stages.filter(s => s.done).length} of {transfer.stages.length} complete</p></div><Badge tone="purple">{m.progress}%</Badge></div><Progress value={m.progress}/><div className="milestones">{transfer.stages.map(stage => <div className="line-row" key={stage.name}><span className={`stat-icon ${stage.done ? 'mint' : 'gray'}`}>{stage.done ? <Check size={17}/> : <Radio size={17}/>}</span><b>{stage.name}</b><Badge tone={stage.done ? 'green' : 'neutral'}>{stage.done ? 'Complete' : 'Pending'}</Badge></div>)}</div></section>
      <section className="panel section-card"><div className="panel-heading"><div><h2>Coverage and readiness</h2><p>Counts reflect persisted transfer records</p></div><ListChecks size={19}/></div>{[
        ['Evidence sources collected', m.documents + m.events + m.employee_updates], ['Knowledge hypotheses resolved', `${m.resolved} / ${m.gaps}`], ['Critical gaps remaining', m.critical], ['Interview sessions captured', `${m.interviews_completed} / ${m.interviews}`], ['Published handovers',m.published], ['Assessment attempts',m.attempts], ['Latest score by scenario (mean)',m.score === null ? 'Pending' : m.score + '%'],
        ].map(([label,value]) => <div className="line-row" key={label}><span>{label}</span><b>{value}</b></div>)}<p className="muted caption">Assessment results measure demonstrated rubric coverage. Professional competence requires supervised evaluation.</p></section>
    </div>
    {m.gaps > 0 && <section className="panel section-card"><div className="panel-heading"><h2>Knowledge coverage</h2></div>
      <div className="chart-and-legend report-chart"><div className="donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={coverage} innerRadius="68%" outerRadius="95%" dataKey="value" stroke="none" startAngle={90} endAngle={-270} isAnimationActive={false}>{coverage.map(slice => <Cell key={slice.name} fill={slice.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div className="donut-center"><strong>{m.coverage}%</strong><span>resolved</span></div></div>
        <div className="chart-legend">{coverage.map(slice => <div key={slice.name}><i style={{backgroundColor:slice.color}}/><span>{slice.name}</span><b>{slice.value}</b></div>)}</div></div>
    </section>}
    {user.role !== 'replacement' && <><section className="panel section-card"><div className="panel-heading"><div><h2>Critical coverage risks</h2><p>Assigned responsibilities with unresolved critical hypotheses. Backup knowledge holders require confirmation.</p></div><Link to={base + '/graph'} className="text-link">Open graph <ChevronRight size={15}/></Link></div><RiskList risks={transfer.risks}/></section>
      <section className="panel section-card"><div className="panel-heading"><div><h2>Activity log</h2><p>Recent changes recorded for this transfer</p></div><Activity size={19}/></div>{transfer.activity.map(entry => <div className="line-row" key={entry.id}><Avatar name={entry.actor}/><div><b>{entry.action}</b><small>{entry.actor}</small></div><span className="muted">{dateLabel(entry.created_at)}</span></div>)}</section></>}
  </>
}
