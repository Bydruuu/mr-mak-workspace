import ContextUsage from './ContextUsage'
import { useCallback, useEffect, useState } from 'react'
import { api, reportError, selectChat, sendEvent, useDesktop, windowAction } from './client'
import type { AgentId, ChatSession, Effort } from './types'
import { defaultEffort, effortAgents, efforts } from './effort'
import { Icon, Nose } from './Icons'
import TerminalPane from './TerminalPane'
import BrowserSettings from '../components/BrowserSettings'
import SessionLogo from './SessionLogo'
import { chatActivityLabel } from './chatActivity'
import ChatTabs from './ChatTabs'
import { groupCounts, groupNames, orderedChats, projectGrouped, projectKey, projectName, tabColors } from './chatOrder'
import HandoffOffer from './HandoffOffer'
import MobileAccess from './MobileAccess'
import DictationComposer from './DictationComposer'
import ProjectPicker from './ProjectPicker'
import AgentSelect from './AgentSelect'
import Conversation from './Conversation'
import { useChatStats } from './chatModel'
import ModelMenu from './ModelMenu'
import { chatView, hasConversationView, saveChatView, type ChatView } from './chatView'
import { isMac, isWindows, modKey, modLabel, shortcutLabel } from './platform'

function GroupPicker({ value, groups, onChange }: { value: string | null; groups: string[]; onChange: (group: string | null) => void }) {
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState('')
  const options = value && !groups.includes(value) ? [value, ...groups] : groups
  const commit = () => { const name = draft.trim(); if (!name) return; onChange(name); setCreating(false); setDraft('') }
  return <div className="group-picker">
    <select aria-label="Csoport" value={creating ? '__new' : value || ''} onChange={event => { if (event.target.value === '__new') { setCreating(true); setDraft('') } else { setCreating(false); onChange(event.target.value || null) } }}>
      <option value="">Nincs csoport</option>
      {options.map(name => <option key={name} value={name}>{name}</option>)}
      <option value="__new">Új csoport…</option>
    </select>
    {creating && <div className="group-new"><input autoFocus placeholder="Csoport neve" aria-label="Új csoport neve" value={draft} maxLength={60} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commit() } if (event.key === 'Escape') { event.stopPropagation(); setCreating(false) } }} /><button type="button" onClick={commit} disabled={!draft.trim()}>Hozzáadás</button></div>}
  </div>
}

