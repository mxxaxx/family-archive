/* Shared base: languages, server, data, routing, dialogs. Every other file builds on window.FA. */
(() => {
const FA = window.FA = {};

/* ---------- languages ---------- */
FA.lang = 'en';
const dict = {en: {}, de: {}};
/* Each file registers its own strings: FA.strings({'person.add': ['Add', 'Hinzufügen']}) */
FA.strings = map => { for (const k in map) [dict.en[k], dict.de[k]] = map[k]; };
/* t('key', {n: 3}) fills {n}. For plurals give keys 'x.one' and 'x.many' and call FA.tn('x', n). */
FA.t = (key, vars = {}) => (dict[FA.lang][key] ?? dict.en[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
FA.tn = (key, n, vars = {}) => FA.t(key + (n === 1 ? '.one' : '.many'), {n, ...vars});
/* Texts from old backups may be {en, de}; whatever the person types is a plain string. */
FA.tx = v => v == null ? '' : typeof v === 'object' ? v[FA.lang] ?? v.en ?? '' : String(v);
/* After a form edit: keep the bilingual original if its text was not changed. */
FA.keepTx = (old, text) => FA.tx(old) === text ? old : text;
FA.esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

FA.strings({
  'nav.tree': ['Family tree', 'Stammbaum'], 'nav.media': ['All media', 'Alle Medien'],
  'menu': ['Menu', 'Menü'], 'close': ['Close', 'Schließen'], 'cancel': ['Cancel', 'Abbrechen'], 'save': ['Save', 'Speichern'],
  'delete': ['Delete', 'Löschen'], 'edit': ['Edit', 'Bearbeiten'], 'undo': ['Undo', 'Rückgängig'], 'add': ['Add', 'Hinzufügen'],
  'unnamed': ['Unnamed', 'Ohne Namen'], 'archive.default': ['Family archive', 'Familienarchiv'],
  'menu.rename': ['Rename the family', 'Familie umbenennen'], 'archive.name': ['Name of the family', 'Name der Familie'],
  'menu.clear': ['Empty the archive', 'Archiv leeren'],
  'menu.clear.sub': ['People, photos, videos and documents', 'Personen, Fotos, Videos und Dokumente'],
  'clear.text': ['This removes {people} and {files} for everyone in the family. Save a backup first if you may want them again.',
    'Damit verschwinden {people} und {files} für alle in der Familie. Speichere vorher eine Sicherung, falls du sie noch einmal brauchst.'],
  'n.people.one': ['1 person', '1 Person'], 'n.people.many': ['{n} people', '{n} Personen'], 'n.files.one': ['1 file', '1 Datei'], 'n.files.many': ['{n} files', '{n} Dateien'],
  'cleared': ['The archive is empty now', 'Das Archiv ist jetzt leer'], 'renamed': ['Name changed', 'Name geändert'],
  'used': ['Files in this archive: {size}', 'Dateien in diesem Archiv: {size}'],
  'space': ['Space used: {used} of {max}', 'Belegter Speicher: {used} von {max}'],
  'err.offline': ['Not saved: there is no connection to the archive. Check your internet connection and try again.', 'Nicht gespeichert: Es gibt keine Verbindung zum Archiv. Prüfe deine Internetverbindung und versuch es noch einmal.'],
  'err.too_large': ['Not saved: the file is too large. Files can be up to {max}.', 'Nicht gespeichert: Die Datei ist zu groß. Erlaubt sind höchstens {max}.'],
  'err.quota': ['Not saved: there is no free space left for this family. Delete large videos and photos you no longer need. The space is free again about an hour later.', 'Nicht gespeichert: Für diese Familie ist kein Speicherplatz mehr frei. Lösche große Videos und Fotos, die du nicht mehr brauchst. Etwa eine Stunde später ist der Platz wieder frei.'],
  'err.forbidden': ['Not saved: you are no longer allowed to change this archive. Ask the person who created the family.', 'Nicht gespeichert: Du darfst dieses Archiv nicht mehr ändern. Frag die Person, die die Familie angelegt hat.'],
  'err.changed': ['Not saved: someone else changed this at the same time. Look at it again and repeat your change.', 'Nicht gespeichert: Jemand anderes hat das gerade geändert. Sieh es dir noch einmal an und wiederhole deine Änderung.'],
  'err.not_found': ['You no longer have access to this family.', 'Du hast keinen Zugriff mehr auf diese Familie.'],
  'err.signed_out': ['Not saved: you were signed out. Sign in and try again.', 'Nicht gespeichert: Du wurdest abgemeldet. Melde dich an und versuch es noch einmal.'],
  'err.slow_down': ['Too many tries. Wait a moment and try again.', 'Zu viele Versuche. Warte einen Moment und versuch es noch einmal.'],
  'err.closed': ['Not saved: you left the archive before the upload was finished.', 'Nicht gespeichert: Du hast das Archiv verlassen, bevor alles hochgeladen war.'],
  'err.other': ['Not saved: something went wrong. Try again.', 'Nicht gespeichert: Etwas ist schiefgegangen. Versuch es noch einmal.'],
  'err.load': ['The archive could not be loaded. Check your internet connection and try again.', 'Das Archiv ließ sich nicht laden. Prüfe deine Internetverbindung und versuch es noch einmal.'],
  'offline': ['No connection. You may not see the latest changes.', 'Keine Verbindung. Neue Änderungen erscheinen hier vielleicht noch nicht.'], 'retry': ['Try again', 'Noch einmal versuchen'],
  'role.now.viewer': ['You can now only look at this archive.', 'Du kannst dieses Archiv jetzt nur noch ansehen.'], 'role.now.editor': ['You can now change this archive.', 'Du kannst dieses Archiv jetzt bearbeiten.'],
  'role.now.admin': ['You are now an admin: you can also invite people and answer requests.', 'Du bist jetzt Admin: Du kannst auch Leute einladen und Anfragen beantworten.'],
  'badge.one': ['1 waiting for an answer', '1 wartet auf Antwort'], 'badge.many': ['{n} waiting for an answer', '{n} warten auf Antwort'],
  'role.now.creator': ['This family is now yours to manage.', 'Du verwaltest diese Familie jetzt.'],
  'born.in': ['born {year}', 'geb. {year}'], 'died.in': ['died {year}', 'gest. {year}'],
});

/* ---------- data ----------
 state = {
   version: 1, name: the family's name (changed only by renaming the family),
   people:   {id: {id, first, last, birthName, born, died, birthplace, bio, education: [entry], career: [entry], portrait: itemId|null}}
             entry: {id, what, where, from, to, notes}, in any order; ids are unique within the person
             text fields are strings or {en,de}; born/died are free text such as "1921", "14.03.1948", "ca. 1890"
   families: {id: {id, partners: [0 to 2 person ids], children: [person ids, in birth order]}}
             a person is a child in at most one family, and a partner in any number of families
   items:    {id: {id, kind: 'photo'|'video'|'document', title, date, notes, people: [person ids],
              name: file name, type: MIME, size: bytes, added: ISO time,
              thumb: true if there is a preview file under id+'-thumb', ratio: width / height, if known}}
 }
 The server keeps the state, Supabase Storage the files (docs/architecture.md). It refuses unknown fields and links to missing records. */
const empty = () => ({version: 1, name: '', people: {}, families: {}, items: {}});
FA.state = empty();
const copy = o => JSON.parse(JSON.stringify(o)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), PARTS = ['people', 'families', 'items'];
FA.LONG = 50000; FA.SHORT = 500; FA.ENTRY_NOTES = 5000; FA.ENTRIES = 50; /* the most that the server accepts */
FA.LISTS = ['education', 'career'];
FA.id = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const list = o => Object.values(o);

FA.person = id => FA.state.people[id];
FA.fullName = p => p ? [FA.tx(p.first), FA.tx(p.last)].filter(Boolean).join(' ') || FA.t('unnamed') : '';
FA.year = s => (FA.tx(s).match(/\d{4}/) || [''])[0];
/* "1921–1994", "born 1978", "died 1994" or "" */
FA.years = p => { const b = FA.year(p.born), d = FA.year(p.died);
  return b && d ? `${b}–${d}` : b ? FA.t('born.in', {year: b}) : d ? FA.t('died.in', {year: d}) : ''; };
FA.parentFamily = id => list(FA.state.families).find(f => f.children.includes(id));
FA.partnerFamilies = id => list(FA.state.families).filter(f => f.partners.includes(id));
const uniq = a => [...new Set(a)];
FA.parents = id => FA.parentFamily(id)?.partners.slice() ?? [];
FA.partners = id => uniq(FA.partnerFamilies(id).flatMap(f => f.partners).filter(x => x !== id));
FA.children = id => uniq(FA.partnerFamilies(id).flatMap(f => f.children));
FA.siblings = id => (FA.parentFamily(id)?.children ?? []).filter(x => x !== id);
FA.halfSiblings = id => uniq(FA.parents(id).flatMap(FA.children)).filter(x => x !== id && !FA.siblings(id).includes(x));
const walk = (id, next, seen = new Set()) => { for (const n of next(id)) if (!seen.has(n)) { seen.add(n); walk(n, next, seen); } return seen; };
FA.ancestors = id => walk(id, FA.parents);       /* Set, without the person */
FA.descendants = id => walk(id, FA.children);
FA.itemsOf = (personId, kind) => list(FA.state.items).filter(i => (!personId || i.people.includes(personId)) && (!kind || i.kind === kind))
  .sort((a, b) => (FA.year(a.date) || '9999').localeCompare(FA.year(b.date) || '9999') || (a.added || '').localeCompare(b.added || ''));

/* ---------- server ---------- */
const fail = (code, status = 0, data = null) => Object.assign(new Error(code), {code, status, data});
/* The session: a random token, sent with every request and shared by all tabs. */
const TOKEN = 'family-archive-token', LINKS = 'family-archive-links'; let memory = '';
const token = () => { try { return localStorage.getItem(TOKEN) || memory; } catch { return memory; } };
function setToken(v) { memory = v; forgetLinks(); try { v ? localStorage.setItem(TOKEN, v) : localStorage.removeItem(TOKEN); } catch {} }
/* FA.api('POST', '/families', {name}) resolves to the answer (null if there is none) and throws an Error with .code, .status and .data. */
FA.api = async (method, path, body) => {
  path = path.replace(/^\/api(?=\/)/, ''); const mine = token(); let r, data = null;
  try {
    r = await fetch(FA_CONFIG.api + path, {method, cache: 'no-store', signal: AbortSignal.timeout?.(60000), headers: {...(mine ? {Authorization: 'Bearer ' + mine} : {}), ...(method === 'GET' ? {} : {'Content-Type': 'application/json'})}, ...(method === 'GET' ? {} : {body: JSON.stringify(body ?? {})})});
    if (r.status !== 204) data = JSON.parse(await r.text() || 'null');
  } catch (e) { if (!r || !(e instanceof SyntaxError)) throw fail('offline'); if (r.ok) throw fail('server', r.status); }
  if (r.ok) { if (data?.token && /^\/(signup|login|reset|me\/password)$/.test(path)) setToken(data.token); else if (path === '/logout' || (method === 'DELETE' && path === '/me')) setToken(''); return data; }
  /* Another tab may have signed in again or changed the password meanwhile */
  if (data?.error === 'signed_out') { if (token() && token() !== mine) return FA.api(method, path, body); setToken(''); signedOut(); }
  throw fail(data?.error || 'server', r.status, data);
};
const nobody = () => ({user: null, families: [], offers: [], requests: [], config: FA.me?.config ?? {}});
FA.me = nobody(); FA.family = null;
/* An answer that was overtaken by a newer one is dropped. */
let asks = 0, applied = 0, meAt = 0;
FA.loadMe = async () => { const mine = token(), n = ++asks, me = await FA.api('GET', '/me'); if (n < applied) return FA.me; applied = n; meAt = Date.now(); FA.me = me; if (!FA.me.user && mine === token()) setToken(''); return FA.me; };
/* Each role can do everything that the ones before it can: viewer, editor, admin, creator */
FA.canEdit = () => ['editor', 'admin', 'creator'].includes(FA.family?.role); FA.isAdmin = () => ['admin', 'creator'].includes(FA.family?.role); FA.isCreator = () => FA.family?.role === 'creator';
function signedOut() { if (!FA.me.user && !FA.family) return; FA.me = nobody(); FA.closeFamily(); FA.signedOut?.(); applyRoute(); }
/* What to tell the person about an error of FA.change or FA.api. */
FA.errorText = e => FA.t(dict.en['err.' + e.code] ? 'err.' + e.code : 'err.other', {max: FA.size(FA.me.config.maxFile || 0)});

/* ---------- the open family ---------- */
const LAST = 'family-archive-last'; let rev = 0, timer = 0, polling = false, queue = Promise.resolve();
const base = fam => '/families/' + fam.id;
/* Reads the newest state. Resolves true if anything is different from before. */
async function pull(fam, always, quiet) {
  const a = await FA.api('GET', `${base(fam)}/state${always ? '' : `?since=${rev}&role=${fam.role}${fam.pending === undefined ? '' : '&pending=' + fam.pending}`}`);
  if (FA.family !== fam) throw fail('closed'); if (!a) return false;
  rev = a.rev; FA.state = {...empty(), ...a.state}; for (const p of list(FA.state.people)) for (const k of FA.LISTS) p[k] ??= []; /* stored before there were lists */ fam.name = FA.tx(a.state.name);
  const f = FA.me.families.find(f => f.id === fam.id); if (f) Object.assign(f, {name: fam.name, role: a.role}); FA.setPending(a.pending, fam);
  if (fam.role && a.role !== fam.role && !quiet) FA.toast(FA.t('role.now.' + a.role)); fam.role = a.role; return true;
}
/* How many people ask to join the family; undefined for those who do not decide about it */
FA.setPending = (n, fam = FA.family) => { if (!fam) return; fam.pending = n; const f = FA.me.families.find(f => f.id === fam.id); if (f) f.pending = n; menuButton(); };
/* Opens a family and shows it. Resolves false if that is not possible (the person has been told). */
FA.openFamily = async id => {
  if (FA.family?.id !== id) FA.closeFamily();
  const fam = FA.family = {id, name: '', role: ''}; opening = true;
  try { await pull(fam, true); }
  catch (e) { if (FA.family !== fam) return false; opening = false; FA.closeFamily(); console.warn(e);
    if (e.code === 'not_found') { forget(id); FA.toast(FA.errorText(e)); } else FA.toast(FA.t('err.load')); FA.go('families'); return false; }
  opening = false; try { localStorage.setItem(LAST, id); } catch {}
  clearInterval(timer); timer = setInterval(() => poll(), 30000); connection(true);
  const h = location.hash.slice(1); if (h === 'media' || (h.startsWith('person-') && FA.person(h.slice(7)))) applyRoute(); else FA.go('tree'); return true;
};
let opening = false;
FA.closeFamily = () => { opening = false; clearInterval(timer); FA.family = null; FA.state = empty(); rev = 0; for (const x of uploads) x.abort(); connection(true); toasts.replaceChildren();
  for (const d of document.querySelectorAll('dialog[open]')) d.close(); };
const forget = id => { try { if (localStorage.getItem(LAST) === id) localStorage.removeItem(LAST); } catch {} };
/* Where to go after signing in: the last or only family, else the list. */
FA.home = async () => { let last; try { last = localStorage.getItem(LAST); } catch {}
  const all = FA.me.families, f = all.find(f => f.id === last) || (all.length === 1 && all[0]); if (f) return FA.openFamily(f.id); FA.go(FA.me.user ? 'families' : 'welcome'); };
/* Removed from the family, or the family is gone */
async function lostAccess(fam) { if (FA.family !== fam) return; forget(fam.id); forgetLinks(); FA.closeFamily(); await FA.loadMe().catch(() => {}); FA.go('families'); FA.toast(FA.t('err.not_found')); }
const connection = ok => { document.getElementById('offline').hidden = ok; };
/* Looks for changes made by others. Runs in the same queue as changes, so never in the middle of one. */
function poll(quiet) {
  const fam = FA.family; if (!fam?.role || polling || document.hidden) return; polling = true;
  queue = queue.then(async () => { try { if (FA.family !== fam) return; if (await pull(fam, false, quiet) && FA.route.view !== 'page') FA.render(); connection(true);
      if (Date.now() - meAt > 120000) { await FA.loadMe(); menuButton(); } /* offers from other families */ }
    catch (e) { if (e.code === 'not_found') await lostAccess(fam); else if (e.code === 'offline') connection(FA.family !== fam); else if (e.code !== 'closed') console.warn(e); }
    finally { polling = false; } });
}
for (const type of ['focus', 'online', 'visibilitychange']) (type === 'visibilitychange' ? document : window).addEventListener(type, () => poll());

/* ---------- uploads ---------- */
const uploads = new Set(); let saving = 0;
addEventListener('beforeunload', e => { if (uploads.size || saving) { e.preventDefault(); e.returnValue = ''; } });
/* Straight to Supabase Storage, at an address that is valid for this one file */
const put = (url, blob, onsent, signal) => new Promise((ok, no) => {
  const x = new XMLHttpRequest(), stop = () => x.abort(), done = fn => { uploads.delete(x); signal?.removeEventListener('abort', stop); fn(); };
  x.open('PUT', url); x.setRequestHeader('Content-Type', blob.type || 'application/octet-stream'); x.setRequestHeader('Cache-Control', 'max-age=31536000'); x.upload.onprogress = e => onsent(e.loaded);
  x.onload = () => done(() => { let data = null; try { data = JSON.parse(x.responseText); } catch {} const code = Number(data?.statusCode) || x.status;
    x.status < 300 || code === 409 ? ok() : no(fail(code === 413 ? 'too_large' : 'server', code, data)); }); /* 409: it is there already */
  x.onerror = () => done(() => no(fail('offline'))); x.onabort = () => done(() => no(fail(signal?.aborted ? 'stopped' : 'closed')));
  signal?.addEventListener('abort', stop); uploads.add(x); x.send(blob);
});
/* One file after the other. onprogress(share from 0 to 1, number of the file, number of files) */
async function send(fam, files, onprogress, signal) {
  const all = Object.entries(files), total = all.reduce((n, [, b]) => n + b.size, 0) || 1; let sent = 0, urls = {};
  if (FA.me.config.maxFile && all.some(([, b]) => b.size > FA.me.config.maxFile)) throw fail('too_large');
  for (const [n, [id, blob]] of all.entries()) {
    const check = () => { if (signal?.aborted) throw fail('stopped'); if (FA.family !== fam) throw fail('closed'); }; check();
    /* Addresses for the next few files. They last two hours. */
    if (n % 20 === 0) { ({urls} = await FA.api('POST', base(fam) + '/uploads', {files: all.slice(n, n + 20).map(([id, b]) => ({id, size: b.size, type: b.type}))})); check(); }
    const step = m => onprogress?.(Math.min(1, (sent + m) / total), n, all.length); step(0);
    if (urls[id]) await put(urls[id], blob, step, signal); sent += blob.size;
  }
}

/* ---------- changes ---------- */
/* The same as revert, for the entries in one person's education or career */
function revertEntries(was, then, cur) {
  const find = (a, e) => a.find(x => x.id === e.id), out = cur.filter(e => find(was, e) || !find(then, e));
  for (const [i, w] of was.entries()) { const n = find(then, w), at = out.findIndex(e => e.id === w.id);
    if (!n && at < 0) out.splice(i, 0, w); else if (n && at >= 0) { const e = out[at] = {...out[at]}; for (const k in w) if (!same(w[k], n[k])) e[k] = w[k]; } }
  return out;
}
/* Undo puts back only the records that the undone change touched, so that anything added since stays. */
function revert(before, after) {
  const now = FA.state;
  for (const k of PARTS) for (const id of new Set([...Object.keys(before[k]), ...Object.keys(after[k])])) {
    const was = before[k][id], then = after[k][id], cur = now[k][id]; if (same(was, then)) continue;
    if (!was) delete now[k][id]; else if (!then) now[k][id] = was;
    else if (cur) for (const f of new Set([...Object.keys(was), ...Object.keys(then)])) if (!same(was[f], then[f])) cur[f] = FA.LISTS.includes(f) ? revertEntries(was[f] ?? [], then[f] ?? [], cur[f] ?? []) : Array.isArray(was[f])
      ? [...was[f].filter(x => !then[f].includes(x) || cur[f].includes(x)), ...cur[f].filter(x => !was[f].includes(x) && !then[f].includes(x))] : was[f];
  }
  /* Links that no longer fit what was changed meanwhile: people deleted since, a third partner, a second set of parents. */
  const known = a => a.filter(x => now.people[x]), child = new Map();
  for (const i of list(now.items)) i.people = known(i.people);
  for (const p of list(now.people)) if (!now.items[p.portrait]) p.portrait = null;
  for (const f of list(now.families)) {
    f.partners = known(f.partners).slice(0, 2); f.children = known(f.children);
    const shared = f.children.map(c => child.get(c)).find(o => o && new Set([...o.partners, ...f.partners]).size < 3);
    if (shared) { shared.partners = uniq([...shared.partners, ...f.partners]); shared.children = uniq([...shared.children, ...f.children]); delete now.families[f.id]; }
    f.children = f.children.filter(c => !child.has(c)); for (const c of f.children) child.set(c, shared || f);
    if (!shared && f.partners.length + f.children.length < 2) delete now.families[f.id];
  }
}
/* {put, del} for the server, or null if nothing is different */
function diff(old, now) {
  const d = {put: {}, del: {}}; let n = 0;
  for (const k of PARTS) { d.put[k] = {}; d.del[k] = Object.keys(old[k]).filter(id => !now[k][id]); n += d.del[k].length;
    for (const id in now[k]) if (!same(old[k][id], now[k][id])) { d.put[k][id] = now[k][id]; n++; } }
  return n ? d : null;
}
/* The same whatever the order of the fields */
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort((a, b) => a[0] < b[0] ? -1 : 1)) : x);
const contains = (s, d) => PARTS.every(k => d.del[k].every(id => !s[k][id]) && Object.entries(d.put[k]).every(([id, r]) => canon(s[k][id]) === canon(r)));
/* Runs fn on a copy, so that records held by open forms keep their old contents, and sends what is different.
   If someone else was faster: fetch the new state, run fn on that, send again. */
async function commit(fam, fn) {
  for (let tries = 0; ; tries++) {
    const old = FA.state, back = () => { if (FA.family === fam) FA.state = old; }; let d;
    try { FA.state = copy(old); fn(FA.state); FA.state = copy(FA.state); d = diff(old, FA.state); }
    catch (e) { back(); throw Object.assign(e, {code: e.code || 'changed'}); } /* what fn needs is no longer there */
    if (!d) { FA.state = old; return null; }
    try { const a = await FA.api('POST', base(fam) + '/changes', {base: rev, ...d}); if (FA.family === fam) rev = a.rev; return {before: old, after: copy(FA.state)}; }
    catch (e) {
      back(); if (FA.family !== fam) throw fail('closed');
      /* No answer does not mean that nothing arrived: look before saying so. */
      if (e.code === 'offline') { try { await pull(fam, true); } catch { throw e; } if (contains(FA.state, d)) return {before: old, after: copy(FA.state)}; }
      else if (e.code === 'conflict' && tries < 5) { if (tries) await new Promise(ok => setTimeout(ok, Math.random() * 150 * tries)); await pull(fam, true); }
      else throw e.code === 'conflict' || (e.code === 'invalid' && tries) ? fail('changed') : e;
    }
  }
}
FA.gone = () => { throw fail('changed'); };
/* The one way to change anything:
     await FA.change(s => { s.people[id].first = 'Emma'; }, {files: {[itemId]: blob, [itemId + '-thumb']: jpegBlob}, undo: 'Person deleted'})
   Uploads the files, runs fn on the state, saves, redraws every view. Resolves true if saved, false if not (then nothing
   has changed and the person has been told; the text is in FA.failed). fn may run again on newer data if someone else saved
   at the same time: it must look everything up by id, and call FA.gone() if what it needs is no longer there.
   undo: message of a toast with an Undo button. onprogress(share, n, all) while uploading. signal: stops the upload. */
FA.change = async (fn, {files = {}, undo, onprogress, signal} = {}) => {
  const fam = FA.family, told = e => { if (e.code === 'stopped') return false; console.warn(e); FA.failed = FA.errorText(e); FA.toast(FA.failed); return false; };
  FA.failed = ''; if (!fam) return false; if (!FA.canEdit()) return told(fail('forbidden'));
  saving++;
  try { await send(fam, files, onprogress, signal); } catch (e) { saving--; if (e.code === 'not_found') { await lostAccess(fam); return false; } if (e.code === 'forbidden') poll(true); return told(e); }
  const run = queue.then(async () => {
    let done; try { if (FA.family !== fam) throw fail('closed'); done = await commit(fam, fn); }
    catch (e) { if (e.code === 'not_found') { await lostAccess(fam); return false; } if (FA.family === fam) FA.render(); if (e.code === 'forbidden') setTimeout(poll, 0, true); return told(e); }
    if (FA.family !== fam) return false; FA.render(); connection(true);
    if (undo && done) FA.toast(undo, {label: FA.t('undo'), run: () => FA.family?.id === fam.id && FA.change(() => revert(copy(done.before), copy(done.after)))});
    return true;
  }).finally(() => { saving--; });
  queue = run.catch(console.error); return run;
};

/* ---------- files ---------- */
/* Signed addresses, valid for some hours. Many are asked for at once. They are kept while the tab is open, reloading included,
   because the browser finds a picture in its cache only under the same address. */
const links = new Map(); let asked = null;
try { for (const [k, v] of JSON.parse(sessionStorage.getItem(LINKS) || '[]')) links.set(k, v); } catch {}
function forgetLinks() { links.clear(); try { sessionStorage.removeItem(LINKS); } catch {} }
async function askLinks(fam, ids) {
  for (let i = 0; i < ids.length; i += 200) { const {urls, seconds} = await FA.api('POST', base(fam) + '/urls', {ids: ids.slice(i, i + 200)}), until = Date.now() + Math.max(0, seconds - 1800) * 1000;
    if (FA.family === fam) for (const id in urls) links.set(fam.id + '/' + id, {url: urls[id], until}); }
  try { const now = Date.now(); sessionStorage.setItem(LINKS, JSON.stringify([...links].filter(([, v]) => v.until > now))); } catch {}
}
/* '' if there is no such file. Throws if the server cannot be asked. fresh: the known address did not work. */
async function link(item, thumb, fresh) {
  const fam = FA.family, id = item.id + (thumb && item.thumb ? '-thumb' : ''), key = fam?.id + '/' + id; if (!fam) return '';
  if (fresh) links.delete(key); const known = links.get(key); if (known?.until > Date.now()) return known.url;
  if (asked?.fam !== fam) { const ask = asked = {fam, ids: new Set()}; ask.done = new Promise(ok => setTimeout(ok, 10)).then(() => { if (asked === ask) asked = null; return askLinks(fam, [...ask.ids]); }); }
  asked.ids.add(id); await asked.done; return links.get(key)?.url ?? '';
}
/* Resolves to the address of an item's file, or of its preview if there is one; '' if there is none. */
FA.url = (item, thumb, fresh) => link(item, thumb, fresh).catch(e => { console.warn(e); return ''; });
/* Shows the file in an <img>, <video> or <audio>. If it does not load, tries once more with a new address, then calls onfail. */
FA.show = (node, item, thumb, onfail) => {
  let tries = 0; const go = async fresh => { const u = await FA.url(item, thumb, fresh), at = node.currentTime; if (!u) return onfail?.(); node.src = u; if (at) node.currentTime = at; };
  node.addEventListener('error', () => { if (tries++) onfail?.(); else go(true); }); go();
};
/* The contents as a Blob, or null if the file is missing. max: only so many bytes from the beginning. */
FA.file = async (item, thumb, max) => {
  const get = async fresh => { const u = await link(item, thumb, fresh); if (!u) return null;
    return fetch(u, max && item.size > max ? {headers: {Range: `bytes=0-${max - 1}`}} : {}).catch(() => fetch(u, {cache: 'reload'})); }; /* some caches keep a copy that only an <img> may use */
  let r = await get(); if (r && !r.ok) r = await get(true); if (!r) return null; if (!r.ok) throw fail('server', r.status);
  const b = await r.blob(); return b.slice(0, b.size, thumb && item.thumb ? 'image/jpeg' : item.type || b.type);
};
FA.hasFile = async item => !!await link(item, false, true);
FA.size = n => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1000 && i < 3) { n /= 1000; i++; }
  return new Intl.NumberFormat(FA.lang, {maximumFractionDigits: n < 10 && i > 1 ? 1 : 0}).format(n) + ' ' + u[i]; };

