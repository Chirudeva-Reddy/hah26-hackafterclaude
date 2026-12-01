import { BookOpen, CheckCircle2, CircleHelp, ClipboardCheck, Plus, Send, ShieldCheck, MessagesSquare, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, type Answer, type Criterion, type Result, type Scenario } from './api'
import { Avatar, Badge, dateLabel, Empty, Feedback, ModeNotice, PageTitle, Progress, SourceList, useAction } from './components'
import { useWorkspace } from './store'

export function Assistant() {
  const {transfer, base, config, user} = useWorkspace()
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<{question:string; answer:Answer}[]>([])
  const action = useAction()
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages])
  if (!transfer) return null
  const published = transfer.knowledge.filter(k => k.status === 'published')
  function ask(text: string) {
    void action.run(async () => {
      const answer = await api<Answer>('/transfers/' + transfer!.id + '/assistant','POST',{question:text.trim(),context:messages.slice(-3).map(m => m.question)})
      setMessages(list => [...list,{question:text,answer}])
      setQuestion('')
    })
  }
  const suggested = published.slice(-3).reverse().map(k => 'What should I know about ' + k.title.toLowerCase() + '?')
  return <><PageTitle title="Knowledge assistant" description="Ask about approved handover material and trace each answer to its sources."/>
    <ModeNotice demo={config.mode === 'demo'} offline={config.ai === 'offline'}/><Feedback action={action}/>
    <section className="panel chat-panel assistant-panel"><div className="chat-head"><span className="feature-icon"><MessagesSquare size={23}/></span><div><h2>Continuity assistant</h2><p>Searches {published.length} published handover{published.length !== 1 ? 's' : ''} for this transfer</p></div>{messages.length > 0 && <button className="btn secondary small" disabled={action.busy} onClick={() => setMessages([])}>Clear chat</button>}</div>
      <div className="chat-messages" ref={log} role="log" aria-label="Assistant conversation">{!messages.length && <div className="assistant-start"><span className="assistant-start-icon"><MessagesSquare size={28}/></span><h2>What would you like to know?</h2><p>Ask about a procedure, decision, or handoff covered in the verified library.</p><div className="suggestions">{suggested.map(s => <button className="btn secondary" key={s} disabled={action.busy} onClick={() => ask(s)}><CircleHelp size={16}/>{s}</button>)}</div>{!published.length && <Link className="text-link" to={base + '/handover'}>View handover library</Link>}</div>}
        {messages.map((message,i) => <div key={i}><div className="chat-turn turn-employee"><Avatar name={user.name}/><div><b>You</b><div className="chat-bubble">{message.question}</div></div></div><div className="chat-turn turn-assistant"><span className="chat-icon"><MessagesSquare size={16}/></span><div><b>Continuity assistant</b><div className="chat-bubble">{message.answer.answer}</div>{message.answer.citations.map((citation,j) => <details className="citation" key={j}><summary><BookOpen size={15}/>{citation.title} · {citation.label}</summary><p>{citation.text}</p><SourceList sources={citation.sources}/></details>)}</div></div></div>)}</div>
      <form className="composer" onSubmit={e => {e.preventDefault();if (question.trim().length >= 3) ask(question)}}><label>Ask a question<textarea rows={2} value={question} maxLength={1500} onChange={e => setQuestion(e.target.value)} placeholder="How should I prepare for the next on-call handoff?"/></label><div className="composer-actions"><span className="muted caption">Answers depend on the available approved sources.</span><button className="btn primary" disabled={action.busy || question.trim().length < 3}><Send size={16}/>{action.busy ? 'Searching…' : 'Ask assistant'}</button></div></form>
    </section>
  </>
}

