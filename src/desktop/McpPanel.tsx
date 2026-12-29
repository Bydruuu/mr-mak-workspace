import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './client'
import { AgentLogo, Icon } from './Icons'
import type { AgentId } from './types'
import './mcp.css'
import { fileManager } from './platform'

type Check = { status: 'available' | 'agent-auth' | 'timeout' | 'unavailable'; toolCount: number | null; moreTools?: boolean; checkedAt: string; stale?: boolean }
type Server = {
  id: string; name: string; client: 'codex' | 'claude' | 'antigravity' | 'kimi' | 'cursor'; scope: string; enabled: boolean
  readiness: string; transport: string; endpoint: string; executable: string | null; plugin: string | null; synced?: boolean
  sources: { scope: string; path: string; effective: boolean }[]; missingEnv: string[]; credentialNames: string[]; canCheck: boolean; connection: Check | null
}
type Inventory = { scannedAt: string; servers: Server[]; sources: { client: string; scope: string; path: string }[]; problems: { path: string; message: string }[] }
const clients = { codex: 'Codex', claude: 'Claude', antigravity: 'Antigravity', kimi: 'Kimi', cursor: 'Cursor' }
const scopes: Record<string, string> = { project: 'Projekt', local: 'Projekt · ez a gép', global: 'Globális', plugin: 'Bővítmény', managed: 'Felügyelt' }
const stateLabel: Record<string, string> = { configured: 'Bekapcsolva', disabled: 'Kikapcsolva', managed: 'Gazda által felügyelt', 'missing-env': 'Beállítást igényel', 'missing-command': 'Nincs telepítve', approval: 'Jóváhagyást igényel' }
const checkLabel: Record<string, string> = { available: 'Elérhető', 'agent-auth': 'Ellenőrizd a bejelentkezést az ágensben', timeout: 'Időtúllépés', unavailable: 'Nem érhető el' }

