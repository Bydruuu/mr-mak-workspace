import { useState } from 'react'
import type { DictationInfo } from '../mobile/client'
import './dictation-settings.css'

export default function DictationSettings({ info, onChange, disabled = false }: { info?: DictationInfo; onChange: (provider: string) => Promise<DictationInfo>; disabled?: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  async function change(provider: string) {
    setBusy(true); setError('')
    try { await onChange(provider) } catch (error) { setError(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }
  const selected = info?.providers?.find(item => item.id === info.provider)
  return <section className="dictation-settings" aria-label="Beszédfelismerés beállításai">
    <h3>Beszédfelismerés</h3>
    <label>Diktálási szolgáltató<select aria-label="Diktálási szolgáltató" value={info?.provider || 'local'} disabled={disabled || busy || !info} onChange={event => void change(event.target.value)}>
      {(info?.providers || [{ id: 'local', label: 'Helyi Whisper · Ingyenes' }, { id: 'openai', label: 'OpenAI · Fizetős' }, { id: 'openrouter', label: 'OpenRouter · Fizetős' }, { id: 'off', label: 'Ki' }]).map(provider => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
    </select></label>
    <p>{selected?.detail} A számítógép és minden párosított telefon közösen használja. A változás a következő átírásra érvényes; a szöveg vázlat marad.</p>
    {selected && !selected.available && <p role="status">{selected.id === 'local' ? 'A helyi Whisper beállítást igényel a számítógépeden.' : `${selected.id === 'openai' ? 'OPENAI_API_KEY' : 'OPENROUTER_API_KEY'} hiányzik. Add hozzá a számítógép munkaterületének .env fájljához.`} Nincs automatikus váltás másik szolgáltatóra.</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
