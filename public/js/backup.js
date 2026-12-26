/* Backup: the whole archive as one plain .zip that opens on any computer, and back again.
   archive.json = {app, format, saved, state, files: {itemId: {path, size, crc}}, previews: {same}} */
(() => {
const {el, t} = FA, FORMAT = 1, LAST = () => 'family-archive-last-backup-' + FA.family.id, MAX = 0xffffffff;
FA.strings({
  'backup.save': ['Save a backup', 'Sicherung speichern'], 'backup.restore': ['Restore a backup', 'Sicherung wiederherstellen'],
  'backup.never': ['All files and the family tree in one file', 'Alle Dateien und der Stammbaum in einer Datei'], 'backup.now': ['Saved just now', 'Gerade eben gesichert'],
  'backup.last': ['Last saved {ago}', 'Zuletzt {ago} gesichert'],
  'backup.restore.sub': ['From a .zip file you saved earlier', 'Aus einer früher gespeicherten .zip-Datei'],
  'backup.packing': ['Collecting your files: {n} of {all}', 'Dateien werden gesammelt: {n} von {all}'],
  'backup.checking': ['Checking the backup: {n} of {all}', 'Sicherung wird geprüft: {n} von {all}'],
  'backup.writing': ['Uploading your files: {n} of {all}', 'Dateien werden hochgeladen: {n} von {all}'], 'backup.switching': ['Restoring the archive', 'Archiv wird wiederhergestellt'],
  'backup.ready': ['Your backup is ready ({size}):', 'Deine Sicherung ist fertig ({size}):'],
  'backup.keep': ['Keep it in a safe place, for example on a computer and on an external drive. It opens like a normal folder with your photos, videos and documents.',
    'Bewahre sie an einem sicheren Ort auf, zum Beispiel auf einem Computer und einer externen Festplatte. Sie lässt sich wie ein normaler Ordner mit deinen Fotos, Videos und Dokumenten öffnen.'],
  'backup.missing.one': ['1 file could not be read and is not in the backup:', '1 Datei ließ sich nicht lesen und fehlt in der Sicherung:'],
  'backup.missing.many': ['{n} files could not be read and are not in the backup:', '{n} Dateien ließen sich nicht lesen und fehlen in der Sicherung:'],
  'backup.failed': ['The backup was not finished. Check your internet connection and try again.', 'Die Sicherung wurde nicht fertig. Prüfe deine Internetverbindung und versuch es noch einmal.'],
  'backup.done': ['Backup saved', 'Sicherung gespeichert'],
  'backup.toobig': ['The archive is too large for one backup file (over 4 GB). Save large videos one by one with “Save a copy”, or ask the person who runs this site to back it up.',
    'Das Archiv ist zu groß für eine einzige Sicherungsdatei (über 4 GB). Speichere große Videos einzeln mit „Kopie speichern“ oder bitte die Person, die diese Seite betreibt, um eine Sicherung.'],
  'backup.photos': ['Photos', 'Fotos'], 'backup.videos': ['Videos', 'Videos'], 'backup.documents': ['Documents', 'Dokumente'],
  'backup.previews': ['Previews', 'Vorschaubilder'], 'backup.people': ['People', 'Personen'],
  'backup.pick.text': ['Choose the .zip file with your backup. You will see what is in it before anything changes.',
    'Wähle die .zip-Datei mit deiner Sicherung aus. Du siehst zuerst, was sie enthält, bevor sich etwas ändert.'],
  'backup.pick': ['Choose file', 'Datei auswählen'], 'backup.pick.other': ['Choose another file', 'Andere Datei auswählen'],
  'backup.confirm': ['Replace with this backup', 'Durch diese Sicherung ersetzen'],
  'backup.saved.on': ['Saved on', 'Gesichert am'],
  'backup.replaces': ['This replaces everything in “{family}” for everyone in the family ({people}, {files}). The name of the family stays.', 'Damit wird für alle in der Familie alles in „{family}“ ersetzt ({people}, {files}). Der Name der Familie bleibt.'],
  'backup.big.one': ['1 file is larger than this site allows ({max}). Only its title and notes can be restored:', '1 Datei ist größer, als diese Seite erlaubt ({max}). Nur Titel und Notizen lassen sich wiederherstellen:'],
  'backup.big.many': ['{n} files are larger than this site allows ({max}). Only their titles and notes can be restored:', '{n} Dateien sind größer, als diese Seite erlaubt ({max}). Nur Titel und Notizen lassen sich wiederherstellen:'],
  'backup.lost.one': ['1 file in this backup is damaged or missing. Only its title and notes can be restored:', '1 Datei in dieser Sicherung ist beschädigt oder fehlt. Nur Titel und Notizen lassen sich wiederherstellen:'],
  'backup.lost.many': ['{n} files in this backup are damaged or missing. Only their titles and notes can be restored:', '{n} Dateien in dieser Sicherung sind beschädigt oder fehlen. Nur Titel und Notizen lassen sich wiederherstellen:'],
  'backup.restored': ['Backup restored', 'Sicherung wiederhergestellt'],
  'backup.err.notzip': ['This is not a .zip file. Choose the file you got when you saved a backup.', 'Das ist keine .zip-Datei. Wähle die Datei aus, die du beim Sichern gespeichert hast.'],
  'backup.err.noarchive': ['This .zip file does not contain a backup of a family archive. Choose another file.', 'Diese .zip-Datei enthält keine Sicherung eines Familienarchivs. Wähle eine andere Datei aus.'],
  'backup.err.damaged': ['This backup is damaged and cannot be read. If you have another copy, try that one.', 'Diese Sicherung ist beschädigt und lässt sich nicht lesen. Wenn du eine andere Kopie hast, versuch es damit.'],
  'backup.err.newer': ['This backup comes from a different version of the family archive and cannot be read here.', 'Diese Sicherung stammt aus einer anderen Version des Familienarchivs und lässt sich hier nicht lesen.'],
  'backup.err.packed': ['This .zip file is packed in a way that cannot be read here. Unpack it on a computer and zip it again without a password.',
    'Diese .zip-Datei ist so gepackt, dass sie sich hier nicht lesen lässt. Entpacke sie am Computer und packe sie ohne Passwort neu.'],
});

/* ---------- zip ---------- */
const table = Uint32Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
async function crc32(blob) {
  let c = ~0;
  for (let at = 0; at < blob.size; at += 4 << 20) {
    const a = new Uint8Array(await blob.slice(at, at + (4 << 20)).arrayBuffer());
    for (let i = 0; i < a.length; i++) c = table[(c ^ a[i]) & 255] ^ (c >>> 8);
  }
  return ~c >>> 0;
}
/* entries: [{path, blob, crc}]. Stored, never compressed; file contents stay Blobs and are not copied. */
function zip(entries) {
  const parts = [], central = [], d = new Date(); let at = 0, size = 0;
  const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
  for (const {path, blob, crc} of entries) {
    const name = new TextEncoder().encode(path);
    const head = (sig, start, len) => { const v = new DataView(new ArrayBuffer(len)); v.setUint32(0, sig, true);
      [20, 0x800, 0, time, day].forEach((x, i) => v.setUint16(start + i * 2, x, true));
      [crc, blob.size, blob.size].forEach((x, i) => v.setUint32(start + 10 + i * 4, x, true)); v.setUint16(start + 22, name.length, true); return v; };
    const c = head(0x02014b50, 6, 46); c.setUint16(4, 20, true); c.setUint32(42, Math.min(at, MAX), true);
    parts.push(head(0x04034b50, 4, 30), name, blob); central.push(c, name);
    at += 30 + name.length + blob.size; size += 46 + name.length;
  }
  if (at + size >= MAX || entries.length >= 0xffff) throw err('toobig');
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...central, end], {type: 'application/zip'});
}
const err = code => Object.assign(new Error('backup: ' + code), {code});
const view = async (blob, from, to) => new DataView(await blob.slice(from, to).arrayBuffer());
async function readZip(file) {
  const from = Math.max(0, file.size - 65557), tail = await view(file, from, file.size); let e = tail.byteLength - 22;
  while (e >= 0 && !(tail.getUint32(e, true) === 0x06054b50 && e + 22 + tail.getUint16(e + 20, true) <= tail.byteLength)) e--;
  if (e < 0) throw err(file.size > 4 && (await view(file, 0, 4)).getUint32(0, true) === 0x04034b50 ? 'damaged' : 'notzip');
  const count = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true);
  if (start === MAX || count === 0xffff) throw err('packed');
  const shift = from + e - size - start; if (shift < 0) throw err('damaged');
  const v = await view(file, start + shift, start + shift + size), entries = [];
  for (let i = 0, p = 0; i < count; i++) {
    if (p + 46 > size || v.getUint32(p, true) !== 0x02014b50) throw err('damaged');
    const len = v.getUint16(p + 28, true), u32 = o => v.getUint32(p + o, true); if (p + 46 + len > size) throw err('damaged');
    /* Finder writes UTF-8 without saying so, and may split umlauts into letter and accent. */
    const path = new TextDecoder().decode(new Uint8Array(v.buffer, p + 46, len)).replace(/\\/g, '/').normalize('NFC');
    entries.push({path, file, flags: v.getUint16(p + 8, true), method: v.getUint16(p + 10, true), crc: u32(16), packed: u32(20), size: u32(24), at: u32(42) + shift});
    p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return entries.filter(x => !x.path.endsWith('/') && !x.path.startsWith('__MACOSX/'));
}
/* The checked contents of one entry; throws if anything about it is wrong. */
async function unpack(x, type = '') {
  if (x.flags & 1 || (x.method && x.method !== 8) || (x.method && !('DecompressionStream' in self))) throw err('packed');
  const h = await view(x.file, x.at, x.at + 30); if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) throw err('damaged');
  const start = x.at + 30 + h.getUint16(26, true) + h.getUint16(28, true); let blob = x.file.slice(start, start + x.packed, type);
  if (blob.size !== x.packed) throw err('damaged');
  if (x.method) {
    const parts = []; let n = 0;
    try { const r = blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      for (let c; !(c = await r.read()).done;) { n += c.value.length; if (n > x.size) { r.cancel().catch(() => {}); throw err('damaged'); } parts.push(c.value); }
    } catch { throw err('damaged'); }
    blob = new Blob(parts, {type});
  }
  if (blob.size !== x.size || await crc32(blob) !== x.crc) throw err('damaged');
  return blob;
}