function NewChat({ close }: { close: () => void }) {
  const state = useDesktop()
  const [agent, setAgent] = useState<AgentId>(state.settings.defaultAgent)
  const [name, setName] = useState('')
  const [cwd, setCwd] = useState(state.repo)
  const [bypass, setBypass] = useState(state.settings.defaultBypass)
  const [effort, setEffort] = useState<Effort>(state.settings.defaultEffort || defaultEffort)
  const [resumeId, setResumeId] = useState('')
  const [group, setGroup] = useState<string | null>(() => state.sessions.find(item => item.id === state.selectedId)?.group || null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function launch(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const session = await api<ChatSession>('/sessions', { agent, name: name.trim() || undefined, cwd, bypass, effort: effortAgents.includes(agent) ? effort : undefined, resumeId: resumeId.trim() || undefined, group: group || undefined })
      await api('/settings', { defaultAgent: agent, defaultBypass: bypass, defaultEffort: effort })
      selectChat(session.id); close()
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); setBusy(false) }
  }
  const effortName = efforts.find(([value]) => value === effort)?.[1]
  const options = [projectName(cwd), group, effortAgents.includes(agent) ? effortName : null, resumeId.trim() ? 'folytatás' : null].filter(Boolean).join(' · ')
  return <div className="desk-scrim" onClick={close}><form className="desk-dialog new-chat-dialog" onClick={event => event.stopPropagation()} onSubmit={launch}>
    <div className="desk-dialog-heading"><h2>Új beszélgetés</h2><button type="button" className="desk-icon" onClick={close} aria-label="Bezárás"><Icon name="close" /></button></div>
    <input className="new-chat-name" autoFocus aria-label="Beszélgetés neve" placeholder="Beszélgetés neve · pl. Álomjáték · animációk" value={name} onChange={event => setName(event.target.value)} maxLength={100} />
    <AgentSelect agents={state.agents} value={agent} onChange={setAgent} />
    {agent !== 'shell' && <label className="desk-check"><input type="checkbox" checked={bypass} onChange={event => setBypass(event.target.checked)} /><span>{agent === 'opencode' ? 'Engedélykérések automatikus jóváhagyása' : 'Ágens engedélykéréseinek megkerülése'}<small>{agent === 'opencode' ? 'Az OpenCode kifejezett tiltó szabályai továbbra is érvényesek.' : `Ugyanaz a(z) ${isMac ? 'macOS' : isWindows ? 'Windows' : 'felhasználói'} fiók és fájlhozzáférés, mint a szokásos terminálodban.`}</small></span></label>}
    <details className="desk-details new-chat-advanced">
      <summary><span>További lehetőségek</span><small title={cwd}>{options}</small></summary>
      <ProjectPicker cwd={cwd} choose={setCwd} />
      <label className="desk-field">Munkamappa<input value={cwd} onChange={event => setCwd(event.target.value)} onInvalid={event => { const advanced = event.currentTarget.closest('details'); if (advanced) advanced.open = true }} required spellCheck={false} /></label>
      <div className="desk-field group-field"><span>Csoport <small>A csoport lapjai együtt ülnek</small></span><GroupPicker value={group} groups={groupNames(state.sessions)} onChange={setGroup} /></div>
      {effortAgents.includes(agent) && <label className="desk-field">Gondolkodási erősség <small>Új beszélgetések alapértelmezése</small><select value={effort} onChange={event => setEffort(event.target.value as Effort)}>{efforts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
      {agent === 'antigravity' && <p className="desk-muted">Jelentkezz be a Google-ba a terminálban, majd a /model paranccsal válassz elérhető modellt. A hozzáférés és a használati limitek a Google-fiókodból vagy az API-számlázásból származnak.</p>}
      {agent !== 'shell' && <details className="desk-details"><summary>Meglévő CLI-beszélgetés folytatása</summary><p>Mr. Makon kívül indított beszélgetésnél másold ki az azonosítóját a CLI munkamenet-részleteiből vagy folytatásválasztójából. Az itt létrehozott beszélgetések automatikusan visszatérnek.</p><label className="desk-field">Natív munkamenet-azonosító<input value={resumeId} onChange={event => setResumeId(event.target.value)} placeholder="Opcionális munkamenet-azonosító" /></label></details>}
    </details>
    {error && <p className="desk-error-inline" role="alert">{error}</p>}
    <button className="desk-primary" disabled={busy || !state.connected}>{busy ? 'Megnyitás…' : 'Beszélgetés megnyitása'}<Icon name="arrow" size={16} /></button>
  </form></div>
}

function History({ close, choose }: { close: () => void; choose: (id: string) => void }) {
  const state = useDesktop()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [opening, setOpening] = useState<string | null>(null)
  const [project, setProject] = useState('')
  const projects = [...new Map(state.sessions.map(item => [projectKey(item.cwd), item.cwd])).entries()].map(([key, folder]) => ({ key, folder, name: projectName(folder) })).sort((a, b) => a.name.localeCompare(b.name))
  // Group filters list every group, including one that only History chats still carry, so an old group can be found and deleted here.
  const group = filter.startsWith('group:') ? filter.slice(6) : null
  const counts = group ? groupCounts(state.sessions)[group] || { open: 0, history: 0 } : null
  const items = [...state.sessions].filter(item => (filter === 'all' || (filter === 'pinned' ? item.pinned : group ? item.group === group : item.agent === filter)) && (!project || projectKey(item.cwd) === project) && `${item.name} ${item.agent} ${item.cwd} ${item.group || ''} ${item.preview || ''}`.normalize('NFC').toLowerCase().includes(query.normalize('NFC').toLowerCase())).sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.updatedAt).localeCompare(String(a.updatedAt)))
  const deleteGroup = (name: string) => api('/groups/delete', { name }).then(() => { setFilter('all'); setConfirmDelete(false) }).catch(reportError)
  async function open(item: ChatSession) {
    if (opening) return
    setOpening(item.id)
    try { if (!item.open || item.status !== 'running') await api(`/sessions/${item.id}/resume`, {}); choose(item.id); close() }
    catch (error) { reportError(error) } finally { setOpening(null) }
  }
  return <section className="chat-history" aria-label="Beszélgetési előzmények">
    <header><span><Icon name="history" /><strong>Előzmények</strong><small>{state.sessions.length} beszélgetés</small></span><button className="desk-icon" aria-label="Előzmények bezárása" onClick={close}><Icon name="close" /></button></header>
    <div className="history-search"><Icon name="search" size={16} /><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Beszélgetés keresése…" aria-label="Keresés az előzményekben" /></div>
    <div className="history-filters">{[['all', 'Mind'], ['pinned', 'Rögzítve'], ...state.agents.filter(item => item.id !== 'shell').map(item => [item.id, item.label]), ...groupNames(state.sessions).map(name => [`group:${name}`, name])].map(([value, label]) => <button key={value} className={filter === value ? 'selected' : ''} onClick={() => { setFilter(value); setConfirmDelete(false) }}>{label}</button>)}{projects.length > 1 && <select className={`history-project ${project ? 'selected' : ''}`} value={project} onChange={event => setProject(event.target.value)} aria-label="Szűrés projekt szerint"><option value="">Minden projekt</option>{projects.map(item => <option key={item.key} value={item.key} title={item.folder}>{item.name}</option>)}</select>}</div>
    {group && counts && <div className="history-group-bar" role="group" aria-label={`${group} csoport`}><span>{group} · {counts.open} nyitva · {counts.history} az előzményekben</span>{confirmDelete ? <><span>Eltávolítod a csoportot {counts.open + counts.history === 1 ? 'erről a beszélgetésről' : `mind a ${counts.open + counts.history} beszélgetésről`}? A helyükön maradnak.</span><button className="danger" onClick={() => deleteGroup(group)}>Csoport törlése</button><button onClick={() => setConfirmDelete(false)}>Mégse</button></> : <button onClick={() => setConfirmDelete(true)}>Csoport törlése…</button>}</div>}
    <div className="history-list">{items.map(item => <article key={item.id} className="history-item">
      <button className="history-open" onClick={() => open(item)} disabled={!!opening} title={`${item.name} megnyitása · ${chatActivityLabel(item)}`}><span className="history-agent" style={{ color: state.agents.find(agent => agent.id === item.agent)?.color }}><SessionLogo session={item} size={24} /></span><span><strong>{item.name}</strong><small>{item.group ? `${item.group} · ` : ''}{state.agents.find(agent => agent.id === item.agent)?.label} · {item.open ? 'Nyitva' : new Date(item.updatedAt || item.createdAt).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })} · {item.cwd.split(/[\\/]/).filter(Boolean).slice(-1)[0]}</small>{item.preview && <p>{item.preview}</p>}</span><Icon name={opening === item.id ? 'refresh' : 'arrow'} size={16} /></button>
      <button className={`desk-icon history-pin ${item.pinned ? 'active' : ''}`} aria-label={`${item.pinned ? 'Rögzítés feloldása:' : 'Rögzítés:'} ${item.name}`} onClick={() => api(`/sessions/${item.id}`, { pinned: !item.pinned }, 'PATCH').catch(reportError)}><Icon name="pin" size={15} /></button>
    </article>)}{!items.length && <p className="desk-muted">{query ? 'Nincs találat.' : filter === 'pinned' ? 'Rögzíts egy beszélgetést, hogy kéznél legyen.' : 'A bezárt beszélgetések itt lesznek, ha kellenek.'}</p>}</div>
    <footer>Zárj be egy lapot az elrakáshoz. A beszélgetése itt marad.</footer>
  </section>
}

