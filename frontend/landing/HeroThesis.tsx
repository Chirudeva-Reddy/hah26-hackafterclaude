import { ArrowUpRight, CheckCircle2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Config } from '../api'
import { Avatar, Badge, Eyebrow } from '../components'
import { primaryDestination, type HeroPreviewKey, type HeroPreviewState } from './atlasData'

type HeroThesisProps = {
  config: Config | null
  previews: HeroPreviewState[]
  revealed: boolean
}

export function HeroThesis({ config, previews, revealed }: HeroThesisProps) {
  const [selectedKey, setSelectedKey] = useState<HeroPreviewKey>(previews[0].key)
  const active = previews.find(item => item.key === selectedKey) ?? previews[0]
  const cta = primaryDestination(config)

  return (
    <section
      id="thesis"
      className="landing-section hero-section"
      data-reveal={revealed ? 'true' : 'false'}
      aria-labelledby="hero-heading"
    >
      <div className="hero-grid">
        <div className="hero-copy">
          <Eyebrow dot>Future of work · Knowledge transfer</Eyebrow>
          <h1 id="hero-heading">
            Employees leave.<br />
            Their knowledge <em>shouldn't.</em>
          </h1>
          <p className="hero-lead">
            Capture the experience behind the work. Give the next person a verified handover, answers with sources, and a way to practice the decisions that matter.
          </p>
          <div className="actions hero-actions">
            <Link className="btn primary hero-cta" to={cta.to}>
              {cta.label} <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <a href="#workflow" className="btn secondary hero-cta">
              See the workflow
            </a>
          </div>
        </div>

        <aside className="panel atlas-preview" aria-label="Interactive Atlas API handover preview">
          <div className="atlas-preview-top">
            <div>
              <span className="atlas-kicker">Atlas API handover · Local preview</span>
              <strong>{active.stage}</strong>
            </div>
            <Badge tone={active.badgeTone}>{active.badge}</Badge>
          </div>

          <div className="atlas-tabs" role="tablist" aria-label="Atlas handover stages">
            {previews.map(item => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={item.key === active.key}
                className={`atlas-tab ${item.key === active.key ? 'active' : ''}`}
                onClick={() => setSelectedKey(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="atlas-stage-card" role="tabpanel" aria-label={active.title}>
            <div className="atlas-stage-head">
              <div>
                <h2>{active.title}</h2>
                <p className="muted">{active.subtitle}</p>
              </div>
              <ShieldCheck size={18} className="atlas-shield" aria-hidden="true" />
            </div>

            <p className="atlas-summary">{active.summary}</p>

            <ul className="atlas-bullets">
              {active.bullets.map(bullet => (
                <li key={bullet}>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="atlas-stage-foot">
              <div className="atlas-actor">
                <Avatar name={active.actor} />
                <div>
                  <b>{active.actor}</b>
                  <small>{active.role}</small>
                </div>
              </div>
              <span className="atlas-note">{active.footerNote}</span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
