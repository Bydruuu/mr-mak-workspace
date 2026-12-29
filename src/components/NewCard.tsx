import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../desktop/client'
import { entityHash } from '../lib/route'
import type { WorkspaceEntity } from '../types'
import type { CardTemplate } from '../../desktop/service/card-schema.mjs'
import '../styles/editable-cards.css'

function NewCardDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState(''), [template, setTemplate] = useState<CardTemplate>('gallery')
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close() }, [])
  async function create() {
    if (busy || !title.trim()) return
    setBusy(true); setError('')
    try {
      const { entity } = await api<{ entity: WorkspaceEntity }>('/workspace/cards', { title, template })
      window.dispatchEvent(new Event('mrmak-workspace-changed')); location.hash = entityHash(entity.id)
      onClose()
    } catch (error) { setError(error instanceof Error ? error.message : String(error)); setBusy(false) }
  }
  return createPortal(<dialog ref={dialog} className="new-card-dialog" aria-label="Új kártya a Munkaterületben" onCancel={event => { event.preventDefault(); if (!busy) onClose() }} onKeyDown={event => event.stopPropagation()}><form onSubmit={event => { event.preventDefault(); void create() }}>
    <div className="new-card-heading"><div><span>Létrehozás a Munkaterületben</span><h2>Hely a következő ötletednek.</h2></div><button type="button" aria-label="Új kártya bezárása" disabled={busy} onClick={onClose}>×</button></div>
    <label>Kártya címe<input autoFocus required maxLength={200} placeholder="Karakterreferenciák, eszközkutatás…" value={title} disabled={busy} onChange={event => setTitle(event.target.value)} /></label>
    <fieldset disabled={busy} className="new-card-templates"><legend>Válassz kezdő nézetet</legend>{(['gallery', 'research'] as const).map(value => <label key={value} className={template === value ? 'selected' : ''}><input type="radio" name="template" value={value} checked={template === value} onChange={() => setTemplate(value)} /><strong>{value === 'gallery' ? 'Galéria' : 'Kutatás'}</strong><span>{value === 'gallery' ? 'Képek, referenciajegyzetek és mentett promptok.' : 'Eredmények, forráslinkek és döntések.'}</span></label>)}</fieldset>
    <p className="new-card-hint">Szerkeszd magad, vagy kérd meg az ügynöködet a frissítésére. Nézetet később is válthatsz.</p>
    {error && <p className="card-error" role="alert">{error}</p>}
    <footer><button type="button" disabled={busy} onClick={onClose}>Mégse</button><button type="submit" className="card-primary" disabled={busy || !title.trim()}>{busy ? 'Létrehozás…' : 'Kártya létrehozása'}</button></footer>
  </form></dialog>, document.body)
}

export default function NewCard() {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  return <><button ref={button} className="new-card-button" onClick={() => setOpen(true)}>+ Új kártya</button>{open && <NewCardDialog onClose={() => { setOpen(false); button.current?.focus() }} />}</>
}
