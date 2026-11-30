import { Background, Controls, MiniMap, ReactFlow, type Node } from '@xyflow/react'
import { Activity, AudioLines, Check, ChevronDown, FileSearch, FileText, MessageSquareText, Network, Play, Plus, RefreshCw, UploadCloud } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, type CaptureReceipt, type DemoCaptureEvent, type DocumentItem, type GraphNode, type Passage, type Source } from './api'
import { Badge, dateLabel, Empty, Feedback, Loading, PageTitle, pretty, RiskList, SourceList, Status, useAction } from './components'
import { useWorkspace } from './store'

const sourceNames: Record<string, string> = {sop: 'Runbook', ticket: 'Support ticket', project: 'Project record', other: 'Document', event: 'Work event', update: 'Employee update'}

function CaptureReplay({onReceive}: {onReceive: (receipt: CaptureReceipt) => void}) {
  const {transfer, refresh, base} = useWorkspace()
  const [events, setEvents] = useState<DemoCaptureEvent[]>([])
  const action = useAction()
  const id = transfer?.id
  const url = '/transfers/' + id + '/capture/demo'
  useEffect(() => {
    let active = true
    if (id) api<DemoCaptureEvent[]>(url).then(items => {if (active) setEvents(items)}).catch(() => undefined)
    return () => {active = false}
  }, [id, url])
  if (!events.length) return null
  const next = events.find(event => !event.received)
  return <section className="panel section-card replay-card">
    <div className="panel-heading"><div><h2>Replay incoming activity</h2><p>Deliver fictional work records one at a time to see how the workspace responds.</p></div><Badge tone="purple">Demo simulation</Badge></div>
    <div className="replay-list">{events.map(event => <div className="line-row" key={event.id}>
      <span className={`stat-icon ${event.received ? 'mint' : 'violet'}`}>{event.received ? <Check size={16}/> : event.kind === 'event' ? <Activity size={16}/> : <MessageSquareText size={16}/>}</span>
      <div><b>{event.title}</b><small>{sourceNames[event.kind]}</small></div>
      <Badge tone={event.received ? 'green' : 'neutral'}>{event.received ? 'Received' : 'Queued'}</Badge>
    </div>)}</div>
    <Feedback action={action}/>
    <div className="actions">{next ? <button className="btn primary" disabled={action.busy} onClick={() => void action.run(async () => {
      const receipt = await api<CaptureReceipt>(url + '/' + next.id, 'POST')
      setEvents(await api<DemoCaptureEvent[]>(url))
      onReceive(receipt)
      await refresh()
    })}><Play size={16}/>{action.busy ? 'Receiving activity…' : 'Play next event'}</button> : <Link className="btn secondary" to={base + '/gaps'}>Review gap analysis</Link>}</div>
  </section>
}

