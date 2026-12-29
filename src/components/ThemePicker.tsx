import { useState } from 'react'
import { setWorkspaceTheme, useWorkspaceTheme, type WorkspaceTheme, type ThemeTarget } from '../lib/workspace-theme'
import { themes, themePalette } from '../../desktop/service/appearance.mjs'

export default function ThemePicker({ target = 'workspace' }: { target?: ThemeTarget }) {
  const { preference, resolved } = useWorkspaceTheme(target)
  const palette = themePalette(resolved)
  const label = target === 'chat' ? 'Beszélgetés témája' : 'Munkaterület témája'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = async (value: WorkspaceTheme) => {
    setBusy(true); setError('')
    try { await setWorkspaceTheme(value, target) }
    catch (error) { setError(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }
  return <div className="workspace-theme-picker">
    <label>{label}<select aria-label={label} value={preference} disabled={busy} onChange={event => void change(event.target.value as WorkspaceTheme)}>
      <optgroup label="Eszközeid ihlették">{themes.slice(0, 3).map(theme => <option key={theme.id} value={theme.id}>{theme.name}</option>)}</optgroup>
      <optgroup label="További paletták">{themes.slice(3).map(theme => <option key={theme.id} value={theme.id}>{theme.name}</option>)}</optgroup>
      <optgroup label="Klasszikus"><option value="dark">Sötét</option><option value="light">Világos</option><option value="system">Rendszer</option></optgroup>
    </select></label>
    <div className="theme-preview" aria-hidden="true" style={{ background: palette.bg, color: palette.text, borderColor: palette.muted + '55' }}>
      <div className="theme-preview-bar" style={{ background: palette.panel }}><i style={{ background: palette.accent }} /><span>{palette.name}</span><i style={{ background: palette.secondary }} /></div>
      <div className="theme-preview-copy"><span style={{ color: palette.muted }}>Átlátható tér a munkádnak</span><strong>Ötletek, amelyeknek van hová nőniük.</strong><span style={{ color: palette.accent }}>Aa <span style={{ color: palette.secondary }}>Aa</span></span></div>
    </div>
    <p>{palette.description} {target === 'chat' ? 'Minden beszélgetésre érvényes, a Beszélgetést és a Terminált is beleértve.' : 'A Munkaterületre és a szokásos riportokra érvényes.'} A Rendszer a készüléked beállítását követi.</p>
    {error && <p role="alert">{error}</p>}
  </div>
}
