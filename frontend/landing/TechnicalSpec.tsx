import { ArrowDown, ArrowRight, Database, Globe, Server, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Badge, Eyebrow } from '../components'
import type { SpecTabKey, technicalSpecData } from './atlasData'

type TechnicalSpecProps = {
  data: typeof technicalSpecData
  revealed: boolean
}

export function TechnicalSpec({ data, revealed }: TechnicalSpecProps) {
  const [activeTab, setActiveTab] = useState<SpecTabKey>(data.dataTabs[0].key)
  const currentTab = data.dataTabs.find(tab => tab.key === activeTab) ?? data.dataTabs[0]

  return (
    <section
      id="spec"
      className="landing-section spec-section"
      data-reveal={revealed ? 'true' : 'false'}
      aria-labelledby="spec-heading"
    >
      <div className="section-intro">
        <Eyebrow>{data.eyebrow}</Eyebrow>
        <h2 id="spec-heading" className="section-title">{data.heading}</h2>
        <p className="section-lead">{data.summary}</p>
      </div>

      <div className="spec-grid">
        <div className="panel spec-explorer">
          <div className="spec-block-head">
            <div>
              <h3>Atlas data model</h3>
              <p className="muted">Fictional Northstar Labs handover fields</p>
            </div>
            <Badge tone="purple">Schema explorer</Badge>
          </div>

          <div className="atlas-tabs" role="tablist" aria-label="Atlas data entities">
            {data.dataTabs.map(tab => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={tab.key === currentTab.key}
                className={`atlas-tab ${tab.key === currentTab.key ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="spec-fields" role="tabpanel" aria-label={currentTab.label}>
            <div className="spec-endpoint">{currentTab.endpoint}</div>
            <dl className="spec-dl">
              {currentTab.fields.map(field => (
                <div key={field.key} className="spec-dl-row">
                  <dt>{field.key}</dt>
                  <dd><code>{field.value}</code></dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="spec-exchange">
            <div className="spec-block-head">
              <div>
                <h3>Documented API exchange</h3>
                <p className="muted">{data.apiExchange.contractNote}</p>
              </div>
              <Badge tone="blue">{data.apiExchange.method} {data.apiExchange.path}</Badge>
            </div>

            <div className="code-pair">
              <div className="code-block">
                <span>Request body</span>
                <pre><code>{data.apiExchange.request}</code></pre>
              </div>
              <div className="code-block">
                <span>Response · 200 OK</span>
                <pre><code>{data.apiExchange.response}</code></pre>
              </div>
            </div>
          </div>
        </div>

        <aside className="panel spec-diagram" aria-label="Deployment architecture diagram">
          <div className="spec-block-head">
            <div>
              <h3>{data.deployment.title}</h3>
              <p className="muted">{data.deployment.subtitle}</p>
            </div>
            <Badge tone="neutral">README.md</Badge>
          </div>

          <div className="deploy-stack">
            {data.deployment.nodes.map((node, index) => {
              const Icon = index === 0 ? Globe : index === 1 ? Server : index === 2 ? Database : Sparkles
              return (
                <div key={node.layer} className="deploy-step">
                  <article className="deploy-node">
                    <div className="deploy-node-head">
                      <span className="stat-icon" aria-hidden="true"><Icon size={17} /></span>
                      <div>
                        <span className="deploy-layer">{node.layer}</span>
                        <h4>{node.title}</h4>
                      </div>
                      <span className="deploy-meta">{node.meta}</span>
                    </div>
                    <ul>
                      {node.items.map(item => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </article>
                  {index < data.deployment.nodes.length - 1 && (
                    <div className="deploy-connector" aria-hidden="true">
                      <ArrowDown size={14} className="deploy-arrow-down" />
                      <ArrowRight size={14} className="deploy-arrow-right" />
                      <span>
                        {index === 0 ? 'HTTPS / REST (/api/*)' : index === 1 ? 'SQLAlchemy ORM' : 'Optional HTTPS (keys optional)'}
                      </span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </aside>
      </div>
    </section>
  )
}
