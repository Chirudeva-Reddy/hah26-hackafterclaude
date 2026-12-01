import { AudioLines, BookOpen, Check, Download, List, MessageSquareText, Plus, Send, ShieldCheck, MessagesSquare } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, download, type Interview, type Knowledge } from './api'
import { Avatar, Badge, DemoRoleLink, Empty, Feedback, Message, ModeNotice, PageTitle, pretty, SourceList, Status, useAction } from './components'
import { useWorkspace } from './store'

export function InterviewPage() {
  const {base, transfer, user, config, refresh} = useWorkspace()
  const [params, setParams] = useSearchParams()
  const [newGap, setNewGap] = useState('')
  const [text, setText] = useState('')
  const [correcting, setCorrecting] = useState(false)
  const chat = useRef<HTMLDivElement>(null)
  const action = useAction()
  const navigate = useNavigate()
  const open = params.get('session')
  const session = transfer?.interviews.find(s => s.id === open) || transfer?.interviews.at(-1)
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight
  }, [session?.turns])
  useEffect(() => {setText('');setCorrecting(false)}, [session?.id])
  if (!transfer) return null
  const path = '/transfers/' + transfer.id + '/interviews'
  const active = user.role === 'departing' && session?.status === 'active'
  const gapTitle = (id: string) => transfer.gaps.find(g => g.id === id)?.title || 'Knowledge capture'
  function send(kind: 'answer'|'skip'|'outside'|'correct') {
    if (!session) return
    void action.run(async () => {
      await api<Interview>(path + '/' + session.id + '/turns','POST',{action:kind,text:kind === 'skip' || kind === 'outside' ? '' : text.trim(),version:session.version})
      setText('')
      setCorrecting(false)
      await refresh()
    })
  }
  return <><PageTitle title="AI interviews" description="Capture the checks, exceptions, and decisions behind everyday work."/>
    <ModeNotice demo={config.mode === 'demo'} offline={config.ai === 'offline'}/>
    <Feedback action={action}/>
    <div className="split-layout interview-layout"><aside className="panel resource-list"><h2>Interview sessions</h2>
      <details className="quiet-disclosure"><summary>Start another interview</summary><form className="form-stack" onSubmit={(e:FormEvent) => {e.preventDefault();void action.run(async () => {
        const saved = await api<{id:string}>(path,'POST',{gap_id:newGap})
        await refresh()
        setParams({session:saved.id})
      })}}><label>Question topic<select required value={newGap} onChange={e => setNewGap(e.target.value)}><option value="">Select a knowledge gap</option>{transfer.gaps.filter(g => g.status !== 'dismissed').map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label><button className="btn secondary" disabled={!newGap || action.busy}><Plus size={16}/> New session</button></form></details>
      <div className="resource-items">{[...transfer.interviews].reverse().map(s => <button className={s.id === session?.id ? 'resource active' : 'resource'} onClick={() => setParams({session:s.id})} key={s.id}><AudioLines size={17}/><span><b>{gapTitle(s.gap_id)}</b><small>{pretty(s.status)} · {s.turns.filter(t => t.speaker === 'employee').length} responses</small></span></button>)}</div>
    </aside>
    <section className="panel chat-panel">{session ? <><div className="chat-head"><span className="feature-icon"><AudioLines size={21}/></span><div><h2>{gapTitle(session.gap_id)}</h2><p>Adaptive knowledge capture</p></div><Status value={session.status}/></div>
      <div ref={chat} className="chat-messages" role="log" aria-label="Interview transcript">{session.turns.map((turn, i) => <div className={`chat-turn turn-${turn.speaker}`} key={i}>{turn.speaker === 'assistant' ? <span className="chat-icon"><MessagesSquare size={16}/></span> : <Avatar name={transfer.employee}/>}<div><b>{turn.speaker === 'assistant' ? 'Continuity interviewer' : transfer.employee}</b><div className="chat-bubble">{turn.action === 'skip' ? 'Skipped this question.' : turn.action === 'outside' ? 'Marked outside my expertise.' : <>{turn.action === 'correct' && <Badge tone="blue">Correction</Badge>}{turn.text}</>}</div></div></div>)}</div>
      {active ? <form className="composer" onSubmit={e => {e.preventDefault();send(correcting ? 'correct' : 'answer')}}><label>{correcting ? 'Correct an earlier answer' : 'Your response'}<textarea value={text} onChange={e => setText(e.target.value)} placeholder={correcting ? 'Restate the accurate guidance. This supersedes your previous session answers.' : 'Describe what you do and why…'} rows={3} maxLength={4000}/></label><div className="composer-actions"><div className="actions"><button type="button" className="btn quiet small" disabled={action.busy} onClick={() => send('skip')}>Skip</button><button type="button" className="btn quiet small" disabled={action.busy} onClick={() => send('outside')}>Outside my expertise</button><button className="btn quiet small" type="button" aria-pressed={correcting} onClick={() => setCorrecting(!correcting)}>{correcting ? 'Cancel correction' : 'Correct information'}</button></div><button className="btn primary small" disabled={action.busy || text.trim().length < 2}><Send size={15}/>{action.busy ? 'Working…' : 'Send'}</button></div></form>
      : <div className="chat-note actions"><span>{session.status === 'completed' ? 'This interview was saved as a handover.' : `${transfer.employee} can answer these questions.`}</span>{config.mode === 'demo' && session.status === 'active' && user.role === 'manager' && <DemoRoleLink role="departing" to={base + '/interview?session=' + session.id}>Switch to {transfer.employee}</DemoRoleLink>}</div>}
      <div className="chat-footer">{active && <button className="btn secondary" disabled={action.busy || !session.turns.some(t => t.action === 'answer' || t.action === 'correct')} onClick={() => void action.run(async () => {
        const captured = await api<{id:string}>(path + '/' + session.id + '/capture','POST')
        await refresh()
        navigate(base + '/handover?item=' + captured.id)
      })}><BookOpen size={17}/> Capture handover draft</button>}{session.status === 'completed' && <Link className="btn secondary" to={base + '/handover'}>View handover library</Link>}</div>
    </> : <Empty title="Start with a knowledge gap"><Link className="btn primary" to={base + '/gaps'}>Review knowledge gaps</Link></Empty>}</section></div>
  </>
}