/* ---------- small DOM helpers ---------- */
/* el('button.btn.main', {type: 'button', onclick: fn, 'aria-label': 'x'}, 'text', node, [nodes]) . Strings become text, never markup. */
FA.el = (spec, props = {}, ...kids) => {
  const [tag, ...cls] = spec.split('.'); const e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const k in props) { const v = props[k]; if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && !/^(list|form|style|width|height)$/.test(k) && !k.includes('-')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(k => k != null && k !== false)); return e;
};
const paths = {
  menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  photo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', video: 'M3 6h12v12H3zM15 11l6-3v8l-6-3', document: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  play: 'M8 5l11 7-11 7z', person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 4-7 8-7s8 2 8 7', people: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a3.5 3.5 0 010 6M18 14.5c2.5.8 4 2.7 4 5.5',
  link: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1', unlink: 'M10 14l-1 1M14 10l1-1M8 8l-3 3a4 4 0 006 6M16 16l3-3a4 4 0 00-6-6M4 4l16 16',
  save: 'M12 4v11M7 11l5 5 5-5M5 20h14', upload: 'M12 16V5M7 9l5-5 5 5M5 20h14', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5', leaf: 'M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM5 19l8-8',
};
FA.icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', paths[name] || ''); s.append(p); return s; };
/* A person's portrait print, or their initials. Set its width with font-size. */
FA.portrait = p => {
  const box = FA.el('span.portrait', {'aria-hidden': 'true'}), item = FA.state.items[p.portrait];
  const initials = () => box.replaceChildren(FA.el('b', {}, ([...FA.tx(p.first)][0] || '') + ([...FA.tx(p.last)][0] || '') || '?'));
  if (item) { const img = FA.el('img', {alt: '', draggable: false}); box.append(img); FA.show(img, item, true, initials); } else initials();
  return box;
};

