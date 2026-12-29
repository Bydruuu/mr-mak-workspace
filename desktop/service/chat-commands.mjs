import os from 'node:os';
import path from 'node:path';
import { readdir, readFile, stat } from 'node:fs/promises';

// Built-in commands each CLI ships. `terminal` marks commands that open a picker
// or dialog the Conversation view cannot draw, so the chat switches to Terminal.
const CLAUDE_BUILTINS = [
  ['add-dir', 'Munkakönyvtár hozzáadása'], ['agents', 'Alagentek kezelése', true], ['clear', 'Beszélgetési előzmények törlése'],
  ['compact', 'Beszélgetés összefoglalása a kontextus felszabadításához'], ['config', 'Beállítások megnyitása', true], ['context', 'Kontextushasználat megjelenítése'],
  ['cost', 'Munkamenet költsége és csomaghasználat', true], ['doctor', 'Claude Code telepítés ellenőrzése', true], ['export', 'Beszélgetés exportálása', true],
  ['help', 'Súgó megjelenítése', true], ['hooks', 'Hookok kezelése', true], ['init', 'CLAUDE.md létrehozása ehhez a projekthez'],
  ['login', 'Bejelentkezés', true], ['logout', 'Kijelentkezés', true], ['mcp', 'MCP-szerverek kezelése', true], ['memory', 'Memóriafájlok szerkesztése', true],
  ['model', 'Modell kiválasztása', true], ['output-style', 'Kimeneti stílus kiválasztása', true], ['permissions', 'Eszközengedélyek kezelése', true],
  ['plugin', 'Bővítmények kezelése', true], ['release-notes', 'Kiadási megjegyzések megjelenítése'], ['resume', 'Másik beszélgetés folytatása', true],
  ['review', 'Pull request átnézése'], ['rewind', 'Beszélgetés vagy kód visszatekerése', true], ['security-review', 'Függő változtatások biztonsági átnézése'],
  ['status', 'Fiók és rendszer állapotának megjelenítése', true], ['statusline', 'Állapotsor beállítása'], ['todos', 'Aktuális teendőlista megjelenítése'],
  ['usage', 'Csomaghasználati limitek megjelenítése', true], ['vim', 'Vim szerkesztési mód váltása'],
];
// Checked against Codex 0.163. Commands that start another thread in the same
// terminal (/fork, /side, /clear) are left out; /new and /resume remain.
const CODEX_BUILTINS = [
  ['agents', 'Agent parancsközpont megnyitása', true], ['compact', 'Beszélgetés összefoglalása a kontextus felszabadításához'],
  ['config', 'Codex beállítások', true], ['copy', 'Utolsó válasz vagy egy részének másolása', true],
  ['diff', 'Git diff megjelenítése, a nem követett fájlokkal együtt', true], ['export', 'Beszélgetés exportálása Markdownként'],
  ['fast', 'Gyorsabb válaszok váltása nagyobb használattal'], ['feedback', 'Visszajelzés küldése a Codex csapatának', true],
  ['goal', 'Hosszú feladat céljának beállítása vagy megtekintése'], ['init', 'AGENTS.md létrehozása ehhez a projekthez'],
  ['logout', 'Kijelentkezés a Codexből', true], ['mcp', 'Beállított MCP-eszközök listázása'], ['mention', 'Fájl megemlítése', true],
  ['model', 'Modell és gondolkodási erősség kiválasztása', true], ['new', 'Új beszélgetés indítása'],
  ['permissions', 'Annak kiválasztása, mit tehet a Codex', true], ['plan', 'Váltás tervezési módba'],
  ['recap', 'Beszélgetés összefoglalása most'], ['rename', 'Aktuális szál átnevezése'],
  ['resume', 'Másik beszélgetés folytatása', true], ['review', 'Aktuális változtatások átnézése', true],
  ['skills', 'Codex által használt készségek kiválasztása', true], ['status', 'Munkamenet beállításai és tokenhasználat'],
];
const ANTIGRAVITY_BUILTINS = [
  ['clear', 'Beszélgetési előzmények törlése'], ['compact', 'Beszélgetés összefoglalása a kontextus felszabadításához'],
  ['goal', 'Hosszú feladat futtatása a cél eléréséig'], ['plan', 'Lépésenkénti tervezés végrehajtás előtt'],
  ['model', 'Modell kiválasztása'], ['effort', 'Gondolkodási erősség beállítása'],
  ['skills', 'Elérhető készségek listázása és kiválasztása', true], ['mcp', 'MCP-szerverek kezelése', true],
  ['agents', 'Alagentek kezelése', true], ['browser', 'Böngészőautomatizálás és tesztelés'],
  ['learn', 'Viselkedés megőrzése későbbi feladatokhoz'], ['boost', 'Mély gondolkodás és alapos ellenőrzés'],
  ['help', 'Súgó megjelenítése', true], ['exit', 'Kilépés a CLI munkamenetből', true],
];

