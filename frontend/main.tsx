import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import '@fontsource-variable/bricolage-grotesque/wght.css'
import '@fontsource-variable/newsreader/wght.css'
import '@fontsource-variable/newsreader/wght-italic.css'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './style.css'
import '@xyflow/react/dist/style.css'

class FrontendErrorBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false}

  static getDerivedStateFromError() {
    return {failed: true}
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <main className="boot-message" id="main-content">
      <h1>We couldn’t open Continuity AI</h1>
      <p>Reload to load the latest frontend files. Your saved demo stays in this tab.</p>
      <button className="btn primary" onClick={() => window.location.reload()}>Reload app</button>
    </main>
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><FrontendErrorBoundary><BrowserRouter><App/></BrowserRouter></FrontendErrorBoundary></StrictMode>,
)
