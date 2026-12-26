/* Photos, videos and documents: adding them, the walls and lists that show them, and the full-screen viewer. */
(() => {
const {el, t, tn, tx, icon} = FA;
FA.strings({
  'media.photo': ['Photos', 'Fotos'], 'media.video': ['Videos', 'Videos'], 'media.document': ['Documents', 'Dokumente'],
  'media.one.photo': ['Photo', 'Foto'], 'media.one.video': ['Video', 'Video'], 'media.one.document': ['Document', 'Dokument'],
  'media.add.photo': ['Add photos', 'Fotos hinzufügen'], 'media.add.video': ['Add videos', 'Videos hinzufügen'],
  'media.add.document': ['Add documents', 'Dokumente hinzufügen'], 'media.add': ['Add files', 'Dateien hinzufügen'],
  'media.none': ['none yet', 'noch keine'], 'media.files': ['Photos, videos and documents', 'Fotos, Videos und Dokumente'],
  'media.labelDated': ['{kind}, {date}', '{kind}, {date}'], 'media.labelAdded': ['{kind}, added {date}', '{kind}, hinzugefügt am {date}'],
  'media.adding.one': ['Adding the file', 'Datei wird hinzugefügt'], 'media.adding.many': ['Adding file {i} of {n}', 'Datei {i} von {n} wird hinzugefügt'],
  'media.adding.share': ['{text}, {share}', '{text}, {share}'],
  'media.added': ['“{title}” added', '„{title}“ hinzugefügt'],
  'media.added.photo': ['Photo added', 'Foto hinzugefügt'], 'media.added.video': ['Video added', 'Video hinzugefügt'], 'media.added.document': ['Document added', 'Dokument hinzugefügt'],
  'media.added.many': ['{n} files added', '{n} Dateien hinzugefügt'], 'media.details.add': ['Add details', 'Angaben ergänzen'], 'media.show': ['Show', 'Ansehen'],
  'media.tooBig': ['{name} was not added: it is {size}, and files can be up to {max}.', '{name} wurde nicht hinzugefügt: Die Datei ist {size} groß, erlaubt sind höchstens {max}.'],
  'media.unreadable': ['{name} was not added: the file could not be read. Choose it again.', '{name} wurde nicht hinzugefügt: Die Datei ließ sich nicht lesen. Wähle sie noch einmal aus.'],
  'media.partly': ['Files added: {n} of {all}.', 'Hinzugefügte Dateien: {n} von {all}.'],
  'media.edit': ['Edit details', 'Angaben bearbeiten'], 'media.title': ['Title', 'Titel'], 'media.date': ['Date', 'Datum'],
  'media.date.hint': ['For example 14.03.1948, 1921 or ca. 1890', 'Zum Beispiel 14.03.1948, 1921 oder ca. 1890'],
  'media.notes': ['Notes', 'Notizen'], 'media.people': ['Who is in it or belongs to it', 'Wer ist zu sehen oder gehört dazu'], 'media.people.short': ['People', 'Personen'],
  'media.keepIn': ['Keep it with', 'Ablegen unter'],
  'media.portrait': ['Use as portrait', 'Als Porträt verwenden'], 'media.portrait.whose': ['Whose portrait?', 'Wessen Porträt?'], 'media.portrait.done': ['Portrait of {name} changed', 'Porträt von {name} geändert'],
  'media.save': ['Save a copy', 'Kopie speichern'], 'media.save.fail': ['There is no connection right now. Try again.', 'Gerade gibt es keine Verbindung. Versuch es noch einmal.'],
  'media.deleted.photo': ['Photo deleted', 'Foto gelöscht'], 'media.deleted.video': ['Video deleted', 'Video gelöscht'], 'media.deleted.document': ['Document deleted', 'Dokument gelöscht'],
  'media.prev': ['Previous', 'Zurück'], 'media.next': ['Next', 'Weiter'], 'media.position': ['{i} of {n}', '{i} von {n}'],
  'media.loading': ['Loading', 'Wird geladen'], 'media.missing': ['The file is missing. If you still have it, add it again.', 'Die Datei fehlt. Wenn du sie noch hast, füge sie noch einmal hinzu.'],
  'media.cannot.image': ['This browser cannot show this photo format.', 'Dieser Browser kann dieses Fotoformat nicht anzeigen.'],
  'media.cannot.video': ['This browser cannot play this video.', 'Dieser Browser kann dieses Video nicht abspielen.'],
  'media.cannot.audio': ['This browser cannot play this recording.', 'Dieser Browser kann diese Aufnahme nicht abspielen.'],
  'media.cannot.pdf': ['The pages cannot be shown right now. Try again later.', 'Die Seiten lassen sich gerade nicht anzeigen. Versuch es später noch einmal.'],
  'media.cannot.other': ['There is no preview for this type of file.', 'Für diesen Dateityp gibt es keine Vorschau.'],
  'media.cut': ['Only the beginning is shown here.', 'Hier wird nur der Anfang gezeigt.'], 'media.page': ['Page {i} of {n}', 'Seite {i} von {n}'],
  'media.type.text': ['Text', 'Text'], 'media.type.audio': ['Audio recording', 'Tonaufnahme'], 'media.type.image': ['Image', 'Bild'], 'media.type.file': ['File', 'Datei'],
  'media.all': ['All', 'Alle'], 'media.kind': ['Kind', 'Art'], 'media.search': ['Search', 'Suchen'],
  'media.who.all': ['Everyone', 'Alle Personen'], 'media.who.none': ['No one tagged', 'Niemand zugeordnet'],
  'media.decade': ['{d}s', '{d}er'], 'media.undated': ['No date', 'Ohne Datum'], 'media.portraits': ['Portraits', 'Porträts'],
  'media.empty': ['Photos, videos and documents you add appear here.', 'Hier erscheinen Fotos, Videos und Dokumente, die du hinzufügst.'],
  'media.empty.view': ['Photos, videos and documents appear here as soon as someone adds them.', 'Hier erscheinen Fotos, Videos und Dokumente, sobald jemand welche hinzufügt.'],
  'media.nomatch': ['Nothing matches your search.', 'Dazu wurde nichts gefunden.'], 'media.clear': ['Show everything', 'Alles anzeigen'],
});

const KINDS = ['photo', 'video', 'document'];
const MIME = {jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml', heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo', '3gp': 'video/3gpp', mpg: 'video/mpeg', mpeg: 'video/mpeg', mts: 'video/mp2t',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', aac: 'audio/aac',
  pdf: 'application/pdf', txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json', xml: 'text/xml', ged: 'text/plain', log: 'text/plain'};
const extOf = name => (/\.([a-z0-9]{1,8})$/i.exec(name || '') || ['', ''])[1].toLowerCase();
const mimeOf = f => f.type && f.type !== 'application/octet-stream' ? f.type : MIME[extOf(f.name)] || f.type || '';
/* How an item is shown, whatever part of the archive it is kept in */
const showAs = i => { const m = mimeOf(i);
  return /^(image|video|audio)\//.test(m) ? m.split('/')[0] : m === 'application/pdf' ? 'pdf' : /^text\/|json$|\/xml$/.test(m) && m !== 'text/rtf' ? 'text' : i.kind === 'photo' ? 'image' : i.kind === 'video' ? 'video' : 'other'; };
const hasPicture = i => !!i.thumb;
const typeLabel = i => { const s = showAs(i); return s === 'pdf' ? 'PDF' : s === 'other' ? extOf(i.name).toUpperCase() || t('media.type.file') : s === 'video' ? t('media.one.video') : t('media.type.' + s); };
const kindWord = i => t('media.one.' + i.kind);
const label = i => tx(i.title) || (tx(i.date) ? t('media.labelDated', {kind: kindWord(i), date: tx(i.date)})
  : i.added ? t('media.labelAdded', {kind: kindWord(i), date: new Date(i.added).toLocaleDateString(FA.lang, {dateStyle: 'medium'})}) : kindWord(i));
/* Names that cameras, phones and messengers give say nothing about the picture */
const CAMERA = /^((img|dsc[nf]?|pxl|vid|mvi|mov|gopr|g[hx]|dji|pict|cimg|sam_)[-_ ]?e?\d[\d\-_ ()]*(wa\d+)?(\.mp|~\d+)?|p\d{7}|whatsapp (image|video) .*\d{4}.*|\d{8}[-_]\d{6}.*|\d{10,}|(image|photo|video|foto)[-_ ]?\d*|trim\..*|[0-9a-f]{8}-[0-9a-f-]{27})$/i;
const titleFrom = name => { const s = (name || '').replace(/\.[a-z0-9]{1,8}$/i, '').trim(); return CAMERA.test(s) ? '' : s; };

/* ---------- previews ---------- */
const until = (target, good, bad, ms) => new Promise((ok, no) => { const timer = setTimeout(() => no(new Error('timeout')), ms);
  target.addEventListener(good, () => { clearTimeout(timer); ok(); }, {once: true}); target.addEventListener(bad, () => { clearTimeout(timer); no(new Error('cannot decode')); }, {once: true}); });
/* {thumb: JPEG blob, ratio: width / height}, or null if the browser cannot read the picture */
async function preview(blob) {
  const type = mimeOf(blob), video = type.startsWith('video/'); if (!video && !type.startsWith('image/')) return null;
  const url = URL.createObjectURL(blob), src = document.createElement(video ? 'video' : 'img');
  try {
    if (video) {
      Object.assign(src, {muted: true, playsInline: true, preload: 'auto'}); src.setAttribute('playsinline', '');
      const end = Date.now() + 4000, ready = until(src, 'loadeddata', 'error', 4000);
      src.src = url; src.play().catch(() => {}); /* iPhones load no frame before play() */
      await ready; src.pause();
      const at = Number.isFinite(src.duration) ? Math.min(1, src.duration / 3) : 0;
      if (at) { const seeked = until(src, 'seeked', 'error', Math.max(200, end - Date.now())); src.currentTime = at; await seeked.catch(() => {}); }
    } else { const loaded = until(src, 'load', 'error', 30000); src.src = url; await loaded; }
    const w = src.videoWidth || src.naturalWidth || 640, h = src.videoHeight || src.naturalHeight || 640, k = Math.min(1, 640 / Math.max(w, h));
    const c = el('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
    const thumb = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82));
    return thumb && {thumb, ratio: +(w / h).toFixed(4)};
  } catch { return null; }
  finally { if (video) { src.pause(); src.removeAttribute('src'); src.load(); } URL.revokeObjectURL(url); }
}
FA.makePreview = preview; FA.makeThumb = async blob => (await preview(blob))?.thumb ?? null;

/* ---------- adding files ---------- */
let uploads = Promise.resolve();
/* asDocument: pictures picked with "Add documents" (a scanned certificate) stay with the documents.
   details: open the details form at once when a single file was added. Resolves to the new ids. */
FA.upload = (files, personIds = [], {asDocument = false, details = false} = {}) => {
  const all = [...files]; if (!FA.canEdit()) return Promise.resolve([]); return uploads = uploads.then(() => addFiles(all, personIds, asDocument, details)).catch(e => { console.error(e); return []; });
};
async function addFiles(all, personIds, asDocument, details) {
  const problems = [], ids = [], fam = FA.family, max = FA.me.config.maxFile; let failed = '';
  const bar = el('progress', {max: all.length}), text = el('span'), box = el('div.media-progress', {role: 'status', popover: 'manual'}, text, bar);
  const timer = setTimeout(() => { document.body.append(box); box.showPopover?.(); }, 400);
  try {
    for (const [n, f] of all.entries()) {
      text.textContent = tn('media.adding', all.length, {i: n + 1, n: all.length}); if (all.length > 1) bar.value = n;
      if (FA.family !== fam) break;
      if (max && f.size > max) { problems.push(t('media.tooBig', {name: f.name, size: FA.size(f.size), max: FA.size(max)})); continue; }
      try { await f.slice(0, 1).arrayBuffer(); } catch { problems.push(t('media.unreadable', {name: f.name})); continue; } /* folders, files gone from a cloud drive */
      const type = mimeOf(f), main = type.split('/')[0], kind = main === 'image' && !asDocument ? 'photo' : main === 'video' ? 'video' : 'document';
      const id = FA.id('i'), pic = await preview(f), store = {[id]: f.type === type ? f : f.slice(0, f.size, type)}; if (pic) store[id + '-thumb'] = pic.thumb;
      const item = {id, kind, title: titleFrom(f.name).slice(0, FA.SHORT), date: '', notes: '', name: f.name.slice(0, FA.SHORT), type, size: f.size, added: new Date().toISOString(), thumb: !!pic};
      if (pic) item.ratio = pic.ratio;
      if (!await FA.change(s => { s.items[id] = {...item, people: personIds.filter(p => s.people[p])}; }, {files: store, onprogress: share => {
        const what = tn('media.adding', all.length, {i: n + 1, n: all.length}); bar.value = n + share;
        text.textContent = f.size > 5e6 ? t('media.adding.share', {text: what, share: new Intl.NumberFormat(FA.lang, {style: 'percent'}).format(Math.floor(share * 100) / 100)}) : what; }})) { failed = FA.failed; break; }
      ids.push(id);
    }
  } finally { clearTimeout(timer); box.remove(); }
  if (FA.family !== fam) return ids;
  const first = FA.state.items[ids[0]];
  const note = failed ? (all.length > 1 ? t('media.partly', {n: ids.length, all: all.length}) + ' ' : '') + failed : !first ? '' : ids.length > 1 ? t('media.added.many', {n: ids.length}) : tx(first.title) ? t('media.added', {title: tx(first.title)}) : t('media.added.' + first.kind);
  const single = ids.length === 1, now = details && single && first;
  const message = [now ? '' : note, ...problems.slice(0, 2)].filter(Boolean).join(' ');
  if (now) editItem(first.id);
  if (message) FA.toast(message, first && !now ? {label: t(single ? 'media.details.add' : 'media.show'), run: () => single ? editItem(first.id) : FA.openItem(first.id, ids)} : null);
  return ids;
}

const picker = el('input', {type: 'file', multiple: true, hidden: true, 'aria-hidden': 'true', tabIndex: -1}); document.body.append(picker);
let picked = null; picker.addEventListener('change', () => { const files = [...picker.files]; picker.value = ''; if (files.length) picked?.(files); });
const pick = (accept, then) => { picker.accept = accept; picker.value = ''; picked = then; picker.click(); };
const addButton = (kind, personIds, details, main) => { if (!FA.canEdit()) return null; const text = t(kind ? 'media.add.' + kind : 'media.add');
  return el(main ? 'button.btn.main' : 'button.btn.media-add', {type: 'button', 'aria-label': text, onclick: () => pick(kind === 'photo' ? 'image/*' : kind === 'video' ? 'video/*' : '', files => FA.upload(files, personIds, {asDocument: kind === 'document', details}))},
    icon('plus'), main ? text : t('add')); };
const hasFiles = e => e.dataTransfer?.types.includes('Files');
const dropZone = (node, personIds, details) => { let timer;
  node.addEventListener('dragover', e => { if (!hasFiles(e) || !FA.canEdit()) return; e.preventDefault(); node.classList.add('media-dropping'); clearTimeout(timer); timer = setTimeout(() => node.classList.remove('media-dropping'), 250); });
  node.addEventListener('drop', e => { if (!hasFiles(e) || !FA.canEdit()) return; e.preventDefault(); const files = [...e.dataTransfer.files]; if (files.length) FA.upload(files, personIds, {details}); }); };
/* A file dropped beside a drop area must not replace the page */
for (const type of ['dragover', 'drop']) addEventListener(type, e => { if (hasFiles(e) && !e.defaultPrevented) { e.preventDefault(); if (type === 'dragover') e.dataTransfer.dropEffect = 'none'; } });

/* ---------- walls and lists ---------- */
const seen = new Set(), jobs = new WeakMap(); /* pictures shown before load at once, so that a redraw does not flicker */
const eye = new IntersectionObserver(rows => { for (const r of rows) if (r.isIntersecting) { eye.unobserve(r.target); jobs.get(r.target)?.(); } }, {rootMargin: '400px', scrollMargin: '400px'});
const ratios = new Map(), ratioOf = i => Math.min(4, Math.max(.4, i.ratio || ratios.get(i.id) || 4 / 3));
function picture(item, onratio) {
  const img = el('img', {alt: '', draggable: false});
  const load = () => FA.show(img, item, true, () => img.replaceWith(icon(item.kind)));
  img.addEventListener('load', () => { seen.add(item.id); if (!item.ratio && img.naturalWidth && !ratios.has(item.id)) { ratios.set(item.id, img.naturalWidth / img.naturalHeight); onratio?.(); } });
  if (seen.has(item.id)) load(); else { jobs.set(img, load); eye.observe(img); }
  return img;
}
const draws = {
  photo: (items, ids) => el('div.media-wall', {}, items.map(i => {
    const b = el('button.media-photo', {type: 'button', 'aria-label': label(i), title: tx(i.title) || null, onclick: () => FA.openItem(i.id, ids)});
    const shape = () => b.style.setProperty('--ratio', hasPicture(i) ? ratioOf(i) : 1); shape();
    b.append(hasPicture(i) ? picture(i, shape) : el('span.media-nopic', {}, icon('photo'), el('span', {}, tx(i.title) || i.name || label(i)))); return b; })),
  video: (items, ids) => el('div.media-videos', {}, items.map(i => { const frame = el('span.media-frame');
    const shape = () => frame.style.setProperty('--ratio', Math.min(16 / 9, Math.max(4 / 3, ratioOf(i)))); shape();
    frame.append(...[hasPicture(i) ? picture(i, shape) : null, el('span.media-play', {}, icon('play'))].filter(Boolean));
    return el('button.media-video', {type: 'button', onclick: () => FA.openItem(i.id, ids)}, frame, el('span.media-name', {}, label(i)), tx(i.title) && tx(i.date) ? el('small', {}, tx(i.date)) : null); })),
  document: (items, ids) => el('div.media-docs', {}, items.map(i => el('button.media-doc', {type: 'button', onclick: () => FA.openItem(i.id, ids)},
    el('span.media-docpic', {}, hasPicture(i) ? picture(i) : icon('document')), el('span.media-doctext', {}, el('span.media-name', {}, label(i)), el('small', {}, typeLabel(i))), tx(i.date) && tx(i.title) ? el('span.media-date', {}, tx(i.date)) : null))),
};

/* Videos come first, because a wall of photos would push them out of sight; empty parts come last. The portrait is already at the top of the page. */
FA.mediaSection = personId => {
  const of = Object.fromEntries(KINDS.map(k => [k, FA.itemsOf(personId, k)])), face = FA.person(personId)?.portrait, order = ['video', 'photo', 'document'].sort((a, b) => !of[a].length - !of[b].length);
  of.photo.sort((a, b) => (a.id === face) - (b.id === face));
  /* Someone who cannot add anything sees only the parts that have something in them. */
  if (!FA.canEdit()) { order.splice(0, 3, ...order.filter(k => of[k].length)); if (!order.length) return null; }
  const node = el('div.media-section', {'aria-label': t('media.files'), role: 'group'}, order.map(kind => {
    const items = of[kind], ids = items.map(i => i.id);
    return el('section.media-part', {}, el('div.media-head', {}, el('h3', {}, t('media.' + kind)), el('span.media-count', {}, items.length || t('media.none')), addButton(kind, [personId])), items.length ? draws[kind](items, ids) : null);
  }));
  dropZone(node, [personId]); return node;
};

/* ---------- details, portrait, delete ---------- */
function editItem(id) {
  const i = FA.state.items[id]; if (!i || !FA.canEdit()) return;
  const people = FA.pickPeople?.(i.people), image = showAs(i) === 'image' && i.kind !== 'video';
  const where = image && el('select', {name: 'kind'}, ['photo', 'document'].map(k => el('option', {value: k, selected: k === i.kind}, t('media.' + k))));
  FA.form({title: t('media.edit'), fields: [
    FA.field(t('media.title'), el('input', {name: 'title', value: tx(i.title), maxLength: FA.SHORT, autocomplete: 'off'})),
    FA.field(t('media.date'), el('input', {name: 'date', value: tx(i.date), maxLength: FA.SHORT, autocomplete: 'off'}), t('media.date.hint')),
    people && el('div.field', {role: 'group', 'aria-label': t('media.people')}, el('span', {}, t('media.people')), people),
    FA.field(t('media.notes'), el('textarea', {name: 'notes', value: tx(i.notes), maxLength: FA.LONG})),
    where && FA.field(t('media.keepIn'), where)].filter(Boolean),
  onsave: async v => { const tagged = people?.value(), were = i.people, added = tagged?.filter(p => !were.includes(p)), gone = tagged && were.filter(p => !tagged.includes(p));
    return FA.change(s => { const x = s.items[id]; if (!x) FA.gone(); for (const k of ['title', 'date', 'notes']) if (tx(i[k]) !== v[k]) x[k] = v[k]; if (tagged) x.people = [...x.people.filter(p => !gone.includes(p)), ...added.filter(p => s.people[p] && !x.people.includes(p))]; if (v.kind && v.kind !== i.kind) x.kind = v.kind; }); }});
}
/* Undo that touches only this change, because other files may have been added meanwhile */
const undoable = async (text, fn, back) => { const fam = FA.family, ok = await FA.change(fn); if (ok) FA.toast(text, {label: t('undo'), run: () => FA.family === fam && FA.change(back)}); return ok; };
function choosePortrait(item) {
  const set = p => { const old = p.portrait ?? null, id = p.id; undoable(t('media.portrait.done', {name: FA.fullName(p)}), s => { if (!s.items[item.id]) FA.gone(); s.people[id].portrait = item.id; }, s => { if (s.people[id]) s.people[id].portrait = s.items[old] ? old : null; }); };
  const people = item.people.map(FA.person).filter(Boolean);
  if (people.length === 1) set(people[0]); else FA.actions(t('media.portrait.whose'), people.map(p => ({icon: 'person', label: FA.fullName(p), sub: FA.years(p), run: () => set(p)})));
}

/* ---------- saving copies ---------- */
let viewer = null;
/* The browser takes over from here: it asks where to save, shows the progress and says when it is done. */
const offer = (href, filename) => { const a = el('a', {href, download: filename}); document.body.append(a); a.click(); a.remove(); };
FA.saveCopy = (blob, filename) => { const url = URL.createObjectURL(blob); offer(url, filename); setTimeout(() => URL.revokeObjectURL(url), 600000); };
async function saveItem(i) {
  try { if (!await FA.hasFile(i)) return FA.toast(t('media.missing'));
    const ext = extOf(i.name) || Object.keys(MIME).find(k => MIME[k] === i.type), name = i.name || label(i).replace(/[\\/:*?"<>|]/g, '-') + (ext ? '.' + ext : '');
    offer(`${await FA.url(i)}&download=${encodeURIComponent(name)}`, name);
  } catch (e) { console.warn(e); FA.toast(t('media.save.fail')); }
}

/* ---------- PDF ---------- */
const PDFJS = 'vendor/pdfjs/'; let pdfjs = null;
const loadPdfjs = () => pdfjs ??= new Promise((ok, no) => { const s = el('script', {src: PDFJS + 'pdf.min.js'});
  s.onload = () => { if (!window.pdfjsLib) return no(new Error('pdf.js')); pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; ok(pdfjsLib); }; s.onerror = () => no(new Error('pdf.js did not load')); document.head.append(s);
}).catch(e => { pdfjs = null; throw e; });
/* Pages are drawn when they come near and dropped when they are far, so that long files fit a phone's memory. */
async function pdfPages(url, onclean, alive) {
  const lib = await loadPdfjs(), task = lib.getDocument({url, isEvalSupported: false});
  onclean(() => task.destroy()); const doc = await task.promise, one = (await doc.getPage(1)).getViewport({scale: 1});
  const scroll = el('div.media-paper', {tabIndex: 0}), near = new Set();
  const io = new IntersectionObserver(rows => { for (const r of rows) { const p = r.target; if (r.isIntersecting) { near.add(p); draw(p); } else { near.delete(p); p.replaceChildren(); } } }, {root: scroll, rootMargin: '800px'});
  onclean(() => io.disconnect());
  const draw = async p => { if (p.firstChild) return; const c = el('canvas'); p.append(c);
    try { const page = await doc.getPage(+p.dataset.page), base = page.getViewport({scale: 1}); p.style.aspectRatio = `${base.width}/${base.height}`;
      if (!alive() || !near.has(p) || !c.isConnected) return; const v = page.getViewport({scale: p.clientWidth * Math.min(2, devicePixelRatio || 1) / base.width}); c.width = v.width; c.height = v.height;
      await page.render({canvasContext: c.getContext('2d'), viewport: v}).promise;
    } catch (e) { if (alive()) console.error(e); } };
  for (let n = 1; n <= doc.numPages; n++) { const p = el('div.media-page', {role: 'img', 'aria-label': t('media.page', {i: n, n: doc.numPages}), 'data-page': n}); p.style.aspectRatio = `${one.width}/${one.height}`; scroll.append(p); io.observe(p); }
  return scroll;
}
const readText = async blob => { const buf = await blob.slice(0, 500000).arrayBuffer(), utf8 = new TextDecoder('utf-8', {fatal: true});
  try { return utf8.decode(buf, {stream: true}); } catch { return new TextDecoder(new Uint8Array(buf)[0] === 0xff ? 'utf-16le' : 'windows-1252').decode(buf); } };

/* ---------- viewer ---------- */
FA.viewerChanged = () => viewer?.changed();
FA.openItem = (id, list) => {
  const ids = [...new Set(list?.includes(id) ? list : [id])].filter(x => FA.state.items[x]); if (!ids.includes(id)) return;
  viewer?.close(); let at = ids.indexOf(id), run = 0, clean = [], zoomed = null;
  const count = el('span.media-pos', {'aria-live': 'polite'}), stage = el('div.media-stage'), panel = el('div.media-info');
  const step = by => { if (ids[at + by]) { at += by; show(); } };
  const nav = (by, name) => el('button.icon-btn.media-' + name, {type: 'button', 'aria-label': t('media.' + name), onclick: () => step(by)}, icon(by < 0 ? 'back' : 'next'));
  const prev = nav(-1, 'prev'), next = nav(1, 'next');
  const d = el('dialog.media-viewer', {tabIndex: -1, 'aria-label': t('media.files')}, el('div.media-top', {}, prev, count, next, el('button.icon-btn.media-close', {type: 'button', 'aria-label': t('close'), onclick: () => d.close()}, icon('close'))), stage, panel);
  d.dataset.form = '1';
  const sweep = () => { run++; zoomed = null; for (const f of clean.splice(0)) f(); };

  const fileCard = (item, why) => el('div.media-file', {}, icon(item.kind), el('strong', {}, item.name || label(item)), el('span', {}, [typeLabel(item), item.size ? FA.size(item.size) : ''].filter(Boolean).join(', ')), why ? el('p', {}, why) : null,
    why === t('media.missing') ? null : el('button.btn', {type: 'button', onclick: () => saveItem(item)}, icon('save'), t('media.save')));
  async function content(item, alive) {
    const as = showAs(item); if (as === 'other') return fileCard(item, t('media.cannot.other'));
    if (as === 'text') { const max = 500000, blob = await FA.file(item, false, max); if (!blob) return fileCard(item, t('media.missing'));
      return el('div.media-paper', {tabIndex: 0}, el('pre', {}, await readText(blob)), item.size > max ? el('p', {}, t('media.cut')) : null); }
    const url = await FA.url(item); if (as === 'pdf' && url) return pdfPages(url, f => alive() ? clean.push(f) : f(), alive);
    /* Damaged backups may contain entries without a file. */
    const why = async () => t(await FA.hasFile(item).catch(() => true) ? 'media.cannot.' + as : 'media.missing');
    const failed = async () => { const card = fileCard(item, await why()); if (alive()) stage.replaceChildren(card); };
    if (as === 'pdf') return fileCard(item, await why());
    const play = (tag, more) => { const v = el(tag, {controls: true, preload: 'metadata', ...more}); FA.show(v, item, false, failed); return v; };
    if (as === 'video') return play('video', {playsInline: true, poster: hasPicture(item) && await FA.url(item, true) || null});
    if (as === 'audio') return el('div.media-file', {}, icon('play'), el('strong', {}, label(item)), play('audio'));
    /* The small preview shows at once and is swapped for the full picture; it stays if this browser cannot read the original */
    const img = el('img.media-big', {alt: label(item), draggable: false}), big = el('img'), small = item.thumb ? await FA.url(item, true) : '';
    const load = u => { big.src = u; return big.decode(); };
    const full = load(url).catch(async () => load(await FA.url(item, false, true))).then(() => { img.src = big.src; img.classList.toggle('media-natural', !/svg/.test(item.type)); return true; }, () => false);
    if (small) img.src = small; else if (!await full) return fileCard(item, await why());
    if (alive()) { zoomed = img; view = {s: 1, x: 0, y: 0}; } return img;
  }
  function arrows() {
    count.textContent = ids.length > 1 ? t('media.position', {i: at + 1, n: ids.length}) : ''; prev.hidden = next.hidden = ids.length < 2;
    const lost = [prev, next].includes(document.activeElement); prev.disabled = !at; next.disabled = at === ids.length - 1; if (lost && document.activeElement?.disabled !== false) d.focus();
  }
  async function show() {
    sweep(); const mine = run, alive = () => mine === run, item = FA.state.items[ids[at]]; if (!item) return d.close();
    arrows();
    info(); stage.replaceChildren(); const wait = setTimeout(() => alive() && stage.replaceChildren(el('p.media-wait', {}, t('media.loading'))), 300);
    let node; try { node = await content(item, alive); } catch (e) { if (alive()) console.error(e); node = fileCard(item, t(showAs(item) === 'pdf' && e.name !== 'MissingPDFException' ? 'media.cannot.pdf' : e.name === 'MissingPDFException' ? 'media.missing' : 'media.save.fail')); }
    clearTimeout(wait); if (alive()) stage.replaceChildren(node);
  }
  let drawn = '';
  const sign = () => { const i = FA.state.items[ids[at]]; return JSON.stringify([i, i?.people.map(p => FA.person(p)), FA.canEdit(), FA.lang]); };
  /* After every redraw of the page: the item may have been changed or deleted, here or by someone else. */
  function changed() {
    const now = ids[at]; ids.splice(0, ids.length, ...ids.filter(x => FA.state.items[x]));
    if (!ids.length) return d.close(); if (ids.includes(now)) { at = ids.indexOf(now); arrows(); if (sign() !== drawn) info(); } else { at = Math.min(at, ids.length - 1); show(); }
  }
  function info() {
    const item = FA.state.items[ids[at]]; if (!item) return; drawn = sign(); const can = FA.canEdit(), people = item.people.map(FA.person).filter(Boolean), portrait = can && showAs(item) === 'image' && hasPicture(item) && people.length;
    const act = (name, text, fn, cls = '') => el('button.media-act' + cls, {type: 'button', onclick: fn}, icon(name), text);
    panel.replaceChildren(el('h2', {}, label(item)), ...[tx(item.title) && tx(item.date) ? el('p.media-when', {}, tx(item.date)) : null, tx(item.notes) ? el('p.media-notes', {}, tx(item.notes)) : null,
      people.length ? el('div.media-tagged', {'aria-label': t('media.people.short'), role: 'group'}, people.map(p => el('a', {href: '#person-' + p.id, onclick: () => d.close()}, FA.portrait(p), FA.fullName(p)))) : null,
      el('div.media-acts', {}, can && act('edit', t('media.edit'), () => editItem(item.id)), portrait ? act('person', t('media.portrait'), () => choosePortrait(FA.state.items[item.id])) : null,
        act('save', t('media.save'), () => saveItem(item)), can && act('trash', t('delete'), () => remove(item), '.media-del'))].filter(Boolean));
  }
  async function remove(item) {
    const id = item.id, i = at, fam = FA.family; let kept, whose;
    if (!await FA.change(s => { if (!s.items[id]) return; kept = JSON.stringify(s.items[id]); whose = Object.values(s.people).filter(p => p.portrait === id).map(p => p.id); delete s.items[id]; for (const p of whose) s.people[p].portrait = null; }) || !kept) return;
    const back = async () => { if (FA.family !== fam) return; const old = JSON.parse(kept);
      const ok = await FA.change(s => { s.items[id] = {...old, people: old.people.filter(p => s.people[p])}; for (const p of whose) if (s.people[p] && !s.people[p].portrait) s.people[p].portrait = id; });
      if (ok && d.open) { ids.splice(i, 0, id); at = ids.indexOf(id); show(); } };
    setTimeout(() => FA.toast(t('media.deleted.' + item.kind), {label: t('undo'), run: back}));
  }

  /* Fingers: pinch or double tap to zoom, drag to move, swipe to the next one */
  let view = {s: 1, x: 0, y: 0}, start = null, tap = 0; const fingers = new Map();
  const place = () => { const w = stage.clientWidth, h = stage.clientHeight; view.s = Math.min(6, view.s); if (view.s <= 1.02) view = {s: 1, x: 0, y: 0};
    view.x = Math.min(0, Math.max(w * (1 - view.s), view.x)); view.y = Math.min(0, Math.max(h * (1 - view.s), view.y)); zoomed.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.s})`; zoomed.classList.toggle('media-zoomed', view.s > 1); };
  const zoomAt = (px, py, s) => { const k = s / view.s; view = {s, x: px - (px - view.x) * k, y: py - (py - view.y) * k}; place(); };
  const mid = () => { const [a, b] = [...fingers.values()], r = stage.getBoundingClientRect(); return {x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top, gap: Math.hypot(a.x - b.x, a.y - b.y) || 1}; };
  stage.addEventListener('pointerdown', e => { const media = e.target.closest('video,audio,button'); if (media && (media.tagName !== 'VIDEO' || e.clientY > media.getBoundingClientRect().bottom - 90)) return;
    fingers.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (zoomed) stage.setPointerCapture(e.pointerId); start = fingers.size === 1 ? {x: e.clientX, y: e.clientY} : null; });
  stage.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; const before = zoomed && fingers.size === 2 && mid(), dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; if (!zoomed) return;
    if (before) { const now = mid(); view.x += now.x - before.x; view.y += now.y - before.y; zoomAt(now.x, now.y, Math.max(1, view.s * now.gap / before.gap)); } else if (view.s > 1) { view.x += dx; view.y += dy; place(); } });
  const lift = e => { if (!fingers.delete(e.pointerId) || !start || e.type === 'pointercancel') { start = null; return; }
    const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
    if (Math.hypot(dx, dy) < 10) { if (!zoomed) return; const now = Date.now(); if (now - tap < 320) { tap = 0; const r = stage.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, view.s > 1 ? 1 : 2.5); } else tap = now; }
    else if (e.pointerType !== 'mouse' && view.s === 1 && Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1); };
  stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);
  d.addEventListener('keydown', e => { if (e.target.closest('video,audio') || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); });

  const leave = () => d.close(); addEventListener('hashchange', leave);
  viewer = {changed, close: leave}; const me = viewer;
  FA.modal(d, () => { sweep(); removeEventListener('hashchange', leave); if (viewer === me) viewer = null; });
  show(); return d;
};

/* ---------- the whole archive ---------- */
const filter = {kind: '', who: '', q: ''}; let ui = null;
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const matches = (i, words) => { const text = plain([tx(i.title), tx(i.notes), tx(i.date), i.name || '', ...i.people.map(p => FA.fullName(FA.person(p)))].join(' ')); return words.every(w => text.includes(w)); };
function results() {
  const all = Object.values(FA.state.items).length, words = plain(filter.q).split(/\s+/).filter(Boolean);
  const items = FA.itemsOf(filter.who === '-' ? null : filter.who, filter.kind).filter(i => (filter.who !== '-' || !i.people.length) && matches(i, words));
  ui.bar.hidden = !all;
  if (!items.length) return ui.out.replaceChildren(el('div.media-empty', {}, FA.sprig?.('leaf') || '', el('p', {}, t(all ? 'media.nomatch' : FA.canEdit() ? 'media.empty' : 'media.empty.view')),
    all ? el('button.btn', {type: 'button', onclick: () => { Object.assign(filter, {kind: '', who: '', q: ''}); ui.search.value = ''; ui.sync(); results(); ui.search.focus(); }}, t('media.clear')) : null));
  /* A portrait of one person goes to the portraits at the end, so that the decades show what happened */
  const faces = new Set(Object.values(FA.state.people).map(p => p.portrait)), isFace = i => i.kind === 'photo' && i.people.length === 1 && faces.has(i.id);
  const groups = new Map(); for (const i of [...items.filter(i => !isFace(i)), ...items.filter(isFace)]) { const y = FA.year(i.date), key = isFace(i) ? 'faces' : y ? y.slice(0, 3) + '0' : ''; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(i); }
  const parts = [...groups].map(([key, g]) => [key, KINDS.map(k => [k, g.filter(i => i.kind === k)]).filter(x => x[1].length)]), ids = parts.flatMap(p => p[1].flatMap(x => x[1].map(i => i.id)));
  ui.out.replaceChildren(...parts.map(([key, kinds]) => { const n = Object.fromEntries(kinds.map(([k, g]) => [k, g.length])), few = key !== 'faces' && (n.photo || 0) < 5;
    const node = el('section.media-decade', {}, el('h3', {}, key === 'faces' ? t('media.portraits') : key ? t('media.decade', {d: key}) : t('media.undated')), kinds.map(([k, g]) => draws[k](g, ids)));
    node.classList.toggle('few', few); node.classList.toggle('faces', key === 'faces');
    node.style.setProperty('--p', key === 'faces' ? 9 : n.photo || 0); node.style.setProperty('--v', n.video || 0); node.style.setProperty('--d', n.photo || n.video ? 0 : 2); return node; }));
}
const key = () => [FA.lang, FA.family.id, FA.canEdit()].join(); let of = null;
function build(root) {
  if (of !== FA.family) { of = FA.family; Object.assign(filter, {kind: '', who: '', q: ''}); }
  const tabs = el('div.media-tabs', {role: 'group', 'aria-label': t('media.kind')}, ['', ...KINDS].map(k => el('button', {type: 'button', 'data-kind': k, onclick: () => { filter.kind = k; ui.sync(); results(); }}, t(k ? 'media.' + k : 'media.all'))));
  const who = el('select', {'aria-label': t('media.people.short'), onchange: () => { filter.who = who.value; results(); }});
  const search = el('input', {type: 'search', value: filter.q, 'aria-label': t('media.search'), placeholder: t('media.search'), autocomplete: 'off', oninput: () => { filter.q = search.value; results(); }});
  const sync = () => { if (filter.who && filter.who !== '-' && !FA.person(filter.who)) filter.who = '';
    const people = Object.values(FA.state.people).map(p => [p.id, [FA.fullName(p), FA.years(p)].filter(Boolean).join(', ')]).sort((a, b) => a[1].localeCompare(b[1], FA.lang));
    who.replaceChildren(...[['', t('media.who.all')], ['-', t('media.who.none')], ...people].map(([value, text]) => el('option', {value}, text))); who.value = filter.who;
    for (const b of tabs.children) b.setAttribute('aria-pressed', b.dataset.kind === filter.kind); };
  const bar = el('div.media-bar', {}, tabs, who, el('div.media-search', {}, icon('search'), search)), out = el('div.media-decades');
  const page = el('div.media-view', {}, el('div.media-viewhead', {}, el('h2', {}, t('nav.media')), addButton('', [], true, true)), bar, out);
  if (!root.dataset.drop) { root.dataset.drop = '1'; dropZone(root, [], true); }
  root.replaceChildren(page); ui = {key: key(), page, bar, out, search, sync};
}
FA.view('media', root => { if (!ui || ui.key !== key() || !ui.page.isConnected) build(root); ui.sync(); results(); });
})();
