import { useEffect, useState } from 'react'
import { api, onServiceEvent, reportError, selectChat } from './client'
import type { ChatSession, Handoff } from './types'
import { Icon } from './Icons'

interface Stats { supported: boolean; handoff: Handoff | null }

const number = new Intl.NumberFormat('hu-HU', { notation: 'compact', maximumFractionDigits: 0 })

// How full the context is, from the agent's own latest report. Message counts and
// transcript size say little: a few long tool results can fill a window, many short
// replies cannot.
function contextShare(session: ChatSession) {
  const used = session.contextUsage?.usedTokens, limit = session.contextUsage?.limitTokens
  return used != null && limit != null && limit > 0 ? used / limit : null
}

// Long chats resend their whole context every turn. When it passes the chosen share
// of the window, offer a summary and a fresh chat in the same project.
export default function HandoffOffer({ session, threshold, agentLabel }: { session: ChatSession; threshold: number; agentLabel: string }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [starting, setStarting] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let alive = true
    api<Stats>(`/sessions/${session.id}/stats`).then(value => { if (alive) setStats(value) }).catch(() => {})
    return () => { alive = false }
  }, [session.id, session.completionVersion])
  useEffect(() => onServiceEvent(event => { if (event.type === 'handoff' && event.id === session.id && event.handoff) { const handoff = event.handoff; setStats(current => current && { ...current, handoff }) } }), [session.id])
  const snooze = session.handoffSnooze
  const until = snooze?.until ? Date.parse(snooze.until) : 0
  // A day-long "Later" ends while the chat may stay open, so check again when it does.
  useEffect(() => {
    if (until <= now) return
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(until - now + 1000, 2 ** 31 - 1))
    return () => clearTimeout(timer)
  }, [until, now])
  const dismiss = (value: 'later' | 'never') => api(`/sessions/${session.id}`, { handoffSnooze: value }, 'PATCH').catch(reportError)
  const job = stats?.handoff
  if (job?.status === 'summarizing' || job?.status === 'opening') return <div className="handoff-offer working" role="status"><i /><span>{job.status === 'summarizing' ? `${agentLabel} átadási összefoglalót ír. Amikor kész, új beszélgetés nyílik.` : 'Új beszélgetés megnyitása az átadással…'}</span></div>
  if (job?.status === 'failed') return <div className="handoff-offer failed" role="alert"><Icon name="bell" size={14} /><span>{job.error || 'Az átadást nem sikerült befejezni.'}</span><button onClick={() => { setStats(current => current && { ...current, handoff: null }) }}>Bezárás</button></div>
  if (job?.status === 'done' && !snooze?.never) return <div className="handoff-offer" role="status"><Icon name="chats" size={14} /><span>Ez a munka új beszélgetésben folytatódik. Az átadás az inbox/handoffs mappába mentve.</span>{job.sessionId && <button onClick={() => selectChat(job.sessionId!)}>Új beszélgetés megnyitása</button>}<button onClick={() => void dismiss('never')}>Bezárás</button></div>
  const share = contextShare(session)
  const due = threshold > 0 && !!stats?.supported && share !== null && share >= threshold / 100 && !snooze?.never && until <= now
  if (!due) return null
  async function start() {
    setStarting(true)
    try { const handoff = await api<Handoff>(`/sessions/${session.id}/handoff`, {}); setStats(current => current && { ...current, handoff }) }
    catch (error) { reportError(error) } finally { setStarting(false) }
  }
  const working = session.activity === 'working'
  const usage = session.contextUsage!
  return <div className="handoff-offer" role="status">
    <Icon name="history" size={14} />
    <span><strong>A kontextus {Math.round(share * 100)}%-ban tele van</strong> ({number.format(usage.usedTokens!)} / {number.format(usage.limitTokens!)} token). Minden kör újraküldi, ezért az összefoglalóból induló új beszélgetés tokent spórol.</span>
    <button className="primary" disabled={starting || working || session.status !== 'running'} title={working ? 'Akkor érhető el, ha az ágens befejezte a körét' : `${agentLabel} átadást ír; új beszélgetés indul belőle ugyanabban a projektben`} onClick={() => void start()}>Összegzés és folytatás</button>
    <button title="24 óra múlva kérdez újra" onClick={() => void dismiss('later')}>Később</button>
    <button onClick={() => void dismiss('never')}>Ehhez a beszélgetéshez ne</button>
  </div>
}