/* ---------- making a backup ---------- */
const folder = {photo: 'backup.photos', video: 'backup.videos', document: 'backup.documents'};
const extensions = {'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'video/quicktime': 'mov', 'text/plain': 'txt', 'audio/mpeg': 'mp3',
  'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx'};
const titleOf = i => FA.tx(i.title) || i.name || t('unnamed');
/* Unique, readable, and allowed on Windows, macOS and phones. */
function namer() {
  const used = new Set();
  return (dir, item, type, ext) => {
    ext ||= (item.name || '').match(/\.(?=\d*[a-z])([a-z\d]{1,8})$/i)?.[1].toLowerCase() || extensions[type] || (type || '').match(/^\w+\/([a-z0-9]{2,5})$/)?.[1] || 'bin';
    let base = titleOf(item).normalize('NFC').replace(/[\p{C}\\/:*?"<>|]+/gu, ' ').replace(/\s+/g, ' ').trim();
    if (base.toLowerCase().endsWith('.' + ext)) base = base.slice(0, -ext.length - 1);
    base = [...base].slice(0, 80).join('').replace(/^[. ]+|[. ]+$/g, '') || t('unnamed');
    if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(base)) base = '_' + base;
    for (let n = 1, path; ; n++) { path = `${dir}/${base}${n > 1 ? ` (${n})` : ''}.${ext}`; const key = path.toLowerCase(); if (!used.has(key)) { used.add(key); return path; } }
  };
}
const again = fn => fn().catch(e => { console.warn(e); return new Promise(ok => setTimeout(ok, 1500)).then(fn); });
async function build(onstep, stopped) {
  const state = JSON.parse(JSON.stringify(FA.state)), items = Object.values(state.items), name = namer();
  const entries = [], missing = [], files = {}, previews = {}; let n = 0;
  if (items.reduce((n, i) => n + (i.size || 0), 0) > MAX * .99) throw err('toobig'); /* say so before loading everything */
  const put = async (map, item, dir, blob, ext) => { const crc = await crc32(blob), path = name(dir, item, blob.type, ext); entries.push({path, blob, crc}); map[item.id] = {path, size: blob.size, crc}; };
  for (const item of items) {
    onstep(n++, items.length); if (stopped()) return null;
    /* A missing file is left out and named; without a connection the whole backup stops, so that it is never incomplete without a reason. */
    const blob = await again(() => FA.file(item)); if (blob) {
      await put(files, item, t(folder[item.kind] || folder.document), blob);
      Object.assign(item, {type: item.type || blob.type || '', size: blob.size, name: item.name || files[item.id].path.split('/').pop()});
    } else missing.push(titleOf(item));
    const small = item.thumb && await again(() => FA.file(item, true)); item.thumb = !!small; if (small) await put(previews, item, t('backup.previews'), small, 'jpg');
  }
  const json = new Blob([JSON.stringify({app: 'family-archive', format: FORMAT, saved: new Date().toISOString(), state, files, previews}, null, 1)]);
  return {blob: zip([{path: 'archive.json', blob: json, crc: await crc32(json)}, ...entries]), missing};
}
const paragraph = (text, cls = '') => el('p' + cls, {}, text);
const titles = (key, names, vars) => names.length ? el('div.backup-lost', {}, paragraph(FA.tn(key, names.length, vars), '.backup-error'), el('ul', {}, names.map(x => el('li', {}, x)))) : null;
const btn = (label, onclick, main) => el('button.btn' + (main ? '.main' : ''), {type: 'button', onclick}, label);
/* A sheet whose body and buttons are swapped as the work goes on. */
function stage(title) {
  const s = {open: true, body: el('div.backup-sheet', {'aria-live': 'polite'})}, foot = el('div', {style: 'display:contents'});
  s.dialog = FA.sheet({title, body: s.body, foot: [foot], onclose: () => { s.open = false; }});
  s.show = (nodes, buttons = []) => { s.body.replaceChildren(...nodes.filter(Boolean)); foot.replaceChildren(...buttons); foot.parentNode.hidden = !buttons.length; };
  s.progress = key => { const text = el('p', {'aria-live': 'off'}), bar = el('progress', {'aria-label': title}); s.show([text, bar]);
    return (n, all, value = n) => { text.textContent = t(key, {n: Math.min(n + 1, all), all}); bar.max = all || 1; bar.value = value; }; };
  return s;
}
async function save() {
  const s = stage(t('backup.save')); let made;
  const close = btn(t('close'), () => s.dialog.close());
  try { made = await build(s.progress('backup.packing'), () => !s.open); }
  catch (e) { console.error(e); return s.show([paragraph(t(e.code === 'toobig' ? 'backup.toobig' : 'backup.failed'), '.backup-error')], [close]); }
  if (!made || !s.open) return;
  const d = new Date(), two = n => String(n).padStart(2, '0'), name = `family-archive-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.zip`;
  const go = btn(t('save'), () => {
    FA.saveCopy(made.blob, name); try { localStorage.setItem(LAST(), new Date().toISOString()); } catch {}
    s.dialog.close(); FA.toast(t('backup.done'));
  }, true);
  s.show([el('div', {}, paragraph(t('backup.ready', {size: FA.size(made.blob.size)})), paragraph(name, '.backup-name')), titles('backup.missing', made.missing), paragraph(t('backup.keep'), '.backup-soft')], [go]);
  go.focus();
}

/* ---------- restoring ---------- */
const plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
const text = (v, max = FA.SHORT) => { const cut = x => String(x).slice(0, max);
  return typeof v === 'string' ? cut(v) : plain(v) && (typeof v.en === 'string' || typeof v.de === 'string') ? {en: cut(v.en ?? v.de), de: cut(v.de ?? v.en)} : ''; };
/* Rebuilds the state from known fields only. Wrong structure is refused, broken links between records are left out.
   Items get new ids, so that nothing of the current archive is overwritten while the files come in. */
function validate(s) {
  if (!plain(s)) throw err('noarchive'); if (s.version !== 1) throw err('newer');
  const rows = o => { if (!plain(o)) throw err('damaged');
    return Object.entries(o).map(([id, r]) => { if (!/^[\w-]{1,64}$/.test(id) || id in {} || !plain(r) || r.id !== id) throw err('damaged'); return r; }); };
  const refs = (a, map) => Array.isArray(a) ? [...new Set(a)].filter(x => typeof x === 'string' && Object.hasOwn(map, x)) : [];
  const out = {version: 1, name: text(s.name), people: {}, families: {}, items: {}}, newId = {};
  rows(s.items).forEach((i, n) => { newId[i.id] = FA.id('i') + n.toString(36); });
  /* Education and career. Damaged entries are left out, missing or repeated ids replaced. */
  const entries = p => { const used = new Set(), out = {};
    for (const k of FA.LISTS) out[k] = (Array.isArray(p[k]) ? p[k] : []).filter(plain).map(e => ({id: e.id, what: text(e.what), where: text(e.where), from: text(e.from), to: text(e.to), notes: text(e.notes, FA.ENTRY_NOTES)}))
      .filter(e => FA.tx(e.what) || FA.tx(e.where)).slice(0, FA.ENTRIES).map(e => { if (typeof e.id !== 'string' || !/^[\w-]{1,64}$/.test(e.id) || e.id.endsWith('-thumb') || e.id in {} || e.id === 'prototype' || used.has(e.id)) e.id = FA.id('e') + used.size.toString(36); used.add(e.id); return e; });
    return out; };
  for (const p of rows(s.people)) { const q = out.people[p.id] = {id: p.id};
    for (const k of ['first', 'last', 'birthName', 'born', 'died', 'birthplace', 'bio']) q[k] = text(p[k], k === 'bio' ? FA.LONG : FA.SHORT);
    Object.assign(q, entries(p)); q.portrait = typeof p.portrait === 'string' && Object.hasOwn(newId, p.portrait) ? newId[p.portrait] : null; }
  for (const i of rows(s.items)) {
    if (!['photo', 'video', 'document'].includes(i.kind)) throw err('damaged');
    const str = k => typeof i[k] === 'string' ? i[k].slice(0, FA.SHORT) : '';
    out.items[newId[i.id]] = {id: newId[i.id], kind: i.kind, title: text(i.title), date: text(i.date), notes: text(i.notes, FA.LONG), people: refs(i.people, out.people),
      name: str('name'), type: /^[\w.+-]+\/[\w.+-]+$/.test(str('type')) ? i.type : '', size: 0, added: isNaN(Date.parse(str('added'))) ? new Date().toISOString() : new Date(i.added).toISOString(), thumb: false,
      ...(i.ratio > 0 && i.ratio < 100 ? {ratio: +i.ratio} : {})};
  }
  const families = rows(s.families), partnerIn = {}, taken = new Set();
  for (const f of families) { const partners = refs(f.partners, out.people).slice(0, 2); out.families[f.id] = {id: f.id, partners, children: []}; for (const p of partners) (partnerIn[p] ||= []).push(out.families[f.id]); }
  for (const f of families) for (const c of refs(f.children, out.people)) {
    const seen = new Set([c]); for (const p of seen) for (const g of partnerIn[p] || []) g.children.forEach(x => seen.add(x)); /* c and all descendants */
    if (taken.has(c) || out.families[f.id].partners.some(p => seen.has(p))) continue;
    taken.add(c); out.families[f.id].children.push(c);
  }
  for (const f of Object.values(out.families)) if (f.partners.length + f.children.length < 2) delete out.families[f.id];
  return {state: out, newId};
}
async function open(file, onstep, stopped) {
  const entries = await readZip(file);
  const main = entries.filter(x => /^([^/]+\/)?archive\.json$/.test(x.path)).sort((a, b) => a.path.length - b.path.length)[0];
  if (!main) throw err('noarchive');
  let data; const raw = await (await unpack(main)).text(); try { data = JSON.parse(raw); } catch { throw err('damaged'); }
  if (!plain(data) || data.app !== 'family-archive') throw err('noarchive'); if (data.format !== FORMAT) throw err('newer');
  const {state, newId} = validate(data.state), files = {}, lost = [], big = [], max = FA.me.config.maxFile || Infinity, prefix = main.path.slice(0, -'archive.json'.length);
  const byPath = new Map(entries.map(x => [x.path, x])), bySum = new Map(entries.map(x => [x.crc + ':' + x.size, x]));
  /* By name first, by checksum if zipping it again changed the names. */
  const load = (map, id, type) => { const f = plain(map) && Object.hasOwn(map, id) && map[id]; const x = plain(f) && (byPath.get(prefix + String(f.path).normalize('NFC')) || bySum.get(f.crc + ':' + f.size)); if (!x) throw err('missing'); return unpack(x, type); };
  const ids = Object.keys(newId); let n = 0;
  for (const id of ids) {
    onstep(n++, ids.length); if (stopped()) return null; const item = state.items[newId[id]];
    try { const f = await load(data.files, id, item.type); item.size = f.size; if (f.size > max) big.push(titleOf(item)); else files[item.id] = f; } catch (e) { console.warn(e); lost.push(titleOf(item)); }
    if (plain(data.previews) && Object.hasOwn(data.previews, id)) try { files[item.id + '-thumb'] = await load(data.previews, id, 'image/jpeg'); item.thumb = true; } catch (e) { console.warn(e); }
    /* Backups of the first version have no previews for drawings and some films. */
    const pic = !item.thumb && files[item.id] && await FA.makePreview(files[item.id]); if (pic) { files[item.id + '-thumb'] = pic.thumb; item.thumb = true; item.ratio ??= pic.ratio; }
  }
  return {state, files, lost, big, saved: new Date(data.saved)};
}
/* All files first, then one change that switches everybody over. After a lost connection the same step can be repeated: files that arrived are kept. */
const replace = (b, onprogress, signal) => FA.change(s => { for (const k of ['people', 'families', 'items']) s[k] = JSON.parse(JSON.stringify(b.state[k])); }, {files: b.files, onprogress, signal, undo: t('backup.restored')});
function restore() {
  if (!FA.isCreator()) return; const s = stage(t('backup.restore')), stop = new AbortController(); s.dialog.addEventListener('close', () => stop.abort());
  s.dialog.dataset.form = '1'; /* a press beside it must not stop the upload */
  const input = el('input', {type: 'file', accept: '.zip,application/zip,application/x-zip-compressed', hidden: true, onchange: () => { const f = input.files[0]; input.value = ''; if (f) check(f); }});
  s.dialog.append(input);
  const pick = main => btn(t(main ? 'backup.pick' : 'backup.pick.other'), () => input.click(), main);
  s.show([paragraph(t('backup.pick.text'))], [pick(true)]);
  const fail = e => { console.warn(e); const key = 'backup.err.' + e.code, b = pick(); s.show([el('p.backup-error', {role: 'alert'}, t(key) === key ? t('backup.err.damaged') : t(key))], [b]); b.focus(); };
  async function check(file) {
    let b; try { b = await open(file, s.progress('backup.checking'), () => !s.open); } catch (e) { return fail(e); }
    if (b && s.open) summary(b);
  }
  function summary(b) {
    const items = Object.values(b.state.items), count = k => items.filter(i => i.kind === k).length, num = x => new Intl.NumberFormat(FA.lang).format(x);
    const facts = [['archive.name', FA.tx(b.state.name) || t('archive.default')], isNaN(b.saved) ? null : ['backup.saved.on', new Intl.DateTimeFormat(FA.lang, {dateStyle: 'long', timeStyle: 'short'}).format(b.saved)],
      ['backup.people', num(Object.keys(b.state.people).length)], ...Object.keys(folder).map(k => [folder[k], num(count(k))])].filter(Boolean);
    const now = {family: FA.family.name, people: FA.tn('n.people', Object.keys(FA.state.people).length), files: FA.tn('n.files', Object.keys(FA.state.items).length)};
    const yes = btn(t('backup.confirm'), async () => {
      const step = s.progress('backup.writing');
      const ok = await replace(b, (share, n, all) => share < 1 ? step(n, all, share * all) : s.progress('backup.switching')(n, all, all), stop.signal);
      if (!ok) { if (s.open) summary(b); return; }
      s.dialog.close(); FA.go('tree');
    }, true);
    s.show([el('dl.backup-facts', {}, facts.map(([k, v]) => [el('dt', {}, t(k)), el('dd', {}, v)])), titles('backup.lost', b.lost), titles('backup.big', b.big, {max: FA.size(FA.me.config.maxFile || 0)}), paragraph(t('backup.replaces', now))], [pick(), yes]);
    yes.focus();
  }
}

/* ---------- menu ---------- */
function last() {
  let at; try { at = Date.parse(localStorage.getItem(LAST())); } catch {}
  if (!at) return t('backup.never');
  const min = Math.max(0, (Date.now() - at) / 6e4); if (min < 1) return t('backup.now');
  const [n, unit] = min < 60 ? [min, 'minute'] : min < 1440 ? [min / 60, 'hour'] : min < 43200 ? [min / 1440, 'day'] : min < 525600 ? [min / 43200, 'month'] : [min / 525600, 'year'];
  return t('backup.last', {ago: new Intl.RelativeTimeFormat(FA.lang, {numeric: 'auto'}).format(-Math.floor(n), unit)});
}
const here = () => FA.family && FA.route.view !== 'page';
FA.menuItems.push(() => here() ? {order: 10, icon: 'save', label: t('backup.save'), sub: last(), run: save} : null,
  () => here() && FA.isCreator() ? {order: 11, icon: 'upload', label: t('backup.restore'), sub: t('backup.restore.sub'), run: restore} : null);
})();
