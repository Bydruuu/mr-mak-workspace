import type { ChatSession } from './types'

const number = new Intl.NumberFormat('hu-HU')

export default function ContextUsage({ session, connected }: { session: ChatSession; connected: boolean }) {
  const usage = session.contextUsage
  const used = connected ? usage?.usedTokens ?? null : null
  const limit = connected ? usage?.limitTokens ?? null : null
  const percent = used !== null && limit !== null && limit > 0 ? Math.round(used / limit * 100) : null
  const estimatedLimit = usage?.source === 'claude' && limit !== null
  const detail = !connected ? 'Ismeretlen · nincs kapcsolat'
    : used !== null ? limit === null ? `${number.format(used)} token · limit ismeretlen` : `${percent}% használt · ${number.format(used)} / ${number.format(limit)} token`
    : usage?.reason === 'unavailable' || !['codex', 'claude', 'opencode', 'antigravity'].includes(session.agent) ? 'Nem elérhető'
    : usage?.reason === 'compacted' ? 'Ismeretlen · tömörítés után várakozik'
    : limit !== null ? `Ismeretlen · limit ${number.format(limit)} token`
    : 'Ismeretlen · natív adatra vár'
  const label = estimatedLimit && connected ? `${detail} · becsült limit` : detail
  const title = [
    'A legutóbb jelentett kontextusfoglaltság. Ez nem halmozott tokenfogyasztás.',
    usage?.source === 'claude' ? 'Claude: a legutóbbi kérés bemenete, gyorsítótárral együtt. A limit a modellnévből becsült, nem a CLI jelenti; a fiók- vagy konfigurációs limitek eltérhetnek.' : '',
    usage?.source === 'antigravity' ? 'Antigravity: a CLI becslése a legutóbbi kérés kontextusáról és annak limitjéről.' : '',
    usage?.source === 'opencode' ? 'OpenCode: a legutóbbi kész üzenet tokenjei. Az esemény nem jelent kontextuslimitet.' : '',
    usage?.updatedAt ? `Natív jelentés: ${usage.updatedAt}` : '',
  ].filter(Boolean).join(' ')
  return <div className="chat-context-usage" role="status" aria-label="Munkamenet kontextushasználata" title={title}>
    <span>Kontextus <strong>{label}</strong></span>
    {percent !== null && <meter min={0} max={100} value={Math.min(100, percent)} aria-label="Használt kontextus" />}
  </div>
}
