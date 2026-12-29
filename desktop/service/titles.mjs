export function englishTitle(value, fallback = 'New conversation') {
  const title = String(value || '').trim().replace(/\s+/g, ' ').slice(0, 100) || fallback;
  if (/[^\x20-\x7e\u2013\u2014\u00b7\u2018\u2019\u201c\u201d]/u.test(title)) {
    throw new Error('Használj angol beszélgetésnevet. Az üzenetek bármilyen nyelven lehetnek.');
  }
  return title;
}

export function groupLabel(value) {
  const label = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!label) return null;
  if (label.length > 60) throw new Error('A csoportnév legyen 60 karakternél rövidebb.');
  try { englishTitle(label); } catch { throw new Error('Használj angol csoportnevet. Az üzenetek bármilyen nyelven lehetnek.'); }
  return label;
}

export function restoredTitle(value, index) {
  if (/^(codex|claude|antigravity|agy|opencode|kimi)$/i.test(value || '')) return `Conversation ${index + 1}`;
  try { return englishTitle(value, `Conversation ${index + 1}`); }
  catch { return /голос/i.test(value || '') ? 'Mr. Mak voice' : `Conversation ${index + 1}`; }
}

export function taskTitle(value) {
  const title = englishTitle(value, '');
  if (!title || !/[a-z]/i.test(title) || /^untitled(?:[\s#_-]*\d+)?$/i.test(title) || /^(?:(?:new|untitled)\s+)?(?:conversation|chat|session|task|codex|claude|antigravity|agy|opencode|kimi)(?:[\s#_-]*\d+)?$/i.test(title)) {
    throw new Error('A beszélgetés megnyitása előtt válassz leíró angol feladatcímet, például „Dream Game Combat” vagy „Workspace Files”. Az általános címek, például „Conversation 1”, nem engedélyezettek a koordinátor által létrehozott beszélgetéseknél.');
  }
  return title;
}