function Editor({item}: {item: Knowledge}) {
  const {transfer, user, config, base, refresh} = useWorkspace()
  const [title,setTitle] = useState(item.title)
  const [sections,setSections] = useState(item.sections)
  const [verified,setVerified] = useState(false)
  const [resolveGap,setResolveGap] = useState(false)
  const [showExtraSections, setShowExtraSections] = useState(false)
  const action = useAction()
  if (!transfer) return null
  const editable = user.role === 'departing' && item.status === 'draft'
  const reviewer = user.role === 'manager' && item.status === 'verified'
  const path = `/transfers/${transfer.id}/knowledge/${item.id}`
  const sectionEntries = Object.entries(transfer.section_labels)
  const visibleSections = sectionEntries.filter(([key]) => item.sections[key]?.trim() || (editable && sections[key]?.trim()))
  const editSections = showExtraSections ? sectionEntries : visibleSections
  function update(kind: 'save'|'verify'|'publish'|'return') {
    void action.run(async () => {
      await api(path,'PATCH', {action:kind,version:item.version,...(editable ? {title,sections} : {}),resolve_gap:kind === 'publish' && resolveGap})
      await refresh()
      action.setNotice({save:'Draft saved.',verify:'Employee verification recorded. The manager can publish it.',publish:'Handover published and now available to the successor.',return:'Handover returned to draft.'}[kind])
    })
  }
  return <section className="panel section-card handover-editor"><div className="panel-heading"><div><h2>{item.title}</h2><p>{item.status === 'draft' ? 'Draft · review against the source material' : item.status === 'verified' ? 'Employee verified · awaiting manager publication' : 'Published · available as approved knowledge'}</p></div><Status value={item.status}/></div>
    <Feedback action={action}/>
    {item.status === 'draft' && user.role === 'manager' && <Message><div className="actions"><span>Waiting for {transfer.employee} to verify this draft.</span>{config.mode === 'demo' && <DemoRoleLink role="departing" to={base + '/handover?item=' + item.id}>Switch to {transfer.employee}</DemoRoleLink>}</div></Message>}
    {item.status === 'verified' && user.role === 'departing' && <Message><div className="actions"><span>Your manager can now publish this handover.</span>{config.mode === 'demo' && <DemoRoleLink role="manager" to={base + '/handover?item=' + item.id}>Switch to manager</DemoRoleLink>}</div></Message>}
    <form className="form-stack" onSubmit={e => {e.preventDefault();update('save')}}>
      {editable && <label>Handover title<input value={title} maxLength={180} minLength={2} required onChange={e => setTitle(e.target.value)}/></label>}
      <div className="editor-sections">{(editable ? editSections : visibleSections).map(([key,label]) => editable ? <label key={key}>{label}<textarea value={sections[key] || ''} rows={['overview','responsibilities'].includes(key) ? 2 : 3} maxLength={8000} onChange={e => setSections({...sections,[key]:e.target.value})}/></label> : <div className="reading-section" key={key}><h3>{label}</h3><p>{item.sections[key]}</p></div>)}</div>
      {editable && visibleSections.length < sectionEntries.length && <button type="button" className="btn quiet small self-start" aria-expanded={showExtraSections} onClick={() => setShowExtraSections(!showExtraSections)}>{showExtraSections ? 'Hide blank sections' : 'Add another section'}</button>}
      {editable && <><label className="checkbox"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)}/> I’ve checked the content for accuracy and confirmed it can be shared with the assigned replacement employee.</label><div className="actions"><button className="btn secondary" disabled={action.busy}>Save draft</button><button className="btn primary" type="button" disabled={action.busy || !verified || title.trim().length < 2} onClick={() => update('verify')}><ShieldCheck size={17}/> Verify handover</button></div></>}
    </form>
    {reviewer && <div className="form-stack review-actions">{item.gap_id && <label className="checkbox"><input type="checkbox" checked={resolveGap} onChange={e => setResolveGap(e.target.checked)}/> This handover contains enough practical detail to resolve the linked gap.</label>}<div className="actions"><button className="btn primary" disabled={action.busy} onClick={() => update('publish')}><Check size={17}/> Approve and publish</button><button className="btn secondary" disabled={action.busy} onClick={() => update('return')}>Return for revision</button></div></div>}
    <details className="quiet-disclosure"><summary>Sources ({item.sources.length})</summary><SourceList sources={item.sources}/></details>
    <details className="quiet-disclosure"><summary>Remaining gaps ({transfer.metrics.gaps-transfer.metrics.resolved})</summary>
      <p className="muted">These hypotheses still need review.</p>
      {user.role !== 'replacement' && transfer.gaps.filter(g => ['open','captured'].includes(g.status)).map(g => <div className="line-row" key={g.id}><span>{g.title}</span><Status value={g.priority}/></div>)}
    </details>
    <div className="actions">
      {item.status === 'published' && (config.mode === 'demo' && user.role === 'manager'
        ? <DemoRoleLink role="replacement" to={base + '/assistant'}>Open as {transfer.replacement}</DemoRoleLink>
        : <Link className="btn primary" to={base + '/assistant'}>Ask the assistant</Link>)}
      <button className="btn secondary" disabled={action.busy} onClick={() => void action.run(() => download(path + '/download','continuity-handover.docx'))}><Download size={17}/> Download DOCX</button>
    </div>
  </section>
}

export function Handover() {
  const {base, transfer, user} = useWorkspace()
  const [params, setParams] = useSearchParams()
  if (!transfer) return null
  const selected = transfer.knowledge.find(item => item.id === params.get('item')) || transfer.knowledge.at(-1)
  return <><PageTitle title="Handover library" description="Review, verify, and publish source-backed handovers."/>
    <div className="split-layout"><aside className="panel resource-list"><h2><List size={19}/> Handovers</h2><div className="resource-items">{[...transfer.knowledge].reverse().map(item => <button className={item.id === selected?.id ? 'resource active' : 'resource'} key={item.id} onClick={() => setParams({item:item.id})}><BookOpen size={17}/><span><b>{item.title}</b><small>{pretty(item.status)}</small></span></button>)}</div></aside>
    {selected ? <Editor key={selected.id} item={selected}/> : <div className="panel"><Empty title="No handover documents">{user.role === 'departing' ? <Link className="btn secondary" to={base + '/interview'}><MessageSquareText size={17}/> Open interviews</Link> : 'Published handover material will appear here.'}</Empty></div>}</div>
  </>
}
