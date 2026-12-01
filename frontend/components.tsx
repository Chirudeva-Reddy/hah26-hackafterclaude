import { CircleAlert, CircleCheck, FileText, Layers3, LoaderCircle, Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { Risk, Role, Source } from './api'

export function Eyebrow({children, dot = false, className = ''}: {children: ReactNode; dot?: boolean; className?: string}) {
  return <span className={`eyebrow ${className}`.trim()}>{dot && <span className="eyebrow-dot" aria-hidden="true"/>}{children}</span>
}
export function Brand() {
  return <span className="brand"><span className="brand-mark"><Layers3 size={19}/></span><span>Continuity <b>AI</b></span></span>
}
export function Avatar({name, className = ''}: {name: string; className?: string}) {
  return <span className={`avatar ${className}`} aria-hidden="true">{name.split(' ').slice(0, 2).map(word => word[0]).join('')}</span>
}
export function Badge({children, tone = 'neutral'}: {children: ReactNode; tone?: string}) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}
export function Panel({children, className = '', as: Tag = 'section', ...rest}: {children: ReactNode; className?: string; as?: 'section' | 'div' | 'aside' | 'article'} & Record<string, unknown>) {
  return <Tag className={`panel ${className}`.trim()} {...rest}>{children}</Tag>
}
export function PageTitle({title, description, eyebrow, action}: {title: string; description?: string; eyebrow?: string; action?: ReactNode}) {
  return <header className="page-title"><div>{eyebrow && <Eyebrow className="page-eyebrow">{eyebrow}</Eyebrow>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="title-actions">{action}</div>}</header>
}
export function Empty({title, children}: {title: string; children?: ReactNode}) {
  return <div className="empty"><span className="feature-icon"><FileText size={21}/></span><h3>{title}</h3>{children && <div className="muted">{children}</div>}</div>
}
export function Loading({text = 'Loading workspace…'}: {text?: string}) {
  return <div className="loading" role="status"><LoaderCircle className="spin" size={21}/>{text}</div>
}
export function Message({error, children}: {error?: boolean; children: ReactNode}) {
  return <div className={`message ${error ? 'error' : ''}`} role={error ? 'alert' : 'status'}>{error ? <CircleAlert size={17}/> : <CircleCheck size={17}/>}<div>{children}</div></div>
}
export function SourceList({sources}: {sources: Source[]}) {
  return <div className="sources">{sources.map((source, index) => <div key={`${source.id}-${index}`} className="source"><FileText size={16}/><div><b>{source.title}</b><span>{source.location}</span>{source.excerpt && <p>{source.excerpt}</p>}</div></div>)}</div>
}
export function RiskList({risks}: {risks: Risk[]}) {
  return risks.length ? risks.map(risk => <details className="risk-row" key={risk.title}>
    <summary className="line-row"><CircleAlert size={18}/><b>{risk.title}</b><Badge tone="red">{risk.concentrated ? 'Concentrated activity' : 'Review coverage'}</Badge></summary>
    <p className="muted">{risk.reason}</p><SourceList sources={risk.evidence}/>
  </details>) : <Empty title="No critical gaps in the current analysis"/>
}
export function Progress({value}: {value: number}) {
  return <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{width: value + '%'}}/></div>
}
export const pretty = (text: string) => text.replaceAll('_', ' ').replace(/^\w/, c => c.toUpperCase())
export const dateLabel = (date: string) => new Intl.DateTimeFormat('en-GB', {month: 'short', day: 'numeric', timeZone: 'Asia/Dubai'}).format(new Date(date))
export const roleLabels = {manager: 'HR / Manager', departing: 'Departing employee', replacement: 'Replacement employee'}
export function DemoRoleLink({role, to, children}: {role: Role; to?: string; children: ReactNode}) {
  const location = useLocation()
  const params = new URLSearchParams({switch:'1', role, returnTo:to || location.pathname + location.search})
  return <Link to={'/login?' + params} className="btn secondary small">{children}</Link>
}
export const statusTones: Record<string, string> = {critical: 'red', medium: 'orange', low: 'blue', open: 'orange', captured: 'purple', resolved: 'green', published: 'green', verified: 'blue', draft: 'orange', active: 'purple', completed: 'green'}
export function Status({value}: {value: string}) { return <Badge tone={statusTones[value]}>{pretty(value)}</Badge> }
export function ModeNotice({demo, offline}: {demo: boolean; offline: boolean}) {
  return <div className="mode-note"><Sparkles size={15}/>{demo ? 'Demo mode · fictional data · ' + (offline ? 'offline AI' : 'OpenAI enabled') : offline ? 'Offline AI mode · rule-based responses' : 'OpenAI enabled'}</div>
}
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function run(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try { await fn() } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Something went wrong.')
    } finally { setBusy(false) }
  }
  return {busy, error, notice, run, setNotice}
}
export function Feedback({action}: {action: ReturnType<typeof useAction>}) {
  return <>{action.error && <Message error>{action.error}</Message>}{action.notice && <Message>{action.notice}</Message>}</>
}