export function Documents() {
  const {transfer, base, refresh, config} = useWorkspace()
  const [selected, setSelected] = useState('')
  const [loaded, setLoaded] = useState<{id: string; passages: Passage[]} | null>(null)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<Source[] | null>(null)
  const [formType, setFormType] = useState<'upload' | 'capture' | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [receipt, setReceipt] = useState<CaptureReceipt | null>(null)
  const [sourceFilter, setSourceFilter] = useState('all')
  const action = useAction()
  const inspect = useAction()
  const search = useAction()
  const navigate = useNavigate()
  const details = useRef<HTMLElement>(null)
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh().catch(() => undefined)
    }, 15000)
    return () => window.clearInterval(timer)
  }, [refresh])
  useEffect(() => {
    if (selected && loaded?.id === selected) details.current?.scrollIntoView({block:'start'})
  }, [loaded, selected])
  if (!transfer) return null
  const item = transfer.documents.find(doc => doc.id === selected)
  function openDoc(doc: DocumentItem) {
    if (selected === doc.id) {setSelected(''); return}
    setSelected(doc.id)
    void inspect.run(async () => setLoaded(await api('/transfers/' + transfer!.id + '/documents/' + doc.id)))
  }
  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    data.set('authorized', data.has('authorized') ? 'true' : 'false')
    void action.run(async () => {
      setReceipt(await api<CaptureReceipt>('/transfers/' + transfer!.id + '/documents','POST',data))
      await refresh()
      form.reset()
      setFormType(null)
      setAddOpen(false)
    })
  }
  function capture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    void action.run(async () => {
      setReceipt(await api<CaptureReceipt>('/transfers/' + transfer!.id + '/capture', 'POST', {
        kind: values.get('kind'), title: values.get('title'), body: values.get('body'),
        authorized: values.has('authorized'), change_reported: values.has('change_reported'),
      }))
      await refresh()
      form.reset()
      setFormType(null)
      setAddOpen(false)
    })
  }
  const shown = [...transfer.documents].reverse().filter(doc => {
    const kind = doc.kind === 'event' || doc.kind === 'update' ? doc.kind : 'document'
    return (sourceFilter === 'all' || sourceFilter === kind) &&
      (doc.name + ' ' + doc.findings.map(f => f.summary).join(' ')).toLowerCase().includes(query.toLowerCase())
  })
  return <><PageTitle title="Continuous capture" description="Collect everyday work and spot what’s missing from the documentation." action={
    <button className={`btn ${config.mode === 'demo' ? 'secondary' : 'primary'}`} aria-expanded={addOpen} onClick={() => {
      setAddOpen(!addOpen)
      setFormType(null)
    }}><Plus size={17}/> Add source</button>
  }/>
    <Feedback action={action}/>
    {receipt && <div className="message capture-receipt" role="status"><Check size={17}/><div><b>{receipt.duplicate ? 'Already in the activity feed' : 'Source captured'}</b>{!receipt.duplicate && <p>{receipt.created} new {receipt.created === 1 ? 'gap to review' : 'gaps to review'} · {receipt.updated} existing {receipt.updated === 1 ? 'gap updated' : 'gaps updated'}</p>}</div>{receipt.gap_id && <Link className="btn secondary small" to={base + '/gaps?gap=' + receipt.gap_id}>Review linked gap</Link>}</div>}
    {addOpen && <div className="capture-options actions" aria-label="Choose a source type">
      <button className="btn secondary" aria-pressed={formType === 'upload'} onClick={() => setFormType('upload')}><UploadCloud size={17}/> Upload document</button>
      <button className="btn secondary" aria-pressed={formType === 'capture'} onClick={() => setFormType('capture')}><Activity size={17}/> Record activity</button>
    </div>}
    {formType === 'upload' && <section className="panel section-card"><div className="panel-heading"><div><h2>Add a source document</h2><p>PDF, TXT, DOCX, or CSV · up to 8 MB</p></div><UploadCloud size={22}/></div>
      <form className="form-stack" onSubmit={upload}><div className="form-grid"><label>File<input type="file" name="file" accept=".pdf,.txt,.docx,.csv" required/></label><label>Document type<select name="kind"><option value="sop">Procedure / runbook</option><option value="ticket">Support ticket / incident</option><option value="project">Project or ownership record</option><option value="other">Other authorized source</option></select></label></div><label className="checkbox"><input name="authorized" type="checkbox" required/> I’m authorized to upload this work document.</label><button className="btn primary self-start" disabled={action.busy}><UploadCloud size={17}/>{action.busy ? 'Extracting content…' : 'Upload and extract'}</button></form>
    </section>}
    {formType === 'capture' && <section className="panel section-card">
      <div className="panel-heading"><div><h2>Record incoming activity</h2><p>Capture a work event or an employee’s update while the context is fresh.</p></div></div>
      <form className="form-stack" onSubmit={capture}><div className="form-grid"><label>Activity type<select name="kind"><option value="event">Work event</option><option value="update">Employee update</option></select></label><label>Title<input name="title" minLength={2} maxLength={120} required/></label></div>
      <label>What happened or changed?<textarea name="body" rows={4} minLength={2} maxLength={8000} required placeholder="Include the affected responsibility, context, and any known source reference."/></label>
      <label className="checkbox"><input name="change_reported" type="checkbox"/> This activity reports a change to how the work is done.</label>
      <label className="checkbox"><input name="authorized" type="checkbox" required/> I’m authorized to share this information with the transfer team.</label>
      <button className="btn primary self-start" disabled={action.busy}>{action.busy ? 'Capturing…' : 'Capture activity'}</button></form>
    </section>}
    {config.mode === 'demo' && <CaptureReplay onReceive={setReceipt}/>}
    <section className="panel section-card"><div className="panel-heading"><div><h2>Activity feed</h2><p>{transfer.metrics.documents} documents · {transfer.metrics.events} work events · {transfer.metrics.employee_updates} employee updates</p></div><div className="capture-filters"><select aria-label="Source type" value={sourceFilter} onChange={e => setSourceFilter(e.target.value)}><option value="all">All sources</option><option value="document">Documents</option><option value="event">Work events</option><option value="update">Employee updates</option></select><input type="search" placeholder="Filter sources" aria-label="Filter sources" value={query} onChange={e => setQuery(e.target.value)}/></div></div>
      {shown.map(doc => {const Icon = doc.kind === 'event' ? Activity : doc.kind === 'update' ? MessageSquareText : FileText; return <button key={doc.id} className="line-row source-row" onClick={() => openDoc(doc)} disabled={inspect.busy} aria-expanded={selected === doc.id}><span className="stat-icon violet"><Icon size={17}/></span><span><b>{doc.name}</b><small>{doc.passage_count} {doc.passage_count === 1 ? 'passage' : 'passages'} · {dateLabel(doc.created_at)}</small></span><Badge>{sourceNames[doc.kind] || pretty(doc.kind)}</Badge><ChevronDown size={16} className={selected === doc.id ? 'rotated' : ''}/></button>})}
      {!shown.length && <Empty title={transfer.documents.length ? 'No matching sources' : 'No sources captured yet'}/>}
    </section>
    {item && <section className="panel section-card capture-details" ref={details}><div className="panel-heading"><div><h2>{item.name}</h2><p>Extracted findings and original passages</p></div><button className="btn secondary" disabled={action.busy} onClick={() => void action.run(async () => {
      const draft = await api<{id: string}>(`/transfers/${transfer.id}/documents/${item.id}/draft`,'POST')
      await refresh()
      navigate(base + '/handover?item=' + draft.id)
    })}>Draft handover</button></div><Feedback action={inspect}/>
      {inspect.busy ? <Loading text="Loading evidence…"/> : loaded?.id === item.id && <details open><summary>Extracted passages</summary><div className="sources">{loaded.passages.map(p => <div key={p.index} className="source"><FileSearch size={16}/><div><b>{p.location}</b><p>{p.text}</p><div className="actions">{item.findings.filter(f => f.index === p.index).map((f,i) => <Badge key={i} tone="purple" >{f.category}{f.summary !== p.text && <span title={f.summary}> · finding</span>}</Badge>)}</div></div></div>)}</div></details>}
    </section>}
    <details className="panel section-card quiet-disclosure"><summary>Search source passages</summary>
      <form className="evidence-search" onSubmit={event => {
        event.preventDefault()
        const input = new FormData(event.currentTarget).get('evidence')
        if (typeof input === 'string' && input.trim().length >= 2) void search.run(async () => {
          setMatches(await api<Source[]>(`/transfers/${transfer.id}/evidence?q=${encodeURIComponent(input.trim())}`))
        })
      }}><input type="search" name="evidence" aria-label="Search evidence passages" placeholder="Try connection pool" minLength={2} maxLength={150} required/><button className="btn secondary" disabled={search.busy}><FileSearch size={17}/>{search.busy ? 'Searching…' : 'Search passages'}</button></form>
      <Feedback action={search}/>{matches && (matches.length ? <SourceList sources={matches}/> : <Empty title="No matching passages"/>)}
    </details>
    <Link className="text-link" to={base + '/gaps'}>Review knowledge gaps</Link>
  </>
}

