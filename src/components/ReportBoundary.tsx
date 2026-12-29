import { Component, type ReactNode } from 'react'

// A failed lazy import or renderer must not unmount the Workspace navigation.
export default class ReportBoundary extends Component<{
  children: ReactNode
  onHome: () => void
}, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return <div className="report-error" role="alert">
      <strong>Ez a riport nem nyitható meg.</strong>
      <p>Töltsd újra az oldalt, vagy térj vissza a Munkaterületedre. A projektfájljaid nem változtak.</p>
      <div className="report-error-actions">
        <button onClick={() => window.location.reload()}>Oldal újratöltése</button>
        <button onClick={this.props.onHome}>Vissza a Munkaterületre</button>
      </div>
      <details><summary>Hiba részletei</summary><pre>{this.state.error.message || String(this.state.error)}</pre></details>
    </div>
  }
}
