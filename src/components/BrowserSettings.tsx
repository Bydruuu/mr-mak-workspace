import ThemePicker from './ThemePicker'
import type { ThemeTarget } from '../lib/workspace-theme'

export default function BrowserSettings({ target = 'workspace' }: { target?: ThemeTarget }) {
  return <details className="browser-settings" onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }}>
    <summary role="button" aria-label={target === 'chat' ? 'Beszélgetés megjelenése' : 'Munkaterület beállításai'} title={target === 'chat' ? 'Megjelenés' : 'Beállítások'}>{target === 'chat' ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6" /></svg> : 'Beállítások'}</summary>
    <div className="browser-settings-panel"><h2>Megjelenés</h2><ThemePicker target={target} /></div>
  </details>
}