export function Gaps() {
  const {transfer, base, refresh, user} = useWorkspace()
  const [params, setParams] = useSearchParams()
  const [priority, setPriority] = useState('all')
  const [status, setStatus] = useState('unresolved')
  const action = useAction()
  const navigate = useNavigate()
  const openGap = useRef<HTMLDetailsElement>(null)
  const selected = params.get('gap')
  useEffect(() => {
    if (selected) openGap.current?.scrollIntoView({block:'nearest'})
  }, [selected])
  if (!transfer) return null
  const publishedFor = (id: string) => transfer.knowledge.find(item => item.gap_id === id && item.status === 'published')
  const activeSessions = new Map(transfer.interviews.filter(item => item.status === 'active').map(item => [item.gap_id, item.id]))
  const gaps = transfer.gaps.filter(g => g.id === selected || ((priority === 'all' || priority === g.priority) && (status === 'all' || status === g.status || status === 'unresolved' && ['open','captured'].includes(g.status))))
  return <>
    <PageTitle title="Knowledge gaps" description="Review evidence, prioritize follow-up, and verify each hypothesis with the employee." action={<button className="btn primary" disabled={action.busy} onClick={() => void action.run(async () => {
      const result = await api<{created:number}>(`/transfers/${transfer.id}/analyze`,'POST')
      await refresh()
      action.setNotice(result.created ? `${result.created} new gap hypotheses added.` : 'Analysis complete. Existing open hypotheses were checked for new evidence.')
    })}><RefreshCw size={16} className={action.busy ? 'spin' : ''}/>{action.busy ? 'Working…' : 'Run analysis'}</button>}/>
    <Feedback action={action}/>
    <div className="panel filter-bar"><label>Priority<select value={priority} onChange={e => {setPriority(e.target.value); setParams({})}}><option value="all">All priorities</option>{['critical','medium','low'].map(p => <option value={p} key={p}>{pretty(p)}</option>)}</select></label><label>Status<select value={status} onChange={e => {setStatus(e.target.value); setParams({})}}><option value="unresolved">Unresolved</option><option value="all">All statuses</option>{['open','captured','resolved','dismissed'].map(s => <option value={s} key={s}>{pretty(s)}</option>)}</select></label><span className="muted">{gaps.length} shown</span></div>
    {!gaps.length && <div className="panel"><Empty title="No matching gap hypotheses">Run analysis after uploading sources or change the filters.</Empty></div>}
    {gaps.map(g => <details className="panel gap-card" open={selected === g.id} key={g.id} ref={selected === g.id ? openGap : undefined}>
      <summary onClick={e => {e.preventDefault(); setParams(selected === g.id ? {} : {gap:g.id})}}><span className="stat-icon violet"><FileSearch size={19}/></span><span><b>{g.title}</b><small>{g.category} hypothesis</small></span><Status value={g.priority}/><Status value={g.status}/><ChevronDown size={17}/></summary>
      <div className="gap-body"><h3>Why it was flagged</h3><p>{g.reason}</p><h3>Recommended action</h3><p>{g.action}</p><h3>Supporting evidence</h3><SourceList sources={g.evidence}/>
      <div className="actions">{g.status !== 'dismissed' && (activeSessions.has(g.id)
        ? <Link className="btn primary" to={base + '/interview?session=' + activeSessions.get(g.id)}><AudioLines size={17}/> Open interview</Link>
        : <button className="btn primary" disabled={action.busy} onClick={() => void action.run(async () => {
        const result = await api<{id:string}>(`/transfers/${transfer.id}/interviews`,'POST',{gap_id:g.id})
        await refresh()
        navigate(base + '/interview?session=' + result.id)
      })}><AudioLines size={17}/> Start interview</button>)}
      {user.role === 'manager' && ['open','dismissed'].includes(g.status) && <button className="btn secondary" disabled={action.busy} onClick={() => void action.run(async () => {
        await api(`/transfers/${transfer.id}/gaps/${g.id}`,'PATCH',{dismiss:g.status !== 'dismissed'})
        await refresh()
        action.setNotice(g.status === 'dismissed' ? 'Hypothesis reopened.' : 'Hypothesis dismissed.')
      })}>{g.status === 'dismissed' ? 'Reopen hypothesis' : 'Dismiss hypothesis'}</button>}
      {user.role === 'manager' && g.status === 'captured' && publishedFor(g.id) && <button className="btn secondary" disabled={action.busy} onClick={() => void action.run(async () => {
        await api(`/transfers/${transfer.id}/gaps/${g.id}`,'PATCH',{resolution_id:publishedFor(g.id)?.id})
        await refresh()
        action.setNotice('Gap resolution recorded against the published handover.')
      })}>Confirm resolution</button>}</div></div>
    </details>)}
  </>
}