function Evaluation({result}: {result: Result}) {
  return <div className="assessment-results"><div className="panel-heading"><div><h3>Demonstrated coverage</h3><p>{result.earned} of {result.total} rubric criteria · {result.method}</p></div><strong className="score">{result.score}%</strong></div><Progress value={result.score}/>
    {result.criteria.map((criterion,i) => <div className="assessment-criterion" key={i}><span className={`stat-icon ${criterion.demonstrated ? 'mint' : 'rose'}`}>{criterion.demonstrated ? <CheckCircle2 size={18}/> : <TriangleAlert size={18}/>}</span><div><b>{criterion.label}</b><p>{criterion.rationale}</p>{!criterion.demonstrated && <p>{criterion.guidance}</p>}{criterion.incorrect_assumption && <p><b>Incorrect assumption:</b> {criterion.incorrect_assumption}</p>}</div></div>)}
    {!!result.recommendations.length && <><h3>Recommended learning</h3><ul>{result.recommendations.map((value,i) => <li key={i}>{value}</li>)}</ul></>}
    {!!result.training.length && <><h3>Supervised practice</h3><ul>{result.training.map((value,i) => <li key={i}>{value}</li>)}</ul></>}
    <p className="muted caption">Professional competence requires supervised evaluation.</p>
  </div>
}

function ScenarioEditor({scenario}: {scenario: Scenario}) {
  const {base, transfer, user, refresh} = useWorkspace()
  const [title,setTitle] = useState(scenario.title)
  const [prompt,setPrompt] = useState(scenario.prompt)
  const [criteria,setCriteria] = useState<Criterion[]>(scenario.criteria || [])
  const [response,setResponse] = useState('')
  const [result,setResult] = useState<Result | null>(null)
  const action = useAction()
  if (!transfer) return null
  const path = `/transfers/${transfer.id}/scenarios/${scenario.id}`
  const editable = user.role === 'departing' && !scenario.approved
  const attempts = transfer.attempts.filter(item => item.scenario_id === scenario.id)
  const latest = result || attempts[0]?.result
  const previous = attempts[1]?.result
  function update(index: number, patch: Partial<Criterion>) {setCriteria(list => list.map((item,i) => i === index ? {...item,...patch} : item))}
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const approved = submitter?.value === 'approve'
    void action.run(async () => {
      await api(path,'PATCH',{title,prompt,criteria,approved,version:scenario.version})
      await refresh()
      action.setNotice(approved ? 'Expert rubric approved for the replacement employee.' : 'Scenario draft saved.')
    })
  }
  return <section className="panel section-card scenario-card">
    <div className="panel-heading"><div><h2>{scenario.title}</h2><p>Open-ended workplace scenario</p></div><Badge tone={scenario.approved ? 'green' : 'orange'}>{scenario.approved ? 'Expert approved' : 'Draft rubric'}</Badge></div>
    <Feedback action={action}/>
    {editable ? <form className="form-stack" onSubmit={review}><label>Scenario title<input required minLength={2} maxLength={120} value={title} onChange={e => setTitle(e.target.value)}/></label><label>Scenario prompt<textarea value={prompt} onChange={e => setPrompt(e.target.value)} required rows={4}/></label>
      {criteria.map((value,i) => <fieldset className="form-stack" key={i}><legend>Rubric criterion {i+1}</legend><label>Criterion<input value={value.label} required onChange={e => update(i,{label:e.target.value})}/></label><label>Expected guidance<textarea required value={value.guidance} rows={2} onChange={e => update(i,{guidance:e.target.value})}/></label><label>Offline scoring signals (comma separated)<input required defaultValue={value.signals.join(', ')} onChange={e => update(i,{signals:e.target.value.split(',').map(s => s.trim()).filter(Boolean)})}/></label>{criteria.length > 1 && <button type="button" className="btn secondary small self-start" onClick={() => setCriteria(list => list.filter((_,j) => i !== j))}>Remove criterion</button>}</fieldset>)}
      <div className="actions"><button className="btn secondary" type="button" disabled={criteria.length >= 10} onClick={() => setCriteria([...criteria,{label:'',guidance:'',signals:[]}])}><Plus size={16}/> Add criterion</button><button className="btn secondary" value="save" disabled={action.busy}>Save rubric</button><button className="btn primary" value="approve" disabled={action.busy}><ShieldCheck size={16}/> Approve rubric</button></div>
    </form> : <><div className="scenario-prompt"><h3>The situation</h3><p>{scenario.prompt}</p></div>
      {user.role !== 'replacement' && scenario.criteria?.map((c,i) => <div className="line-row" key={i}><ClipboardCheck size={17}/><div><b>{c.label}</b><small>{c.guidance}</small></div></div>)}
      {!scenario.approved && <p className="muted">Awaiting review by the departing employee.</p>}
      {latest && previous && <div className="comparison-banner"><b>Reassessment comparison</b><p>Previous attempt {previous.score}% · Latest attempt {latest.score}%</p></div>}
      {latest && <Evaluation result={latest}/>}
      {user.role === 'replacement' && scenario.approved && <form className="form-stack practice-form" onSubmit={e => {e.preventDefault();void action.run(async () => {
        const evaluation = await api<Result>(path + '/attempts','POST',{response})
        setResult(evaluation)
        await refresh()
        setResponse('')
      })}}><label>{attempts.length ? 'Try the scenario again' : 'Your response'}<textarea required minLength={2} maxLength={8000} rows={4} placeholder="Describe your actions and how you would verify the outcome." value={response} onChange={e => setResponse(e.target.value)}/></label><div className="actions"><button className="btn primary" disabled={action.busy || response.trim().length < 2}><ClipboardCheck size={17}/>{action.busy ? 'Evaluating response…' : attempts.length ? 'Submit reassessment' : 'Submit assessment'}</button><Link className="btn secondary" to={base + '/handover?item=' + scenario.knowledge_id}>Review source handover</Link></div></form>}
    </>}
    {attempts.length > 1 && <details className="past-attempts"><summary>Earlier attempts ({attempts.length-1})</summary>{attempts.slice(1).map(item => <details key={item.id}><summary>{dateLabel(item.created_at)} · {item.result.score}% coverage</summary><Evaluation result={item.result}/></details>)}</details>}
  </section>
}

