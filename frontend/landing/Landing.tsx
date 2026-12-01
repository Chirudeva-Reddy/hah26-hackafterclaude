import { useRef } from 'react'
import { Link } from 'react-router-dom'
import type { Config } from '../api'
import { Brand } from '../components'
import {
  atlasComparison,
  engineData,
  heroPreviewStates,
  technicalSpecData,
  workflowSteps,
} from './atlasData'
import { ContinuityEngine } from './ContinuityEngine'
import { ContextProblem } from './ContextProblem'
import { HeroThesis } from './HeroThesis'
import { TechnicalSpec } from './TechnicalSpec'
import { WorkflowTimeline } from './WorkflowTimeline'
import { useContinuityProgress } from './useContinuityProgress'
import { useSmoothScroll } from './useSmoothScroll'
import './landing.css'

const sectionIds = ['thesis', 'problem', 'engine', 'workflow', 'spec'] as const
const sectionLabels = ['Thesis', 'Gap', 'Engine', 'Workflow', 'Spec'] as const

export function Landing({ config }: { config: Config | null }) {
  const shellRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const { activeIndex, reducedMotion, revealedIds } = useContinuityProgress(
    shellRef,
    pathRef,
    sectionIds,
  )
  useSmoothScroll(!reducedMotion)

  return (
    <div
      className="landing"
      ref={shellRef}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      <header className="landing-nav-wrap">
        <div className="landing-nav">
          <Link to="/" aria-label="Continuity AI home">
            <Brand />
          </Link>
          <div className="landing-nav-links">
            <a className="landing-workflow" href="#workflow">
              How it works
            </a>
            <Link to="/login" className="btn secondary small">
              Sign in
            </Link>
          </div>
        </div>
        <div className="landing-progress-bar" aria-hidden="true">
          <span />
        </div>
      </header>

      <main id="main-content" className="landing-main">
        <div className="landing-thread-shell">
          <aside className="continuity-rail" aria-hidden="true">
            <div className="continuity-rail-sticky">
              <svg
                className="continuity-svg"
                viewBox="0 0 36 320"
                preserveAspectRatio="none"
              >
                <path
                  className="continuity-path-track"
                  d="M18 14 L18 306"
                  fill="none"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  ref={pathRef}
                  className="continuity-path-live"
                  d="M18 14 L18 306"
                  fill="none"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset={reducedMotion ? 0 : 0.96}
                />
              </svg>

              <ol className="continuity-nodes">
                {sectionLabels.map((label, index) => {
                  const state =
                    index === activeIndex
                      ? 'active'
                      : index < activeIndex
                        ? 'visited'
                        : 'upcoming'
                  return (
                    <li key={label} data-state={state} title={label}>
                      <span className="continuity-dot" />
                      <span className="continuity-node-label">{`0${index + 1}`}</span>
                    </li>
                  )
                })}
              </ol>
            </div>
          </aside>

          <div className="landing-sections">
            <HeroThesis
              config={config}
              previews={heroPreviewStates}
              revealed={revealedIds.has('thesis')}
            />
            <ContextProblem
              data={atlasComparison}
              revealed={revealedIds.has('problem')}
            />
            <ContinuityEngine
              data={engineData}
              revealed={revealedIds.has('engine')}
            />
            <WorkflowTimeline
              steps={workflowSteps}
              revealed={revealedIds.has('workflow')}
            />
            <TechnicalSpec
              data={technicalSpecData}
              revealed={revealedIds.has('spec')}
            />
          </div>
        </div>
      </main>

      <footer className="landing-footer">
        <Brand />
        <span>Built for knowledge transfer across teams.</span>
        <Link to="/login">Open workspace</Link>
      </footer>
    </div>
  )
}
