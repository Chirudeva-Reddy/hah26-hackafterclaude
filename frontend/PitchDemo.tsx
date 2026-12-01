import { ArrowRight, BookOpen, Check, ClipboardCheck, Clock3, MessageSquare, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, type Result } from './api'
import { Avatar, Badge, Brand, Eyebrow, Feedback, Loading, useAction } from './components'

type Run = {
  id: string
  version: number
  question: string
  question_provider: 'gemini' | 'offline'
  example_note: string
  note: string | null
  scenario: string
  example_response: string
  result: Result | null
}
const runKey = 'continuity-pitch-run'

export function PitchDemo() {
  const [run, setRun] = useState<Run | null>(null)
  const [loading, setLoading] = useState(() => Boolean(sessionStorage.getItem(runKey)))
  const [joiner, setJoiner] = useState(false)
  const [promptOpen, setPromptOpen] = useState(false)
  const [note, setNote] = useState('')
  const [response, setResponse] = useState('')
  const prompt = useRef<HTMLDialogElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const action = useAction()

  useEffect(() => {
    const saved = sessionStorage.getItem(runKey)
    if (!saved) return
    let active = true
    api<Run>('/pitch/' + saved).then(restored => {
      if (!active) return
      setRun(restored)
      setJoiner(Boolean(restored.note))
      setNote(restored.note || restored.example_note)
      setResponse(restored.example_response)
    }).catch(() => {
      if (active) sessionStorage.removeItem(runKey)
    }).finally(() => {if (active) setLoading(false)})
    return () => {active = false}
  }, [])

  useEffect(() => {
    const dialog = prompt.current
    if (!dialog) return
    if (promptOpen && !dialog.open) dialog.showModal()
    if (!promptOpen && dialog.open) dialog.close()
  }, [promptOpen, run?.id])

  useEffect(() => {
    if (joiner && run?.result) resultHeading.current?.focus()
  }, [joiner, run?.result])

  function start() {
    void action.run(async () => {
      const created = await api<Run>('/pitch', 'POST')
      sessionStorage.setItem(runKey, created.id)
      setRun(created)
      setNote(created.example_note)
      setResponse(created.example_response)
      setPromptOpen(true)
    })
  }

  function submit(event: FormEvent, kind: 'share' | 'assess') {
    event.preventDefault()
    if (!run) return
    void action.run(async () => {
      const text = kind === 'share' ? note : response
      const updated = await api<Run>('/pitch/' + run.id, 'PATCH', {action:kind, text, version:run.version})
      setRun(updated)
      if (kind === 'share') setPromptOpen(false)
    })
  }

  function restart() {
    sessionStorage.removeItem(runKey)
    setRun(null)
    setJoiner(false)
    setPromptOpen(false)
    setNote('')
    setResponse('')
  }

  return <div className="pitch">
    <header className="pitch-header">
      <Link to="/" aria-label="Continuity AI home"><Brand/></Link>
      <div className="actions">{run && <button className="btn quiet small" disabled={action.busy} onClick={restart}>Restart demo</button>}<Link className="btn quiet small" to="/demo/login">Guided demo</Link><Link className="btn secondary small" to="/login">Full workspace</Link></div>
    </header>
    <main className="pitch-main" id="main-content">
      <div className="pitch-intro"><Eyebrow><Clock3 size={13}/> 1-minute demo · Atlas API</Eyebrow><h1>From a work decision to a lesson</h1><p>See how an employee’s reasoning helps a new joiner handle the same situation.</p></div>
      {loading ? <Loading text="Opening your rehearsal…"/> : <>
        <nav className="pitch-roles" aria-label="Demo roles">
          <button className={!joiner ? 'selected' : ''} onClick={() => setJoiner(false)} aria-pressed={!joiner}><Avatar name="Maya Chen"/><span><b>Employee</b><small>Maya Chen</small></span>{run?.note && <Check size={17}/>}</button>
          <button className={joiner ? 'selected' : ''} onClick={() => setJoiner(true)} disabled={!run?.note} aria-pressed={joiner}><Avatar name="Leo Martins"/><span><b>New joiner</b><small>Leo Martins</small></span></button>
        </nav>
        {!promptOpen && <Feedback action={action}/>}
        {!joiner ? <section className="panel pitch-panel" aria-labelledby="work-heading">
          <div className="pitch-panel-heading"><span className="feature-icon"><UserRound size={22}/></span><div><h2 id="work-heading">Finish the on-call handoff</h2><p>Atlas API incident · Northstar Labs</p></div><Badge tone={run ? 'green' : 'neutral'}>{run ? 'Completed' : 'Simulated work'}</Badge></div>
          <ol className="work-checklist">
            <li><Check size={17}/> Add the affected service and incident link.</li>
            <li><Check size={17}/> Wait for the incoming engineer to acknowledge ownership.</li>
          </ol>
          {run?.note ? <div className="pitch-shared"><div><b><Check size={17}/> Explanation shared</b><p>{run.note}</p></div><button className="btn primary" onClick={() => setJoiner(true)}>Continue as new joiner <ArrowRight size={16}/></button></div>
            : <button className="btn primary" disabled={action.busy} onClick={run ? () => setPromptOpen(true) : start}>{action.busy ? 'Preparing follow-up…' : run ? 'Open follow-up prompt' : 'Complete handoff'}</button>}
        </section> : run?.note && <section className="panel pitch-panel" aria-labelledby="learn-heading">
          <div className="pitch-panel-heading"><span className="feature-icon"><BookOpen size={22}/></span><div><h2 id="learn-heading">Use Maya’s guidance</h2><p>On-call handoff · shared by Maya Chen</p></div><Badge tone="green">Employee verified</Badge></div>
          <blockquote className="pitch-note">{run.note}</blockquote>
          <div className="pitch-assessment">
            <h3><ClipboardCheck size={19}/> Try it yourself</h3>
            <p>{run.scenario}</p>
            {!run.result ? <form className="form-stack" onSubmit={event => submit(event, 'assess')}>
              <label>Sample response <textarea rows={3} value={response} onChange={event => setResponse(event.target.value)} required maxLength={1600}/></label>
              <button className="btn primary self-start" disabled={action.busy || response.trim().length < 3}>{action.busy ? 'Checking…' : 'Check understanding'}</button>
            </form> : <div className="pitch-result">
              <h3 ref={resultHeading} tabIndex={-1}>{run.result.earned} of {run.result.total} criteria demonstrated</h3>
              <ul>{run.result.criteria.map(criterion => <li key={criterion.label} className={criterion.demonstrated ? 'met' : 'missed'}>{criterion.demonstrated ? <Check size={16}/> : <MessageSquare size={16}/>}<span><b>{criterion.label}</b>{!criterion.demonstrated && <small>{criterion.guidance}</small>}</span></li>)}</ul>
              <details className="quiet-disclosure"><summary>Try another response</summary><form className="form-stack" onSubmit={event => submit(event, 'assess')}><label>Your response<textarea rows={3} value={response} onChange={event => setResponse(event.target.value)} maxLength={1600} required/></label><button className="btn secondary self-start" disabled={action.busy || response.trim().length < 3}>Check again</button></form></details>
            </div>}
          </div>
        </section>}
      </>}
    </main>
    {run && <dialog className="pitch-dialog" ref={prompt} onCancel={() => setPromptOpen(false)} aria-labelledby="pitch-question">
      <form className="form-stack" onSubmit={event => submit(event, 'share')}>
        <div className="pitch-panel-heading"><span className="feature-icon"><MessageSquare size={22}/></span><div><h2 id="pitch-question">Why did you do that?</h2><p>{run.question_provider === 'gemini' ? 'Gemini-generated follow-up' : 'Offline follow-up'}</p></div><button className="btn quiet small" type="button" aria-label="Close prompt" disabled={action.busy} onClick={() => setPromptOpen(false)}><X size={18}/></button></div>
        <p className="pitch-question">{run.question}</p>
        <label>Sample explanation <textarea rows={4} value={note} onChange={event => setNote(event.target.value)} required maxLength={1600}/></label>
        <Feedback action={action}/>
        <button className="btn primary self-start" disabled={action.busy || note.trim().length < 3}><Check size={17}/>{action.busy ? 'Sharing…' : 'Verify and share'}</button>
      </form>
    </dialog>}
  </div>
}