export function Assessments() {
  const {transfer,user,config,base,refresh} = useWorkspace()
  const [params,setParams] = useSearchParams()
  const [source,setSource] = useState('')
  const action = useAction()
  if (!transfer) return null
  const selected = transfer.scenarios.find(s => s.id === params.get('scenario')) || transfer.scenarios.at(-1)
  const approved = transfer.knowledge.filter(k => k.status === 'published')
  return <><PageTitle title="Assessments" description="Practice workplace decisions with scenarios based on verified handover material."/>
   <ModeNotice demo={config.mode === 'demo'} offline={config.ai === 'offline'}/><Feedback action={action}/>
   <div className="split-layout"><aside className="panel resource-list"><h2>Scenario library</h2>
   {user.role !== 'replacement' && <details className="quiet-disclosure"><summary>Generate a scenario</summary><form className="form-stack" onSubmit={e => {e.preventDefault();void action.run(async () => {
    const created = await api<{id:string}>(`/transfers/${transfer.id}/scenarios`,'POST',{knowledge_id:source})
    await refresh()
    setParams({scenario:created.id})
   })}}><label>Published handover<select required value={source} onChange={e => setSource(e.target.value)}><option value="">Select source material</option>{approved.map(k => <option key={k.id} value={k.id}>{k.title}</option>)}</select></label><button className="btn secondary" disabled={action.busy || !source}><Plus size={16}/> Generate scenario</button></form></details>}
    <div className="resource-items">{[...transfer.scenarios].reverse().map(s => <button className={s.id === selected?.id ? 'resource active' : 'resource'} key={s.id} onClick={() => setParams({scenario:s.id})}><ClipboardCheck size={17}/><span><b>{s.title}</b><small>{s.approved ? 'Approved' : 'Draft'}</small></span></button>)}</div>
   </aside>{selected ? <ScenarioEditor key={selected.id} scenario={selected}/> : <section className="panel"><Empty title="No available scenarios">{user.role === 'replacement' ? 'Expert-approved scenarios will appear here.' : <Link to={base + '/handover'}>Publish a handover to generate a scenario.</Link>}</Empty></section>}</div>
  </>
}