/* FA.sheet({title, body: node, foot: [buttons], onclose}) opens a dialog and returns it; .close() closes it. */
FA.sheet = ({title, body, foot, onclose}) => {
  const d = FA.el('dialog.sheet', {}, FA.el('div.sheet-head', {}, FA.el('h2', {}, title),
    FA.el('button.icon-btn', {type: 'button', 'aria-label': FA.t('close'), onclick: () => d.close()}, FA.icon('close'))),
    FA.el('div.sheet-body', {}, body), foot?.length ? FA.el('div.sheet-foot', {}, foot) : null);
  FA.modal(d, onclose); return d;
};
/* Opens any <dialog> modally, closes it on a backdrop press, removes it when closed. */
FA.modal = (d, onclose) => {
  const opener = document.activeElement, home = opener?.closest('section[id]'), name = opener && said(opener);
  document.body.append(d); let down = false;
  d.addEventListener('pointerdown', e => { down = e.target === d; });
  d.addEventListener('click', e => { if (down && e.target === d && !d.dataset.form) d.close(); });
  d.addEventListener('close', () => { d.remove(); placeToasts(); onclose?.();
    refocus(opener, home, name); });
  d.showModal(); placeToasts(); return d;
};
/* A sheet that is a form. fields: nodes with name attributes. onsave(values, form) gets {name: string|boolean}; return false to stay open.
   extra: buttons for the left of the footer. Enter saves. Presses outside do not close it, so typing is not lost. */