export default function McpPanel({ onClose }: { onClose: () => void }) {
  const [inventory, setInventory] = useState<Inventory | null>(null)
  const [client, setClient] = useState('all')
  const [scope, setScope] = useState('all')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const generation = useRef(0)
  const invalidate = useCallback(() => { generation.current++ }, [])
  const refresh = useCallback(async () => {
    const request = ++generation.current
    try { const result = await api<Inventory>('/mcp'); if (request === generation.current) { setInventory(result); setError('') } }
    catch (error) { if (request === generation.current) setError(error instanceof Error ? error.message : String(error)) }
  }, [])
  useEffect(() => {
    void Promise.resolve().then(refresh); const onFocus = () => { void refresh() }; window.addEventListener('focus', onFocus)
    const timer = window.setInterval(onFocus, 30000)
    return () => { invalidate(); window.removeEventListener('focus', onFocus); clearInterval(timer) }
  }, [refresh, invalidate])
  const check = async (server: Server) => {
    setBusy(value => new Set([...value, server.id])); setError('')
    try { await api('/mcp/check', { id: server.id }); await refresh() }
    catch (error) { setError(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(value => { const next = new Set(value); next.delete(server.id); return next }) }
  }
  const visible = (inventory?.servers || []).filter(server => (client === 'all' || server.client === client)
    && (scope === 'all' || (scope === 'project' ? ['project', 'local'].includes(server.scope) : server.scope === scope))
    && `${server.name} ${server.endpoint} ${server.plugin || ''}`.toLowerCase().includes(query.toLowerCase()))
  return <div className="files-panel mcp-panel"><header><h2>MCP kapcsolatok</h2><div>
    <button className="desk-icon" onClick={() => void refresh()} title="MCP-konfigurációk frissítése" aria-label="MCP-konfigurációk frissítése"><Icon name="refresh" size={15} /></button>
    <button className="desk-icon" onClick={onClose} aria-label="MCP bezárása"><Icon name="close" size={17} /></button>
  </div></header>
    <div className="mcp-summary"><strong>{inventory ? `${inventory.servers.filter(server => server.enabled).length} bekapcsolt kapcsolat` : 'Konfigurációk olvasása…'}</strong><p>Az ágenseid számára elérhető eszközök. Ellenőrizz egy szervert, hogy most válaszol-e.</p></div>
    <div className="mcp-filters"><label>Ágens<select aria-label="MCP szűrése ágens szerint" value={client} onChange={event => setClient(event.target.value)}><option value="all">Minden ágens</option>{Object.entries(clients).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label><label>Tárolás helye<select aria-label="MCP szűrése hatókör szerint" value={scope} onChange={event => setScope(event.target.value)}><option value="all">Minden hely</option><option value="project">Ez a projekt</option><option value="global">Globális</option><option value="plugin">Bővítmények</option></select></label></div>
    <div className="file-filter"><Icon name="search" size={14} /><input aria-label="MCP keresése" placeholder="Szerver keresése…" value={query} onChange={event => setQuery(event.target.value)} /></div>
    <div className="mcp-scroll">
      {error && <p className="desk-error-inline" role="alert">{error}</p>}
      {inventory?.problems.map(problem => <p key={problem.path} className="mcp-problem">{problem.message}<small>{problem.path}</small></p>)}
      {visible.map(server => <article className="mcp-server" key={server.id} data-mcp-id={server.id}>
        <div className="mcp-server-title"><span className="mcp-provider">{server.client === 'cursor' ? <Icon name="terminal" size={16} /> : <AgentLogo agent={server.client as AgentId} size={16} />}</span><h3>{server.name}</h3><span className={`mcp-state ${server.readiness}`}>{stateLabel[server.readiness] || server.readiness}</span></div>
        <p className="mcp-subtitle">{clients[server.client]}<span>·</span>{scopes[server.scope] || server.scope}<span>·</span>{server.transport === 'stdio' ? 'Helyi folyamat' : server.transport.toUpperCase()}</p>
        <p className="mcp-endpoint" title={server.endpoint || server.executable || ''}>{server.endpoint || server.executable}</p>
        {server.missingEnv.length > 0 && <p className="mcp-note">Add hozzá a .env fájlhoz: {server.missingEnv.join(', ')}</p>}
        {server.readiness === 'missing-command' && <p className="mcp-note">Telepítsd ezt a szervert erre a gépre.</p>}
        {server.readiness === 'approval' && <p className="mcp-note">Hagyd jóvá ezt a projekt-szervert Claude-ban.</p>}
        {server.plugin && <p className="mcp-note">{server.synced ? `${server.plugin.replace(/@synced$/, '')} biztosítja, szinkronizálva a claude.ai fiókodból.` : `${server.plugin} biztosítja.`}</p>}
        <div className="mcp-check"><span className={server.connection?.status === 'available' && !server.connection.stale ? 'available' : ''}>{busy.has(server.id) ? 'Ellenőrzés…' : server.connection ? `${server.connection.stale ? 'Utolsó ellenőrzés: ' : ''}${checkLabel[server.connection.status]}` : 'Kapcsolat nincs ellenőrizve'}{!busy.has(server.id) && server.connection?.toolCount != null && <small>{server.connection.toolCount}{server.connection.moreTools ? '+' : ''} eszköz</small>}</span>
          {server.canCheck && <button onClick={() => void check(server)} disabled={busy.has(server.id) || busy.size >= 2} aria-label={`${server.name} ellenőrzése (${clients[server.client]})`}>Ellenőrzés</button>}
        </div>
        {server.connection && <p className="mcp-check-time">Ellenőrizve: {new Date(server.connection.checkedAt).toLocaleString('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>}
        {server.connection?.status === 'agent-auth' && <p className="mcp-note">Ez az ellenőrzés nem tudja újrahasználni az ágens privát bejelentkezését. A hitelesített kapcsolat megtekintéséhez használd a /mcp parancsot abban az ágensben.</p>}
        {server.connection?.status === 'unavailable' && <p className="mcp-note">A szerver nem fejezte be az MCP-kézfogást. Lehet, hogy egy helyi kísérőappnak futnia kell.</p>}
        <details className="mcp-sources"><summary>Konfiguráció{server.sources.length > 1 ? ` · ${server.sources.length} hely` : ''}</summary>{server.sources.map(source => <div key={source.path}><span>{scopes[source.scope] || source.scope}{source.effective ? ' · hatályos forrás' : ' · alacsonyabb prioritás'}</span><code>{source.path}</code><button onClick={() => api('/reveal', { path: source.path }).catch(error => setError(String(error.message || error)))}>{fileManager} megnyitása <Icon name="external" size={12} /></button></div>)}{server.credentialNames.length > 0 && <p>A hitelesítő adatok rejtve vannak.</p>}</details>
      </article>)}
      {inventory && !visible.length && <p className="mcp-empty">Nincs ezeknek a szűrőknek megfelelő MCP-szerver.</p>}
      {inventory && (client === 'all' || client === 'claude') && (scope === 'all' || scope === 'global') && <p className="mcp-note mcp-connectors">A Claude Code claude.ai-csatlakozókat is betölthet (például Gmail vagy Notion) egy bejelentkezett Claude-fiókból. Ezek nem ezen a gépen tárolódnak, ezért itt nem szerepelnek; a megtekintésükhöz futtasd a /mcp parancsot egy Claude-beszélgetésben.</p>}
    </div>
    <footer className="mcp-footer"><p>A bekapcsolt azt jelenti: konfigurálva van. Az ellenőrzés saját ideiglenes kapcsolatot nyit; minden beszélgetés saját MCP-munkamenetet tart. Az asztali appok csatlakozóit a gazdájuk kezeli.</p><button onClick={() => { navigator.clipboard.writeText('/mcp').then(() => setCopied(true)).catch(error => setError(String(error.message || error))) }}>{copied ? '/mcp másolva' : '/mcp másolása az állapothoz'}</button></footer>
  </div>
}
