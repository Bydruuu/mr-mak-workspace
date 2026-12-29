import type { ChatSession } from './types'

export function chatActivityLabel(session: ChatSession) {
  const working = session.status === 'running' && session.activity === 'working'
  if (session.unread) return working ? 'Dolgozik · olvasatlan eredmény' : 'Kész · olvasatlan eredmény'
  if (working) return 'Dolgozik'
  if (session.status !== 'running') return session.status === 'starting' ? 'Indul' : 'Leállítva'
  if (session.activity === 'waiting') return 'Figyelmet kér · nézd a terminált'
  return ['codex', 'claude', 'opencode', 'antigravity'].includes(session.agent) ? 'Kész' : 'Terminál nyitva'
}