export default function Chats() {
  const state = useDesktop()
  const [newChat, setNewChat] = useState(false)
  const [switcher, setSwitcher] = useState(false)
  const [history, setHistory] = useState(false)
  const [query, setQuery] = useState('')
  const [menu, setMenu] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [title, setTitle] = useState('')
  const [pinned, setPinned] = useState(false)
  const [fontSize, setFontSize] = useState(() => state.settings.terminalFontSize || 13)
  const [attachmentNotice, setAttachmentNotice] = useState({ id: '', text: '' })
  const attachmentStatus = useCallback((id: string, text: string) => setAttachmentNotice(current => text || current.id === id ? { id, text } : current), [])
  const active = orderedChats(state.sessions)
  const session = active.find(item => item.id === state.selectedId) || active[0]
  const { model, modelName, effort: usedEffort } = useChatStats(session)
  const effort = usedEffort || session?.effort || null
  const agent = state.agents.find(item => item.id === session?.agent)
  const running = session?.status === 'running' || session?.status === 'starting'
  const [, setViewVersion] = useState(0)
  const view: ChatView = session ? chatView(session) : 'terminal'
  const showView = (value: ChatView, preferred = true) => { if (!session) return; saveChatView(session.id, value, preferred); setViewVersion(version => version + 1) }
  const filtered = active.filter(item => `${item.name} ${item.agent} ${item.cwd} ${item.group || ''}`.normalize('NFC').toLowerCase().includes(query.normalize('NFC').toLowerCase()))
  const choose = (id: string) => { selectChat(id); setSwitcher(false); setMenu(false); setHistory(false); setRenaming(false) }
  const closeChat = (id: string) => api(`/sessions/${id}`, {}, 'DELETE').catch(reportError)
  // Marked unread while it is open, a chat keeps the mark until it is opened again.
  const [held, setHeld] = useState<string | null>(null)
  if (held && held !== session?.id) setHeld(null)
  const markChat = (item: ChatSession) => {
    if (item.id === session?.id) setHeld(item.unread ? null : item.id)
    api(`/sessions/${item.id}`, { unread: !item.unread }, 'PATCH').catch(reportError)
  }
  const groups = groupNames(state.sessions)
  const byProject = projectGrouped(state.sessions)
  const historyCounts = Object.fromEntries(Object.entries(groupCounts(state.sessions)).map(([name, counts]) => [name, counts.history]))
  const collapsed = state.settings.collapsedGroups || []
  const setCollapsed = (names: string[]) => api('/settings', { collapsedGroups: names }).catch(reportError)
  const toggleGroup = (name: string) => setCollapsed(collapsed.includes(name) ? collapsed.filter(item => item !== name) : [...collapsed, name])
  const collapseOthers = (name: string) => setCollapsed(groupNames(active).filter(item => item !== name))
  const groupColors = state.settings.groupColors || {}
  const setGroupColor = (name: string, value: string | null) => { const next = { ...groupColors }; if (value) next[name] = value; else delete next[name]; api('/settings', { groupColors: next }).catch(reportError) }
  // The service accepts `seen` only for the chat this window subscribed to. TerminalPane subscribes
  // itself, so the Conversation view does it here.
  const shownId = session?.id
  useEffect(() => {
    if (state.connected && shownId && view === 'conversation') sendEvent({ type: 'subscribe', id: shownId })
  }, [state.connected, shownId, view])
  useEffect(() => {
    if (!state.connected || !session?.unread || held === session.id || history || switcher || newChat) return
    let timer = 0
    const viewed = () => {
      clearTimeout(timer)
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
      timer = window.setTimeout(() => {
        if (document.visibilityState === 'visible' && document.hasFocus()) sendEvent({ type: 'seen', id: session.id, completionVersion: session.completionVersion })
      }, 600)
    }
    viewed()
    window.addEventListener('focus', viewed)
    window.addEventListener('blur', viewed)
    document.addEventListener('visibilitychange', viewed)
    return () => { clearTimeout(timer); window.removeEventListener('focus', viewed); window.removeEventListener('blur', viewed); document.removeEventListener('visibilitychange', viewed) }
  }, [state.connected, session?.id, session?.unread, session?.completionVersion, held, history, switcher, newChat])
  useEffect(() => {
    document.title = 'Mr. Mak — Beszélgetések'
    const shortcut = (event: KeyboardEvent) => {
      if (modKey(event) && event.shiftKey && event.code === 'KeyT') { event.preventDefault(); setNewChat(true) }
      if (modKey(event) && event.shiftKey && event.code === 'KeyP') { event.preventDefault(); setSwitcher(value => !value) }
      if (event.key === 'Escape') { setSwitcher(false); setMenu(false); setNewChat(false); setHistory(false) }
      if (modKey(event) && event.shiftKey && event.code === 'KeyH') { event.preventDefault(); setHistory(value => !value) }
      if (modKey(event) && event.shiftKey && event.code === 'KeyW' && session?.id) { event.preventDefault(); api(`/sessions/${session.id}`, {}, 'DELETE').catch(reportError) }
      const openChats = orderedChats(state.sessions)
      if (event.ctrlKey && event.code === 'Tab' && openChats.length) {
        event.preventDefault()
        const index = openChats.findIndex(item => item.id === session?.id)
        selectChat(openChats[(index + (event.shiftKey ? -1 : 1) + openChats.length) % openChats.length].id)
      }
      if ((isMac ? event.metaKey : event.altKey) && /^Digit[1-9]$/.test(event.code)) {
        const target = openChats[Number(event.code.slice(5)) - 1]
        if (target) { event.preventDefault(); selectChat(target.id) }
      }
    }
    // macOS: Cmd+1…9 arrive from the native Chats menu (the web view never sees them).
    const menuSelect = (event: Event) => {
      const target = orderedChats(state.sessions)[((event as CustomEvent<{ index: number }>).detail?.index || 0) - 1]
      if (target) selectChat(target.id)
    }
    window.addEventListener('keydown', shortcut)
    window.addEventListener('mrmak-select-chat', menuSelect)
    return () => { window.removeEventListener('keydown', shortcut); window.removeEventListener('mrmak-select-chat', menuSelect) }
  }, [state.sessions, session?.id])
  const changeFont = (delta: number) => { const value = Math.max(10, Math.min(24, fontSize + delta)); setFontSize(value); api('/settings', { terminalFontSize: value }).catch(reportError) }
  async function rename(event: React.FormEvent) { event.preventDefault(); if (!session) return; try { await api(`/sessions/${session.id}`, { name: title }, 'PATCH'); setRenaming(false) } catch (error) { reportError(error) } }

  return <div className="chats-surface">
    <header className="chats-header"><div className="chats-brand"><Nose size={25} tone="black" /><span>Mr. Mak <b>Beszélgetések</b></span></div><div className="chats-header-actions"><BrowserSettings target="chat" /><MobileAccess /><button className={`desk-icon ${pinned ? 'active' : ''}`} title="Beszélgetések más ablakok felett tartása" onClick={() => { setPinned(!pinned); windowAction('chats', 'pin', !pinned) }}><Icon name="pin" size={16} /></button><button className="desk-icon" title="Munkaterület mutatása" onClick={() => windowAction('workspace')}><Icon name="workspace" size={18} /></button></div></header>
    <div className="chat-tabs-row"><ChatTabs items={active} selectedId={session?.id} agents={state.agents} groups={groups} collapsed={collapsed} groupColors={groupColors} historyCounts={historyCounts} choose={choose} close={closeChat} mark={markChat} toggleGroup={toggleGroup} collapseOthers={collapseOthers} setGroupColor={setGroupColor} /><div className="chat-tab-actions"><button className={`desk-icon ${byProject ? 'active' : ''}`} onClick={() => api('/groups/by-project', {}).catch(reportError)} title={byProject ? 'Lapok csoportosításának feloldása' : 'Lapok csoportosítása projekt szerint'} aria-label="Lapok csoportosítása projekt szerint" aria-pressed={byProject}><Icon name="folder" size={16} /></button><button className="desk-icon new-chat-button" onClick={() => setNewChat(true)} title={`Új beszélgetés · ${shortcutLabel('Shift+T')}`} aria-label="Új beszélgetés"><Icon name="plus" /></button><button className={`desk-icon ${switcher ? 'active' : ''}`} onClick={() => { setSwitcher(value => !value); setHistory(false) }} title={`Beszélgetés keresése · ${shortcutLabel('Shift+P')}`} aria-label="Beszélgetés keresése"><Icon name="search" size={16} /></button><button className={`history-button ${history ? 'active' : ''}`} onClick={() => { setHistory(value => !value); setSwitcher(false); setMenu(false) }} title={`Előzmények · ${shortcutLabel('Shift+H')}`}><Icon name="history" size={15} /><span>Előzmények</span></button></div></div>
    <div className="chat-body">
    {history && <History close={() => setHistory(false)} choose={choose} />}
    {switcher && <div className="chat-switcher"><div className="switcher-search"><Icon name="search" size={16} /><input autoFocus placeholder="Bármely beszélgetés keresése…" value={query} onChange={event => setQuery(event.target.value)} /></div><div className="switcher-list">{filtered.map(item => <button key={item.id} onClick={() => choose(item.id)} className={session?.id === item.id ? 'selected' : ''}><span className="agent-letter" style={{ color: state.agents.find(a => a.id === item.agent)?.color }}><SessionLogo session={item} size={19} /></span><span><strong>{item.name}</strong><small>{item.group ? `${item.group} · ` : ''}{item.cwd}</small></span><span className="switcher-state">{chatActivityLabel(item)}</span></button>)}{!filtered.length && <p className="desk-muted">Nincs találat.</p>}</div></div>}
    {session ? <>
      <div className="chat-context"><span className="agent-label" style={{ color: agent?.color }}>{agent?.label}</span><span className="chat-folder" title={session.cwd}>{session.cwd.split(/[\\/]/).filter(Boolean).slice(-1)[0]}</span>{hasConversationView(session) && <div className="chat-view-toggle" role="group" aria-label="Beszélgetés nézete">{([['conversation', 'chats', 'Beszélgetés'], ['terminal', 'terminal', 'Terminál']] as const).map(([value, icon, label]) => <button key={value} aria-pressed={view === value} onClick={() => showView(value)}><Icon name={icon} size={12} />{label}</button>)}</div>}{view === 'terminal' && <><button className="desk-icon" title={`Fájlútvonalak csatolása · húzz be fájlokat vagy mappákat · ${modLabel}V képernyőképhez`} aria-label="Fájlok csatolása" onClick={() => window.dispatchEvent(new Event('mrmak-attach-file'))}><Icon name="attach" size={16} /></button><DictationComposer key={`dictation-${session.id}`} id={session.id} connected={state.connected} running={session.status === 'running'} /></>}<button className="desk-icon" title="Beszélgetés beállításai" onClick={() => setMenu(!menu)}><Icon name="more" size={18} /></button></div>
      {menu && <div className="chat-options">{renaming ? <form className="inline-rename" onSubmit={rename}><input autoFocus value={title} onChange={event => setTitle(event.target.value)} aria-label="Beszélgetés neve" /><button type="submit">Mentés</button></form> : <button onClick={() => { setTitle(session.name); setRenaming(true) }}>Beszélgetés átnevezése</button>}<button onClick={() => api(`/sessions/${session.id}`, { pinned: !session.pinned }, 'PATCH').catch(reportError)}>{session.pinned ? 'Rögzítés feloldása az előzményekben' : 'Rögzítés az előzményekben'}</button><button onClick={() => api('/reveal', { path: session.cwd }).catch(reportError)}>Munkamappa mutatása</button><button onClick={() => api(`/sessions/${session.id}/clear`, {}).then(() => setMenu(false)).catch(reportError)} title="Látható görgetési előzmény törlése; az ágens beszélgetése megmarad">Terminál görgetési előzményének törlése</button><div className="group-setting"><span>Csoport</span><GroupPicker value={session.group} groups={groups} onChange={value => api(`/sessions/${session.id}`, { group: value }, 'PATCH').catch(reportError)} /></div><div className="chat-color-setting"><span>Lap színe</span><div role="group" aria-label="Lap színe"><button className={`tab-color-swatch no-color ${!session.tabColor ? 'selected' : ''}`} aria-label="Nincs lapszín" aria-pressed={!session.tabColor} onClick={() => api(`/sessions/${session.id}`, { tabColor: null }, 'PATCH').catch(reportError)} title="Nincs szín" />{tabColors.map(color => <button key={color.value} className={`tab-color-swatch ${session.tabColor === color.value ? 'selected' : ''}`} style={{ '--swatch': color.value } as React.CSSProperties} aria-label={`${color.name} lapszín`} aria-pressed={session.tabColor === color.value} title={color.name} onClick={() => api(`/sessions/${session.id}`, { tabColor: color.value }, 'PATCH').catch(reportError)} />)}</div></div><div className="terminal-appearance-setting"><span>Terminál megjelenése <small>Minden beszélgetés</small></span><div role="group" aria-label="Terminál megjelenése">{[['original', 'Eredeti CLI-színek'], ['focus', 'Mr. Mak Fókusz']].map(([value, label]) => <button key={value} aria-pressed={(state.settings.terminalAppearance || 'original') === value} onClick={() => api('/settings', { terminalAppearance: value }).catch(reportError)}>{label}</button>)}</div><p><i className="legend-user" />Te <i className="legend-agent" />Ágens <i className="legend-detail" />Részletek</p></div><div className="option-select-setting"><span>Új beszélgetés javaslása <small>Claude Code és Codex · tokent spórol</small></span><select aria-label="Új beszélgetés javaslása, ha a kontextus" value={state.settings.handoffAt ?? 70} onChange={event => api('/settings', { handoffAt: Number(event.target.value) }).catch(reportError)}>{[[0, 'Ki'], [50, 'Ha a kontextus 50%-ban tele van'], [70, 'Ha a kontextus 70%-ban tele van'], [85, 'Ha a kontextus 85%-ban tele van']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div className="option-select-setting"><span>CLI-események a beszélgetésben <small>Ágensek, parancsok, értesítések</small></span><select aria-label="CLI-események a beszélgetésben" value={state.settings.systemEvents || 'compact'} onChange={event => api('/settings', { systemEvents: event.target.value }).catch(reportError)}>{[['compact', 'Kompakt · kattintásra nyílik'], ['full', 'Kibontva'], ['hidden', 'Rejtve']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div className="font-control"><span>Terminál szövege</span><button onClick={() => changeFont(-1)}>−</button><span>{fontSize}</span><button onClick={() => changeFont(1)}>+</button></div><button onClick={() => { closeChat(session.id); setMenu(false) }}>Lap bezárása · marad az előzményekben</button></div>}
      <ContextUsage session={session} connected={state.connected} />
      {hasConversationView(session) && <HandoffOffer key={`handoff-${session.id}`} session={session} threshold={state.settings.handoffAt ?? 70} agentLabel={agent?.label || session.agent} />}
      {view === 'conversation' ? <Conversation key={session.id} session={session} connected={state.connected} agentLabel={agent?.label || session.agent} openTerminal={() => showView('terminal', false)} systemEvents={state.settings.systemEvents} /> : <TerminalPane key={session.id} id={session.id} agent={session.agent} fontSize={fontSize} appearance={state.settings.terminalAppearance || 'original'} optionMeta={!!state.settings.terminalOptionMeta} onAttachmentStatus={attachmentStatus} />}
      {!running && <div className="terminal-reconnect"><span>{session.restoreError || 'Újracsatlakozás a beszélgetésedhez…'}</span><button onClick={() => api(`/sessions/${session.id}/resume`, {}).catch(reportError)}>Újracsatlakozás</button></div>}
      <footer className="chat-status">{attachmentNotice.id === session.id && attachmentNotice.text ? <span className="attachment-status" role="status"><Icon name="attach" size={12} /><span>{attachmentNotice.text}</span></span> : <><span><i className={state.connected ? 'connected-dot' : 'disconnected-dot'} />{state.connected ? running ? 'Csatlakozva · automatikusan mentve' : 'Újracsatlakozás…' : 'Újracsatlakozás…'}</span><span>{hasConversationView(session) && <><ModelMenu key={session.id} session={session} model={model} modelName={modelName} effort={effort} running={running} onOpenTerminal={() => showView('terminal', false)} /> · </>}{!hasConversationView(session) && session.effort && `${session.effort} · `}<span title="Terminálengedélyek">{session.agent === 'shell' ? (isMac ? 'macOS' : isWindows ? 'Windows' : 'Helyi') : session.bypass ? 'Megkerülés' : 'CLI-engedélyek'}</span></span><span className="status-shortcut">{modLabel}V · kép</span></>}</footer>
    </> : <div className="chats-empty"><div className="empty-orbit"><Nose size={64} tone="black" /></div><span className="desk-eyebrow">TÉR A GONDOLKODÁSRA</span><h1>Ágenseid,<br />kéznél.</h1><p>Minden feladatra egy beszélgetés.<br />Tartsd ezt az ablakot amellett,<br />amin dolgozol.</p><button className="desk-primary" onClick={() => setNewChat(true)}><Icon name="plus" size={17} />Első beszélgetés megnyitása</button><div className="empty-agent-names"><span>Claude</span><span>Codex</span><span>OpenCode</span><span>Kimi</span></div><small>A te CLI-fiókjaid. A te helyi fájljaid.</small></div>}
    </div>
    {newChat && <NewChat close={() => setNewChat(false)} />}
  </div>
}
