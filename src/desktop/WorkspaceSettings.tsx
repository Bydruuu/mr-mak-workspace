import { useEffect, useState } from 'react'
import { api, onServiceEvent, useDesktop } from './client'
import type { Effort, Settings } from './types'
import { defaultEffort, efforts } from './effort'
import { Icon } from './Icons'
import DictationSettings from '../components/DictationSettings'
import { useDictation } from './useDictation'
import ThemePicker from '../components/ThemePicker'
import { isMac, shellName } from './platform'

type NativeSettings = { available: boolean; winKey: boolean; label?: string; error?: string }
export default function WorkspaceSettings({ onClose }: { onClose: () => void }) {
  const dictation = useDictation()
  const { settings, repo } = useDesktop()
  const [native, setNative] = useState<NativeSettings>({ available: false, winKey: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const refresh = () => api<NativeSettings>('/native/settings').then(setNative).catch(error => setError(String(error.message || error)))
    void refresh()
    return onServiceEvent(event => { if (event.type === 'native-settings') void refresh() })
  }, [])
  const change = async (patch: Partial<Settings>) => {
    setBusy(true); setError('')
    try { await api('/settings', patch) } catch (error) { setError(String(error instanceof Error ? error.message : error)) }
    finally { setBusy(false) }
  }
  const winKey = async (enabled: boolean) => {
    setBusy(true); setError('')
    try { setNative(await api<NativeSettings>('/native/settings', { winKey: enabled })) }
    catch (error) { setError(String(error instanceof Error ? error.message : error)) }
    finally { setBusy(false) }
  }
  return <div className="files-panel workspace-settings"><header><h2>Beállítások</h2><button className="desk-icon" onClick={onClose} aria-label="Beállítások bezárása"><Icon name="close" size={17} /></button></header>
    <div className="settings-scroll"><section><h3>Megjelenés</h3><ThemePicker /><ThemePicker target="chat" /></section><section><h3>{isMac ? 'Gyorsbillentyű' : 'Windows'}</h3><label className="setting-toggle"><span>{native.label || (isMac ? '⌃⌥⌘Space' : 'Win billentyű')} megmutatja Mr. Makot<small>{isMac ? 'Visszahozza a nyitott ablakokat bármely appból.' : 'Visszahozza a nyitott ablakokat. A Win-gyorsbillentyűk továbbra is működnek; a Ctrl+Esc a Startot nyitja.'}</small></span><input type="checkbox" checked={native.winKey} disabled={busy || !native.available} onChange={event => void winKey(event.target.checked)} /></label>{!native.available && <p>{native.error || 'A Windows- és macOS-asztali appban elérhető.'}</p>}</section>
    <section><h3>Beszélgetések</h3><label>Alapértelmezett ágens<select disabled={busy} value={settings.defaultAgent} onChange={event => void change({ defaultAgent: event.target.value as Settings['defaultAgent'] })}><option value="codex">Codex</option><option value="claude">Claude</option><option value="antigravity">Antigravity</option><option value="opencode">OpenCode</option><option value="kimi">Kimi</option><option value="shell">{shellName}</option></select></label>
      <label>Alapértelmezett gondolkodási erősség<select disabled={busy} value={settings.defaultEffort || defaultEffort} onChange={event => void change({ defaultEffort: event.target.value as Effort })}>{efforts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><p>Új Codex-, Claude- és Antigravity-beszélgetésekre vonatkozik. Az általa nyitott beszélgetések erősségét továbbra is Mr. Mak választja.</p>
      <label>Terminál betűmérete<select disabled={busy} value={settings.terminalFontSize || 13} onChange={event => void change({ terminalFontSize: Number(event.target.value) })}>{Array.from({ length: 15 }, (_, i) => i + 10).map(size => <option key={size} value={size}>{size} px</option>)}</select></label>
      <label>Terminál megjelenése<select disabled={busy} value={settings.terminalAppearance || 'original'} onChange={event => void change({ terminalAppearance: event.target.value as Settings['terminalAppearance'] })}><option value="original">Eredeti CLI-színek</option><option value="focus">Mr. Mak Fókusz · tompított színek</option></select></label><p>Az eredeti megőrzi a CLI színeit, a hozzáadott és törölt sorokkal együtt. A Fókusz tompított színeket használ. A választás minden beszélgetésre mentve van, és újraindítás nélkül azonnal érvényes.</p>
      {isMac && <label className="setting-toggle"><span>Option mint Meta billentyű<small>Meta-gyorsbillentyűket küld a CLI-nek. Kikapcsolva az Option a billentyűzetkiosztás karaktereit írja, például @ vagy #.</small></span><input type="checkbox" checked={!!settings.terminalOptionMeta} disabled={busy} onChange={event => void change({ terminalOptionMeta: event.target.checked })} /></label>}
      <label className="setting-toggle"><span>CLI-engedélyek megkerülése<small>Új beszélgetések alapértelmezése.</small></span><input type="checkbox" checked={settings.defaultBypass} disabled={busy} onChange={event => void change({ defaultBypass: event.target.checked })} /></label>
    </section><DictationSettings info={dictation.info} onChange={dictation.choose} /><section><h3>Mr. Mak</h3><label>Hang<select disabled={busy} value={settings.voiceName || 'cedar'} onChange={event => void change({ voiceName: event.target.value })}><option value="cedar">Cedar</option><option value="marin">Marin</option></select></label><label>Koordinátor gondolkodása<select disabled={busy} value={settings.coordinatorEffort || 'medium'} onChange={event => void change({ coordinatorEffort: event.target.value as Settings['coordinatorEffort'] })}><option value="medium">Közepes</option><option value="high">Magas</option></select></label><p>A hangváltás a következő beszélgetésre vonatkozik.</p></section>
      <section><h3>Projekt</h3><p className="settings-repo">{repo}</p><p>A skillek, a tudástár és a folyamatok ehhez a repóhoz tartoznak.</p></section>
      {error && <p className="desk-error-inline" role="alert">{error}</p>}
    </div></div>
}
