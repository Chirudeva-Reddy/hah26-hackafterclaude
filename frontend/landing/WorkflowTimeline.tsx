import {
  AudioLines,
  BookOpen,
  ClipboardCheck,
  Database,
  FileStack,
  Network,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import { Badge, Eyebrow } from '../components'
import type { WorkflowStepData } from './atlasData'

const stepIcons = [
  FileStack,
  Network,
  TriangleAlert,
  AudioLines,
  ShieldCheck,
  Database,
  BookOpen,
  ClipboardCheck,
  RefreshCw,
] as const

type WorkflowTimelineProps = {
  steps: WorkflowStepData[]
  revealed: boolean
}

export function WorkflowTimeline({ steps, revealed }: WorkflowTimelineProps) {
  const [selectedIdx, setSelectedIdx] = useState(0)
  const activeStep = steps[selectedIdx] ?? steps[0]
  const ActiveIcon = stepIcons[selectedIdx] ?? FileStack

  return (
    <section
      id="workflow"
      className="landing-section workflow-section"
      data-reveal={revealed ? 'true' : 'false'}
      aria-labelledby="workflow-heading"
    >
      <div className="section-intro">
        <Eyebrow>System workflow · 9 stages</Eyebrow>
        <h2 id="workflow-heading" className="section-title">Complete system workflow</h2>
        <p className="section-lead">Capture starts during everyday work and continues as procedures change.</p>
      </div>

      <div className="workflow-split">
        <ol className="workflow-track">
          {steps.map((step, index) => {
            const Icon = stepIcons[index] ?? FileStack
            const isSelected = index === selectedIdx
            return (
              <li
                key={step.title}
                className={`panel workflow-step ${isSelected ? 'selected' : ''}`}
              >
                <button
                  type="button"
                  className="workflow-step-trigger"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedIdx(index)}
                >
                  <span className="workflow-step-num">{step.number}</span>
                  <span className="stat-icon" aria-hidden="true"><Icon size={18} /></span>
                  <div className="workflow-step-copy">
                    <div className="workflow-step-top">
                      <h3>{step.title}</h3>
                      <Badge tone={isSelected ? 'purple' : 'neutral'}>{step.phase}</Badge>
                    </div>
                    <p>{step.desc}</p>
                  </div>
                </button>

                {/* Inline sequence detail shown on tablet/mobile (hidden on desktop where sticky preview sits beside) */}
                <div className="workflow-inline-detail">
                  <div className="workflow-artifact-label">Atlas example · {step.actor}</div>
                  <code>{step.atlasArtifact}</code>
                </div>
              </li>
            )
          })}
        </ol>

        <aside className="panel workflow-preview" aria-label="Selected workflow stage preview">
          <div className="workflow-preview-head">
            <span className="feature-icon" aria-hidden="true"><ActiveIcon size={20} /></span>
            <div>
              <span className="atlas-kicker">Stage {activeStep.number} · {activeStep.phase}</span>
              <h3>{activeStep.title}</h3>
            </div>
          </div>

          <p className="workflow-preview-desc">{activeStep.detail}</p>

          <div className="workflow-preview-card">
            <div className="workflow-preview-row">
              <span>Role</span>
              <b>{activeStep.actor}</b>
            </div>
            <div className="workflow-preview-row">
              <span>Atlas artifact</span>
              <code>{activeStep.atlasArtifact}</code>
            </div>
          </div>

          <p className="muted caption">
            Select any of the nine stages to inspect its Atlas handover artifact.
          </p>
        </aside>
      </div>
    </section>
  )
}
