import { AudioLines, BookOpen, Check, Network } from 'lucide-react'
import { useState } from 'react'
import { Badge, Eyebrow } from '../components'
import type { EngineMode, engineData } from './atlasData'

type ContinuityEngineProps = {
  data: typeof engineData
  revealed: boolean
}

export function ContinuityEngine({ data, revealed }: ContinuityEngineProps) {
  const [mode, setMode] = useState<EngineMode>('offline')
  const activeMode = data.featured.modes[mode]

  return (
    <section
      id="engine"
      className="landing-section engine-section"
      data-reveal={revealed ? 'true' : 'false'}
      aria-labelledby="engine-heading"
    >
      <div className="section-intro">
        <Eyebrow>{data.eyebrow}</Eyebrow>
        <h2 id="engine-heading" className="section-title">{data.heading}</h2>
      </div>

      <div className="engine-grid">
        <article className="panel engine-featured">
          <div className="engine-card-head">
            <span className="feature-icon" aria-hidden="true"><AudioLines size={20} /></span>
            <div>
              <h3>{data.featured.title}</h3>
              <p className="muted">{data.featured.description}</p>
            </div>
          </div>

          <div className="segmented" role="group" aria-label="Engine execution mode">
            <button
              type="button"
              aria-pressed={mode === 'offline'}
              className={mode === 'offline' ? 'active' : ''}
              onClick={() => setMode('offline')}
            >
              Offline rule engine
            </button>
            <button
              type="button"
              aria-pressed={mode === 'models'}
              className={mode === 'models' ? 'active' : ''}
              onClick={() => setMode('models')}
            >
              Optional model adapters
            </button>
          </div>

          <div className="engine-mode-box">
            <div className="engine-mode-head">
              <b>{activeMode.label}</b>
              <Badge tone="purple">{activeMode.badge}</Badge>
            </div>
            <ul className="engine-points">
              {activeMode.points.map(point => (
                <li key={point}>
                  <Check size={15} aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>

        <div className="engine-supporting">
          {data.supporting.map((item, idx) => {
            const Icon = idx === 0 ? Network : BookOpen
            return (
              <article key={item.title} className="panel engine-support-card">
                <div className="engine-support-head">
                  <span className="stat-icon" aria-hidden="true"><Icon size={18} /></span>
                  <Badge tone="neutral">{item.badge}</Badge>
                </div>
                <h3>{item.title}</h3>
                <p className="muted">{item.description}</p>
                <p className="engine-detail">{item.detail}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