// A single frontmatter value, including a folded or literal block (`description: >`).
function field(text, name) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1].match(new RegExp(`^${name}:[ \\t]*(.*)((?:\\r?\\n[ \\t]+.*)*)`, 'm'));
  if (!match) return '';
  const value = /^[>|][+-]?$/.test(match[1].trim()) ? match[2] : `${match[1]}${match[2]}`;
  return value.replace(/\s+/g, ' ').trim().replace(/^(['"])(.*)\1$/, '$2');
}
const isDirectory = async folder => (await stat(folder).catch(() => null))?.isDirectory() || false;
const summary = text => field(text, 'description') || text.replace(/^---[\s\S]*?\n---/, '').split(/\r?\n/).map(line => line.trim()).find(line => line && !line.startsWith('#')) || '';

// One skill per `<root>/<folder>/SKILL.md`; the frontmatter name wins over the folder.
async function skills(root, prefix = '') {
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  return (await Promise.all(entries.filter(entry => entry.isDirectory()).map(async entry => {
    const text = await readFile(path.join(root, entry.name, 'SKILL.md'), 'utf8').catch(() => null);
    return text === null ? null : { name: prefix + (field(text, 'name') || entry.name), description: summary(text) };
  }))).filter(Boolean);
}
async function markdownCommands(root, prefix = '') {
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  return Promise.all(entries.filter(entry => entry.isFile() && entry.name.endsWith('.md')).map(async entry => {
    const text = await readFile(path.join(root, entry.name), 'utf8').catch(() => '');
    return { name: prefix + entry.name.slice(0, -3), description: summary(text) };
  }));
}
// The chat folder and its parents up to the repository root, nearest first.
async function projectFolders(cwd) {
  const folders = [];
  for (let folder = path.resolve(cwd); ; folder = path.dirname(folder)) {
    folders.push(folder);
    if (await stat(path.join(folder, '.git')).catch(() => null) || path.dirname(folder) === folder) return folders;
  }
}
async function claudePlugins(claudeHome) {
  const installed = JSON.parse(await readFile(path.join(claudeHome, 'plugins', 'installed_plugins.json'), 'utf8').catch(() => '{}')).plugins || {};
  const enabled = JSON.parse(await readFile(path.join(claudeHome, 'settings.json'), 'utf8').catch(() => '{}')).enabledPlugins || {};
  const found = [];
  for (const [id, installs] of Object.entries(installed)) {
    const folder = Array.isArray(installs) ? installs[0]?.installPath : null;
    if (enabled[id] !== true || typeof folder !== 'string') continue;
    const prefix = `${id.split('@')[0]}:`;
    found.push(...await skills(path.join(folder, 'skills'), prefix), ...await markdownCommands(path.join(folder, 'commands'), prefix));
  }
  return found;
}

// Commands and skills the chat's CLI accepts in its prompt, for Conversation autocomplete.
export async function chatCommands(agent, cwd, { home = os.homedir(), env = process.env } = {}) {
  const items = [], seen = new Set();
  const add = (trigger, source, list) => {
    for (const item of list) {
      const key = `${trigger}${item.name}`.toLowerCase();
      if (!item.name || seen.has(key)) continue;
      seen.add(key); items.push({ trigger, name: item.name, description: item.description.slice(0, 200), source, ...(item.terminal ? { terminal: true } : {}) });
    }
  };
  const builtins = list => list.map(([name, description, terminal = false]) => ({ name, description, terminal }));
  const folders = cwd && await isDirectory(cwd) ? await projectFolders(cwd) : [];
  if (agent === 'claude') {
    const claudeHome = env.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
    add('/', 'built-in', builtins(CLAUDE_BUILTINS));
    for (const folder of folders) { add('/', 'project', await markdownCommands(path.join(folder, '.claude', 'commands'))); add('/', 'project', await skills(path.join(folder, '.claude', 'skills'))); }
    add('/', 'user', await markdownCommands(path.join(claudeHome, 'commands')));
    add('/', 'user', await skills(path.join(claudeHome, 'skills')));
    add('/', 'plugin', await claudePlugins(claudeHome));
  } else if (agent === 'codex') {
    const codexHome = env.CODEX_HOME || path.join(home, '.codex');
    add('/', 'built-in', builtins(CODEX_BUILTINS));
    add('/', 'user', await markdownCommands(path.join(codexHome, 'prompts'), 'prompts:'));
    for (const folder of folders) add('$', 'project', await skills(path.join(folder, '.agents', 'skills')));
    add('$', 'user', await skills(path.join(home, '.agents', 'skills')));
    add('$', 'user', await skills(path.join(codexHome, 'skills')));
  } else if (agent === 'antigravity') {
    add('/', 'built-in', builtins(ANTIGRAVITY_BUILTINS));
    for (const folder of folders) add('/', 'project', await skills(path.join(folder, '.agents', 'skills')));
    add('/', 'user', await skills(path.join(home, '.agents', 'skills')));
    add('/', 'user', await skills(path.join(home, '.gemini', 'antigravity-cli', 'builtin', 'skills')));
  }
  return { commands: items };
}