const levels: Record<string, number> = {Employee:0, Responsibility:1, Process:2, Project:3, System:3, Knowledge:4, Source:4, Verified:5}
const nodeColors: Record<string,string> = {Employee:'#e8deff', Responsibility:'#e7edff', Process:'#eae5fe', Project:'#e1f4ee', System:'#e0f0ff', Knowledge:'#ffe9dd', Source:'#f0eff4', Verified:'#dff6e9'}

export function Graph() {
  const {transfer} = useWorkspace()
  const [selected, setSelected] = useState<GraphNode | null>(null)
  const [kind, setKind] = useState('all')
  const [nodes, setNodes] = useState<Node[]>([])
  const graph = transfer?.graph
  const graphNodes = useMemo(() => {
    const offsets = new Map<number, number>()
    return (graph?.nodes || []).filter(n => kind === 'all' || n.kind === kind || ['Employee','Responsibility','Process'].includes(n.kind)).map(n => {
      const column = n.id === 'successor' ? 5 : levels[n.kind] ?? 0
      const offset = offsets.get(column) || 0
      offsets.set(column, offset + 1)
      return {id:n.id, data:{label:n.label}, position:{x:column*228,y:offset*87}, style:{width:184,background:nodeColors[n.kind],border:'1px solid #c9c3dc',borderRadius:12,padding:10,fontWeight:650,fontSize:13,color:'#242238'}}
    })
  }, [graph, kind])
  useEffect(() => {setNodes(graphNodes)}, [graphNodes])
  if (!transfer) return null
  const visible = new Set(nodes.map(n => n.id))
  const edges = transfer.graph.edges.filter(e => visible.has(e.source) && visible.has(e.target)).map(e => ({...e, animated:false, style:{stroke:'#9184ba',strokeWidth:1.8}, labelBgStyle:{fill:'#ffffff',fillOpacity:.9}, labelStyle:{fill:'#61588b',fontSize:10}}))
  return <><PageTitle title="Knowledge graph" description="Explore documented links between people, work, systems, and supporting evidence."/>
    <div className="panel filter-bar"><label>Node type<select value={kind} onChange={e => {setKind(e.target.value);setSelected(null)}}><option value="all">All nodes</option>{Object.keys(levels).map(label => <option key={label}>{label}</option>)}</select></label><span className="muted">Select a node to inspect its connections.</span></div>
    <section className="panel graph-panel" aria-label="Interactive dependency graph">
      {nodes.length ? <ReactFlow key={kind} nodes={nodes} edges={edges} fitView fitViewOptions={{padding:.2}} minZoom={.22} onNodeClick={(_, n) => setSelected(transfer.graph.nodes.find(g => g.id === n.id) ?? null)} nodesDraggable={false} nodesConnectable={false}><Background gap={18} color="#dcd7ea"/><Controls showInteractive={false}/><MiniMap nodeColor={node => String(node.style?.background || '#7756ec')} pannable zoomable/></ReactFlow> : <Loading text="Loading dependency map…"/>}
    </section>
    {selected && <section className="panel section-card"><div className="panel-heading"><div><h2>{selected.label}</h2><p>{selected.detail || selected.kind}</p></div><Badge tone="purple">{selected.connections} connections</Badge></div>{transfer.graph.edges.filter(e => e.source === selected.id || e.target === selected.id).map(e => <div className="line-row" key={e.id}><Network size={16}/><span>{transfer.graph.nodes.find(n => n.id === (e.source === selected.id ? e.target : e.source))?.label}</span><Badge>{e.label}</Badge></div>)}</section>}
    <section className="panel section-card"><div className="panel-heading"><div><h2>Critical coverage risks</h2><p>Assignment and source records show current involvement. Confirm backup coverage with the team.</p></div></div><RiskList risks={transfer.risks}/></section>
  </>
}
