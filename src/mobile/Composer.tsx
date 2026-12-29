import { useEffect, useRef, useState } from 'react'
import { Icon } from '../desktop/Icons'
import { mobileApi, uploadMobileImage, useMobile } from './client'
import VoiceInput from './VoiceInput'
import { messageWithWorkspaceContext } from './workspace-context'

interface Draft { text: string; images: { id: string; name: string }[]; requestId?: string; voiceIds?: string[]; deliveryText?: string }
interface Receipt { status: 'delivered' | 'sending' | 'uncertain' | 'failed'; error?: string }
export default function Composer({ id, connected, running, active = true }: { id: string; connected: boolean; running: boolean; active?: boolean }) {
  const storage = `mrmak.mobile.draft.${id}`
  const [draft, setDraft] = useState<Draft>(() => { try { return JSON.parse(localStorage.getItem(storage) || '') } catch { return { text: '', images: [] } } })
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [status, setStatus] = useState(''), [uncertain, setUncertain] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const { dictation, sessions } = useMobile()
  useEffect(() => { localStorage.setItem(storage, JSON.stringify(draft)) }, [draft, storage])
  async function send() {
    if (busy || uploading || voiceBusy || !connected || !running || (!draft.text.trim() && !draft.images.length)) return
    const pending = draft.requestId ? draft : { ...draft, requestId: crypto.randomUUID(), deliveryText: messageWithWorkspaceContext(draft.text, sessions.find(session => session.id === id)?.agent) }
    setDraft(pending); localStorage.setItem(storage, JSON.stringify(pending)); setBusy(true); setStatus('Kézbesítés…')
    try {
      const receipt = await mobileApi<Receipt>(`/sessions/${id}/send`, { requestId: pending.requestId, text: pending.deliveryText ?? pending.text, images: pending.images.map(image => image.id) })
      if (receipt.status === 'delivered') { setDraft({ text: '', images: [] }); setStatus('Kézbesítve a terminálba'); setUncertain(false) }
      else { setStatus(receipt.error || 'A kézbesítés ellenőrzése még folyamatban van.'); setUncertain(receipt.status === 'uncertain' || receipt.status === 'failed') }
    } catch (error) { setStatus(`${error instanceof Error ? error.message : String(error)} A piszkozatod mentve van. Az újrapróbálás ugyanazt a kézbesítést ellenőrzi.`) }
    finally { setBusy(false) }
  }
  async function attach(files: File[]) {
    if (!files.length || uploading || draft.requestId) return
    if (draft.images.length + files.length > 12) { setStatus('Üzenetenként legfeljebb 12 képet csatolhatsz.'); return }
    setUploading(true); setStatus('Képek mentése a gépedre…')
    try { for (const file of files) { const image = await uploadMobileImage(file); setDraft(current => ({ ...current, images: [...current.images, image] })) }; setStatus('Képek küldésre készek') }
    catch (error) { setStatus(error instanceof Error ? error.message : String(error)) }
    finally { setUploading(false); if (picker.current) picker.current.value = '' }
  }
  function addVoice(text: string, recordingId: string) {
    if (draft.voiceIds?.includes(recordingId)) return
    const next = { ...draft, text: draft.text ? `${draft.text}${/\s$/.test(draft.text) ? '' : '\n'}${text}` : text, voiceIds: [...(draft.voiceIds || []), recordingId].slice(-20) }
    localStorage.setItem(storage, JSON.stringify(next))
    setDraft(next); setStatus('')
  }
  return <form className="mobile-composer" onSubmit={event => { event.preventDefault(); void send() }}>
    {!!draft.images.length && <div className="mobile-image-chips">{draft.images.map(image => <span key={image.id}><Icon name="attach" size={13} /><span>{image.name}</span><button type="button" aria-label={`${image.name} eltávolítása`} disabled={busy || !!draft.requestId} onClick={() => setDraft(current => ({ ...current, images: current.images.filter(item => item.id !== image.id) }))}>×</button></span>)}</div>}
    <textarea aria-label="Üzenet ebbe a beszélgetésbe" placeholder={running ? 'Küldj egy gondolatot vagy feladatot…' : 'Írj piszkozatot · folytasd a beszélgetést a küldéshez'} rows={2} value={draft.text} disabled={busy || !!draft.requestId} onChange={event => setDraft(current => ({ ...current, text: event.target.value }))} onPaste={event => { const files = Array.from(event.clipboardData.files).filter(file => file.type.startsWith('image/')); if (files.length) { event.preventDefault(); void attach(files) } }} />
    <div className="mobile-compose-actions"><input ref={picker} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={event => void attach(Array.from(event.target.files || []))} /><button type="button" className="mobile-icon" aria-label="Képek csatolása" disabled={!connected || uploading || busy || !!draft.requestId} onClick={() => picker.current?.click()}><Icon name="attach" /></button>{active && <VoiceInput id={id} connected={connected} disabled={busy || !!draft.requestId} config={dictation} onText={addVoice} onBusy={setVoiceBusy} />}<button className="mobile-icon mobile-send" type="submit" aria-label={busy ? 'Küldés…' : draft.requestId ? 'Újra' : 'Küldés'} title={busy ? 'Küldés…' : draft.requestId ? 'Újra' : 'Küldés'} disabled={!connected || !running || uploading || busy || voiceBusy || uncertain || (!draft.text.trim() && !draft.images.length)}><Icon name="send" /></button><span>{connected ? running ? 'A piszkozatod ezen a telefonon marad' : 'A beszélgetés leállt' : 'Nincs kapcsolat · piszkozat mentve'}</span></div>
    {status && <div className="mobile-send-status" role="status">{status}{draft.requestId && !busy && <button type="button" onClick={() => { if (!window.confirm('Előbb nézd meg a terminált: az előző üzeneted már megérkezhetett. Új kézbesítést indítasz ezzel a piszkozattal?')) return; setDraft(current => ({ text: current.text, images: current.images })); setUncertain(false); setStatus('Piszkozat feloldva. Újraküldés előtt nézd meg a terminált.') }}>Piszkozat szerkesztése</button>}</div>}
  </form>
}