FA.form = ({title, fields, onsave, saveLabel, extra = []}) => {
  const id = FA.id('form'), form = FA.el('form', {id, onsubmit: async e => { e.preventDefault(); if (busy) return; working(true);
    const v = {}; for (const x of form.elements) if (x.name) { if (x.type === 'radio') { if (x.checked) v[x.name] = x.value; } else v[x.name] = x.type === 'checkbox' ? x.checked : x.value.trim(); }
    try { if (await onsave(v, form) !== false) d.close(); } finally { working(false); } }}, fields);
  let busy = false; const working = on => { busy = on; const b = d.querySelector('[data-save]'); b.disabled = on; if (!on && document.activeElement === document.body) b.focus(); };
  const d = FA.sheet({title, body: form, foot: [...extra, FA.el('button.btn', {type: 'button', onclick: () => d.close()}, FA.t('cancel')),
    FA.el('button.btn.main', {type: 'submit', form: null, 'data-save': ''}, saveLabel || FA.t('save'))]});
  d.dataset.form = '1'; d.querySelector('[data-save]').setAttribute('form', id); return d;
};
/* field('Label', inputNode, 'hint') */
FA.field = (label, input, hint) => FA.el('label.field', {}, FA.el('span', {}, label), input, hint ? FA.el('small', {}, hint) : null);
/* A small count of what waits for an answer; nothing for 0 */
FA.badge = n => n ? FA.el('b.badge', {}, FA.el('span', {'aria-hidden': 'true'}, n > 99 ? '99+' : String(n)), FA.el('span.unseen', {}, ' ' + FA.tn('badge', n))) : null;
/* Action list in a sheet: [{icon, label, sub, badge, danger, disabled, run}]; closes, then runs. */
FA.actions = (title, actions, note) => {
  const d = FA.sheet({title, body: FA.el('div', {}, FA.el('div.menu-list', {}, actions.filter(Boolean).map(a =>
    FA.el(a.danger ? 'button.danger' : 'button', {type: 'button', disabled: a.disabled, onclick: () => { d.close(); a.run(); }}, FA.icon(a.icon), FA.el('span', {}, a.label, a.sub ? FA.el('small', {}, a.sub) : null), FA.badge(a.badge)))), note || null)});
  return d;
};
/* Toasts live in the top layer, inside the newest open dialog, so that they show above it. */
const toasts = document.getElementById('toasts');
const placeToasts = () => { const open = [...document.querySelectorAll('dialog[open]')].pop(); (open || document.body).append(toasts); };
FA.toast = (text, action) => {
  if (text.length > 170) text = text.slice(0, 90) + '…' + text.slice(-40); /* a very long name must not cover the page */
  const box = FA.el('div.toast', {}, FA.el('span', {onclick: () => box.remove()}, text), action ? FA.el('button', {type: 'button', onclick: () => { box.remove(); action.run(); }}, action.label) : null);
  placeToasts(); toasts.replaceChildren(box); setTimeout(() => box.remove(), action ? 9000 : 5000); return box;
};

