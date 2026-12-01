import { BookOpen, CheckCircle2, FileText, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Badge, Eyebrow } from '../components'
import type { atlasComparison } from './atlasData'

type ContextProblemProps = {
  data: typeof atlasComparison
  revealed: boolean
}

type FocusView = 'both' | 'gap' | 'outcome'

export function ContextProblem({ data, revealed }: ContextProblemProps) {
  const [focus, setFocus] = useState<FocusView>('both')

  return (
    <section
      id="problem"
      className="landing-section problem-section"
      data-reveal={revealed ? 'true' : 'false'}
      aria-labelledby="problem-heading"
    >
      <div className="problem-grid">
        <div className="problem-sticky">
          <Eyebrow>{data.eyebrow}</Eyebrow>
          <h2 id="problem-heading" className="section-title">{data.heading}</h2>
          <p className="section-lead">{data.summary}</p>

          <div className="segmented" role="group" aria-label="Comparison view filter">
            {([
              ['both', 'Compare both'],
              ['gap', 'Atlas gap'],
              ['outcome', 'Verified outcome'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={focus === value}
                className={focus === value ? 'active' : ''}
                onClick={() => setFocus(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="problem-cards">
          {focus !== 'outcome' && (
            <div className="panel comparison-panel gap-panel">
              <div className="comparison-head">
                <div className="comparison-title">
                  <span className="stat-icon rose" aria-hidden="true"><TriangleAlert size={18} /></span>
                  <div>
                    <h3>What existing Atlas records leave out</h3>
                    <p className="muted">Static runbooks and closed tickets before interview</p>
                  </div>
                </div>
                <Badge tone="red">Critical gap</Badge>
              </div>

              <div className="gap-evidence-list">
                {data.gapItems.map(item => (
                  <article key={item.source} className="gap-evidence-item">
                    <div className="gap-evidence-meta">
                      <FileText size={15} aria-hidden="true" />
                      <b>{item.source}</b>
                      <Badge>{item.kind}</Badge>
                    </div>
                    <p className="gap-excerpt">{item.excerpt}</p>
                    <p className="gap-callout">{item.gapNote}</p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {focus !== 'gap' && (
            <div className="panel comparison-panel outcome-panel">
              <div className="comparison-head">
                <div className="comparison-title">
                  <span className="stat-icon mint" aria-hidden="true"><CheckCircle2 size={18} /></span>
                  <div>
                    <h3>{data.verifiedOutcome.title}</h3>
                    <p className="muted">{data.verifiedOutcome.status}</p>
                  </div>
                </div>
                <Badge tone="green">Verified</Badge>
              </div>

              <blockquote className="verified-quote">
                {data.verifiedOutcome.rule}
              </blockquote>

              <div className="outcome-meta-grid">
                <div className="outcome-note">
                  <b>Mistake to avoid</b>
                  <p>{data.verifiedOutcome.avoid}</p>
                </div>
                <div className="outcome-note">
                  <b>Source citation</b>
                  <p className="citation-inline">
                    <BookOpen size={14} aria-hidden="true" />
                    <span>{data.verifiedOutcome.citation}</span>
                  </p>
                </div>
              </div>

              <div className="progression-row">
                {data.verifiedOutcome.progression.map(step => (
                  <div key={step.label} className="progression-card">
                    <div>
                      <span>{step.label}</span>
                      <strong>{step.score}</strong>
                    </div>
                    <p>{step.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
