export type Role = 'manager' | 'departing' | 'replacement'
export type Account = {id: string; name: string; role: Role; email: string}
export type Config = {mode: 'demo' | 'live'; ai: 'openai' | 'offline'; retrieval: 'faiss' | 'numpy'}
export type Responsibility = {name: string; project: string; system: string; impact: 'critical' | 'medium' | 'low'; terms: string[]}
export type Metrics = {documents: number; events: number; employee_updates: number; gaps: number; resolved: number; critical: number; in_review: number; interviews: number; interviews_completed: number; published: number; drafts: number; scenarios: number; attempts: number; score: number | null; coverage: number | null; progress: number}
export type Risk = {title: string; concentrated: boolean; reason: string; evidence: Source[]}
export type Transfer = {id: string; employee: string; replacement: string; title: string; team: string; due: string; overview: string; responsibilities: Responsibility[]; metrics: Metrics; stages: {name: string; done: boolean}[]; risks: Risk[]}
export type Source = {kind: string; id: string; title: string; location: string; excerpt?: string}
export type Gap = {id: string; title: string; category: string; priority: string; reason: string; action: string; evidence: Source[]; status: string}
export type Finding = {category: string; index: number; summary: string}
export type DocumentItem = {id: string; name: string; kind: string; findings: Finding[]; passage_count: number; created_at: string}
export type CaptureReceipt = {id: string; created: number; updated: number; gap_id: string | null; duplicate: boolean}
export type DemoCaptureEvent = {id: string; kind: 'event' | 'update'; title: string; received: boolean}
export type Passage = {index: number; location: string; text: string}
export type Turn = {speaker: 'assistant' | 'employee'; text: string; action: string}
export type Interview = {id: string; gap_id: string; turns: Turn[]; status: string; version: number; created_at: string}
export type Knowledge = {id: string; title: string; status: string; sections: Record<string, string>; sources: Source[]; gap_id: string | null; version: number}
export type Criterion = {label: string; guidance: string; signals: string[]}
export type Scenario = {id: string; title: string; prompt: string; approved: boolean; criteria?: Criterion[]; knowledge_id: string; version: number}
export type Result = {score: number; earned: number; total: number; method: string; criteria: {label: string; guidance: string; demonstrated: boolean; rationale: string; incorrect_assumption: string}[]; recommendations: string[]; training: string[]}
export type Attempt = {id: string; scenario_id: string; result: Result; created_at: string}
export type Activity = {id: string; actor: string; action: string; created_at: string}
export type GraphNode = {id: string; label: string; kind: string; detail: string; connections: number}
export type GraphData = {nodes: GraphNode[]; edges: {id: string; source: string; target: string; label: string}[]}
export type Detail = Transfer & {documents: DocumentItem[]; gaps: Gap[]; interviews: Interview[]; knowledge: Knowledge[]; scenarios: Scenario[]; attempts: Attempt[]; activity: Activity[]; graph: GraphData; section_labels: Record<string, string>}
export type Answer = {answer: string; sufficient: boolean; citations: {title: string; label: string; text: string; sources: Source[]}[]}

const tokenKey = 'continuity-session'
export const hasSession = () => Boolean(sessionStorage.getItem(tokenKey))
export function setSession(token?: string) {
  if (token) sessionStorage.setItem(tokenKey, token)
  else sessionStorage.removeItem(tokenKey)
}
async function request(path: string, method = 'GET', body?: unknown) {
  const session = sessionStorage.getItem(tokenKey)
  const headers = new Headers(session ? {Authorization: 'Bearer ' + session} : {})
  if (body !== undefined && !(body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const response = await fetch('/api' + path, {method, headers, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body)})
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    if (response.status === 401 && session && path !== '/login') {
      setSession()
      window.dispatchEvent(new Event('continuity-expired'))
    }
    const message = Array.isArray(data.detail) ? data.detail.map((d: {loc: string[]; msg: string}) => `${d.loc.at(-1)} — ${d.msg}`).join(' · ') : data.detail
    throw new Error(message || 'The request failed. Please try again.')
  }
  return response
}
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await request(path, method, body)
  return response.status === 204 ? undefined as T : response.json()
}
export async function download(path: string, filename: string) {
  const response = await request(path)
  const url = URL.createObjectURL(await response.blob())
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