/* ---------- routing: #tree, #media, #person-<id> need an open family; other addresses are pages such as #families or #invite-<token> ---------- */
FA.route = {view: 'page', page: '', arg: '', person: null};
FA.go = (name, arg) => { const h = '#' + name + (arg ? '-' + arg : ''); if (location.hash === h) applyRoute(); else location.hash = h; };
/* FA.page('families', (root, arg) => ...) draws a page over the full width, without the navigation of a family. */
const pages = {}; FA.page = (name, draw) => { pages[name] = draw; };
const OPEN = ['welcome', 'signup', 'start', 'invite', 'reset']; /* work without signing in */
function readRoute() { const h = location.hash.slice(1), [, name, arg = ''] = h.match(/^([a-z]+)(?:-(.*))?$/s) || [], page = (page, arg = '') => ({view: 'page', page, arg, person: null});
  if (name === 'invite' || name === 'reset' || name === 'start') return page(name, arg);
  if (!FA.me.user) return page(name === 'signup' ? name : 'welcome');
  if (Object.hasOwn(pages, name) && !OPEN.includes(name)) return page(name, arg);
  if (!FA.family) return page('families');
  if (h.startsWith('person-') && FA.person(h.slice(7))) return {view: 'person', person: h.slice(7), page: '', arg: ''};
  return {view: h === 'media' ? 'media' : 'tree', person: null, page: '', arg: ''}; }
