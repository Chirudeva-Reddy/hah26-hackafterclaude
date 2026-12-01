import { ArrowUpRight, AudioLines, BookOpen, CheckCircle2, TriangleAlert } from 'lucide-react'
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

        <div className="hero-stage">
          {/* Restored hero visual: orbit rings + handover card deck, now driven by the stage tabs */}
          <div className="hero-canvas" aria-label="Atlas API handover preview">
            <span className="hero-orbit hero-orbit-a" aria-hidden="true" />
            <span className="hero-orbit hero-orbit-b" aria-hidden="true" />
            <span className="hero-orbit hero-orbit-c" aria-hidden="true" />

            <div className="hero-deck" aria-hidden="true">
              <span className="hero-deck-sheet hero-deck-sheet-back" />
              <span className="hero-deck-sheet hero-deck-sheet-mid" />
            </div>

            <article
              key={active.key}
              className="hero-card"
              role="tabpanel"
              id={`hero-panel-${active.key}`}
              aria-labelledby={`hero-tab-${active.key}`}
            >
              <header className="hero-card-head">
                <span className="feature-icon" aria-hidden="true"><BookOpen size={18} /></span>
                <div>
                  <span className="atlas-kicker">{active.stage}</span>
                  <h2>{active.title}</h2>
                </div>
              </header>
              <ul className="hero-card-list">
                {active.bullets.map(bullet => (
                  <li key={bullet}>
                    <CheckCircle2 size={15} aria-hidden="true" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
              <footer className="hero-card-foot">
                <Avatar name={active.actor} />
                <div>
                  <b>{active.actor}</b>
                  <small>{active.role}</small>
                </div>
                <Badge tone={active.badgeTone}>{active.badge}</Badge>
              </footer>
            </article>

            <div className="hero-chip hero-chip-gap" data-active={active.key === 'gap'}>
              <TriangleAlert size={17} aria-hidden="true" />
              <div><b>Knowledge gap</b><small>Recovery decision criteria</small></div>
            </div>
            <div className="hero-chip hero-chip-interview" data-active={active.key === 'capture' || active.key === 'verified'}>
              <AudioLines size={17} aria-hidden="true" />
              <div><b>Interview captured</b><small>Recovery checks recorded</small></div>
            </div>
          </div>

          <div className="hero-stage-tabs" role="tablist" aria-label="Atlas API handover stages">
            {previews.map(item => (
              <button
                key={item.key}
                id={`hero-tab-${item.key}`}
                type="button"
                role="tab"
                aria-selected={item.key === active.key}
                aria-controls={`hero-panel-${item.key}`}
                className={`atlas-tab ${item.key === active.key ? 'active' : ''}`}
                onClick={() => setSelectedKey(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