const wide = matchMedia('(min-width:861px)');
function applyRoute() { if (!ready || opening) return; const old = FA.route; FA.route = readRoute(); FA.render();
  if (FA.route.view === 'page') { if (old.page !== FA.route.page) document.getElementById('view-page').scrollTop = 0; }
  else if (FA.route.view === 'person' && old.person !== FA.route.person) { const v = document.getElementById('view-person'); v.scrollTop = 0; v.focus({preventScroll: true}); }
  else if (FA.route.view === 'tree' && old.person && (document.activeElement === document.body || document.activeElement?.closest('#view-person'))) document.querySelector(`.tree-card[data-id="${CSS.escape(old.person)}"]`)?.focus({preventScroll: true}); }
/* Views register a draw function. draw(root) runs after every change of data, language or route, but only while its view is visible. */
const views = {}; FA.view = (name, draw) => { views[name] = draw; };
const said = e => e.getAttribute('aria-label') || e.textContent;
/* A redraw replaced the button that had the focus: go to its successor instead of the top of the page. */
const refocus = (old, home, name) => { if (home && !home.hidden && !old.isConnected && document.activeElement === document.body && !document.querySelector('dialog[open]')) [...home.querySelectorAll('button,a')].find(e => said(e) === name)?.focus({preventScroll: true}); };
FA.render = () => {
  if (!ready || opening) return;
  if (FA.route.view !== 'page' ? !FA.family || (FA.route.person && !FA.person(FA.route.person)) : !FA.route.page) FA.route = readRoute();
  document.documentElement.lang = FA.lang;
  const v = FA.route.view, page = v === 'page', show = {tree: v === 'tree' || (v === 'person' && wide.matches), person: v === 'person', media: v === 'media', page};
  const name = !page && FA.tx(FA.state.name) || FA.t('archive.default'), old = document.activeElement, home = old?.closest('main section[id]'), label = home && said(old);
  document.getElementById('archive-name').textContent = document.title = name; document.querySelector('.top nav').hidden = page;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = FA.t(e.dataset.t);
  for (const a of document.querySelectorAll('[data-nav]')) (a.dataset.nav === (v === 'media' ? 'media' : 'tree')) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === FA.lang);
  menuButton();
  for (const k in show) { const root = document.getElementById('view-' + k); root.hidden = !show[k]; if (show[k]) k === 'page' ? pages[FA.route.page]?.(root, FA.route.arg) : views[k]?.(root); }
  /* No open family (signed out, removed, or not chosen yet): nothing of the last one stays behind in the hidden views. */
  if (!FA.family) for (const k of ['tree', 'person', 'media']) { const root = document.getElementById('view-' + k); if (root.firstChild) k === 'tree' ? views.tree(root) : root.replaceChildren(); }
  FA.viewerChanged?.(); refocus(old, home, label);
};
addEventListener('hashchange', applyRoute); wide.addEventListener('change', () => FA.render());
FA.setLang = l => { FA.lang = l === 'de' ? 'de' : 'en'; try { localStorage.setItem('family-archive-lang', FA.lang); } catch {} document.getElementById('offline').textContent = FA.t('offline'); FA.render(); };
for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => FA.setLang(b.dataset.lang));

/* ---------- menu. Other files add entries: FA.menuItems.push(() => ({icon, label, sub, run, order}) or null) ---------- */
const inArchive = () => FA.family && FA.route.view !== 'page';
FA.menuItems = [
  () => inArchive() && FA.isCreator() ? {order: 12, icon: 'edit', label: FA.t('menu.rename'), run: rename} : null,
  () => inArchive() && FA.isCreator() && list(FA.state.people).length + list(FA.state.items).length ? {order: 90, icon: 'trash', danger: true, label: FA.t('menu.clear'), sub: FA.t('menu.clear.sub'), run: clear} : null,
];
/* The count on the button: requests to the open family and offers to the person. The page of the families shows both itself. */
function menuButton() {
  const m = document.getElementById('menu-button'), items = menu(), n = inArchive() ? items.reduce((n, i) => n + (i.badge || 0), 0) : 0;
  m.setAttribute('aria-label', FA.t('menu') + (n ? ', ' + FA.tn('badge', n) : '')); m.replaceChildren(FA.icon('menu'), ...n ? [FA.badge(n)] : []); m.hidden = !items.length;
}
const menu = () => FA.menuItems.map(f => f()).filter(Boolean).sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
function rename() {
  const fam = FA.family; FA.form({title: FA.t('menu.rename'), fields: [FA.field(FA.t('archive.name'), FA.el('input', {name: 'name', value: fam.name, maxLength: 80, required: true, autocomplete: 'off'}))], onsave: async v => {
    if (!v.name) return false; if (v.name === fam.name) return;
    try { const {family} = await FA.api('PATCH', base(fam), {name: v.name}); FA.state.name = fam.name = family.name; const f = FA.me.families.find(f => f.id === fam.id); if (f) f.name = family.name; FA.render(); }
    catch (e) { FA.toast(FA.errorText(e)); return false; } }});
}
function clear() {
  const d = FA.sheet({title: FA.t('menu.clear'), body: FA.el('p', {}, FA.t('clear.text', {people: FA.tn('n.people', list(FA.state.people).length), files: FA.tn('n.files', list(FA.state.items).length)})), foot: [
    FA.el('button.btn', {type: 'button', onclick: () => d.close()}, FA.t('cancel')),
    FA.el('button.btn.danger', {type: 'button', style: 'margin:0', onclick: async e => { e.currentTarget.disabled = true; const ok = await FA.change(s => { for (const k of PARTS) s[k] = {}; }, {undo: FA.t('cleared')}); d.close(); if (ok) FA.go('tree'); }}, FA.t('menu.clear'))]});
}
document.getElementById('menu-button').addEventListener('click', () => {
  const used = list(FA.state.items).reduce((n, i) => n + (i.size || 0), 0);
  const note = inArchive() && FA.el('p', {style: 'color:var(--ink-soft);margin-top:14px'}, FA.t('used', {size: FA.size(used)}));
  FA.actions(FA.t('menu'), menu(), note);
  if (note && FA.isCreator()) FA.api('GET', '/space?family=' + FA.family.id).then(s => note.append(FA.el('br'), FA.t('space', {used: FA.size(s.used), max: FA.size(s.max)}))).catch(e => console.warn(e));
});

/* ---------- start ---------- */
let ready = false;
FA.boot = async () => {
  const german = navigator.language?.startsWith('de') ? 'de' : 'en'; try { FA.lang = localStorage.getItem('family-archive-lang') || german; } catch { FA.lang = german; }
  document.documentElement.lang = FA.lang; document.getElementById('offline').textContent = FA.t('offline');
  try { await FA.loadMe(); }
  catch (e) { console.warn(e); const root = document.getElementById('view-page'); root.hidden = false;
    root.replaceChildren(FA.el('div.no-start', {}, FA.el('p', {}, FA.t('err.load')), FA.el('button.btn.main', {type: 'button', onclick: () => { root.replaceChildren(); FA.boot(); }}, FA.t('retry')))); return; }
  ready = true; if (FA.me.user && !/^#(invite|reset|start)-/.test(location.hash) && (OPEN.includes(location.hash.slice(1)) || !Object.hasOwn(pages, location.hash.slice(1)))) FA.home(); else applyRoute();
};
})();
