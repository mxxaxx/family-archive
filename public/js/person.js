/* A family member's page, the forms to add, change and connect people, and the people picker. */
(() => {
const {el, t, tx} = FA;
FA.strings({
  'person.back': ['Back to the tree', 'Zum Stammbaum'],
  'person.born': ['Born', 'Geboren'], 'person.died': ['Died', 'Gestorben'], 'person.nee': ['née {name}', 'geb. {name}'],
  'person.more': ['Read more', 'Weiterlesen'], 'person.less': ['Show less', 'Weniger anzeigen'], 'person.showPortrait': ['Open the portrait', 'Porträt öffnen'],
  'person.relatives': ['Relatives', 'Verwandte'], 'person.addRelative': ['Add relative', 'Verwandte hinzufügen'],
  'person.noRelatives': ['No relatives added yet.', 'Noch keine Verwandten eingetragen.'],
  'person.parents.one': ['Parent', 'Elternteil'], 'person.parents.many': ['Parents', 'Eltern'],
  'person.partners.one': ['Partner', 'Partner'], 'person.partners.many': ['Partners', 'Partner'],
  'person.children.one': ['Child', 'Kind'], 'person.children.many': ['Children', 'Kinder'],
  'person.siblings.one': ['Sibling', 'Geschwister'], 'person.siblings.many': ['Siblings', 'Geschwister'],
  'person.halfSiblings.one': ['Half-sibling', 'Halbgeschwister'], 'person.halfSiblings.many': ['Half-siblings', 'Halbgeschwister'],
  'person.open': ['Open page', 'Seite öffnen'],
  'person.new': ['Add person', 'Person hinzufügen'], 'person.edit': ['Edit person', 'Person bearbeiten'], 'person.delete': ['Delete person', 'Person löschen'],
  'person.deleted': ['{name} deleted', '{name} gelöscht'], 'person.added': ['{name} added', '{name} hinzugefügt'], 'person.show': ['Open', 'Öffnen'],
  'person.add.parent': ['Add parent', 'Elternteil hinzufügen'], 'person.add.partner': ['Add partner', 'Partner oder Partnerin hinzufügen'],
  'person.add.child': ['Add child', 'Kind hinzufügen'], 'person.add.sibling': ['Add sibling', 'Bruder oder Schwester hinzufügen'],
  'person.for.parent': ['Parent of {name}', 'Elternteil von {name}'], 'person.for.partner': ['Partner of {name}', 'Partner oder Partnerin von {name}'],
  'person.for.child': ['Child of {name}', 'Kind von {name}'], 'person.for.sibling': ['Brother or sister of {name}', 'Bruder oder Schwester von {name}'],
  'person.parentsFull': ['Both parents are already there: {names}', 'Beide Eltern sind schon eingetragen: {names}'],
  'person.first': ['First name', 'Vorname'], 'person.last': ['Last name', 'Nachname'], 'person.birthName': ['Birth name', 'Geburtsname'],
  'person.birthName.hint': ['Only if it was different', 'Nur falls er anders war'],
  'person.date.hint': ['For example 14.03.1948, 1948 or ca. 1890', 'Zum Beispiel 14.03.1948, 1948 oder ca. 1890'],
  'person.birthplace': ['Place of birth', 'Geburtsort'], 'person.bio': ['Story', 'Lebensgeschichte'],
  'person.bio.hint': ['Work, places, habits, whatever you want to remember', 'Beruf, Orte, Eigenheiten, alles, was du festhalten möchtest'],
  'person.needName': ['Enter a first or last name.', 'Gib einen Vor- oder Nachnamen ein.'],
  'person.badDates': ['The date of death is before the date of birth. Check both dates.', 'Das Sterbedatum liegt vor dem Geburtsdatum. Prüfe beide Angaben.'],
  'person.portrait': ['Portrait', 'Porträt'], 'person.portrait.none': ['No photo', 'Kein Foto'], 'person.portrait.new': ['New photo', 'Neues Foto'],
  'person.portrait.of': ['Portrait of {name}', 'Porträt von {name}'], 'person.upload': ['Add photo', 'Foto hinzufügen'],
  'person.portrait.bad': ['This photo cannot be shown here. Choose a JPEG or PNG file.', 'Dieses Foto lässt sich hier nicht anzeigen. Wähle eine JPEG- oder PNG-Datei.'],
  'person.links': ['Connections', 'Verbindungen'],
  'person.links.hint': ['If you remove a connection, both people stay in the archive.', 'Wenn du eine Verbindung löst, bleiben beide Personen im Archiv.'],
  'person.unlink': ['Remove', 'Lösen'], 'person.keep': ['Keep', 'Behalten'],
  'person.unlink.label': ['Remove connection to {name}', 'Verbindung zu {name} lösen'], 'person.keep.label': ['Keep connection to {name}', 'Verbindung zu {name} behalten'],
  'person.unlinked': ['Will be removed when you save', 'Wird beim Speichern gelöst'],
  'person.unlinked.kids': ['Will be removed when you save. {name} will then be the only parent of {kids}.', 'Wird beim Speichern gelöst. {name} ist dann der einzige Elternteil von {kids}.'],
  'person.mode.new': ['New person', 'Neue Person'], 'person.mode.old': ['Someone already in the tree', 'Jemand aus dem Stammbaum'],
  'person.pickOne': ['Choose a person.', 'Wähle eine Person aus.'],
  'person.pick.hint': ['Only people who can have this connection are listed.', 'Hier stehen nur Personen, für die diese Verbindung möglich ist.'],
  'person.other': ['Other parent', 'Anderer Elternteil'], 'person.other.none': ['Unknown or someone else', 'Unbekannt oder jemand anderes'],
  'person.alsoParent': ['Also a parent of {names}', 'Auch Elternteil von {names}'],
  'person.search': ['Search by name', 'Nach Namen suchen'], 'person.noMatch': ['No one found', 'Niemand gefunden'],
});
const names = ids => new Intl.ListFormat(FA.lang).format(ids.map(id => FA.fullName(FA.person(id))));

/* ---------- families. These run inside FA.change, where s is FA.state ---------- */
/* Comparable date: "19480314", or "1948" when only the year is known. */
const dateKey = v => { const m = tx(v).match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/), i = tx(v).match(/(\d{4})-(\d\d)-(\d\d)/);
  return m ? m[3] + m[2].padStart(2, 0) + m[1].padStart(2, 0) : i ? i.slice(1).join('') : FA.year(v); };
const earlier = (a, b) => { const n = Math.min(a.length, b.length); return n > 0 && a.slice(0, n) < b.slice(0, n); };
/* Puts a child into a family at its place in birth order. */
const place = (s, f, id) => { const key = dateKey(s.people[id].born), rest = f.children.filter(x => x !== id), i = rest.findIndex(x => earlier(key, dateKey(s.people[x].born)));
  rest.splice(i < 0 ? rest.length : i, 0, id); f.children = rest; };
const newFamily = (s, partners) => { const id = FA.id('f'); return s.families[id] = {id, partners, children: []}; };
const samePair = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const familyOf = (s, partners) => Object.values(s.families).find(f => samePair(f.partners, partners)) || newFamily(s, partners);
/* One family per couple, and none that connects fewer than two people. */
const tidy = s => {
  const couples = [];
  for (const f of Object.values(s.families)) {
    const twin = f.partners.length === 2 && couples.find(c => samePair(c.partners, f.partners));
    if (twin) { f.children.forEach(c => place(s, twin, c)); delete s.families[f.id]; }
    else if (f.partners.length + f.children.length < 2) delete s.families[f.id];
    else couples.push(f);
  }
};
const oneParentFamilies = id => FA.partnerFamilies(id).filter(f => f.partners.length === 1 && f.children.length);
/* Everything is checked again here, because someone else may have changed the family since the form was opened. */
const link = (s, id, kind, x, {other, alsoParent}) => {
  if (!s.people[id] || !s.people[x] || (other && !s.people[other]) || !candidates(id, kind).includes(x) || (kind === 'parent' && FA.parents(id).length > 1)) FA.gone();
  if (kind === 'child') place(s, familyOf(s, [id, other].filter(Boolean)), x);
  if (kind === 'partner') { if (alsoParent) oneParentFamilies(id).forEach(f => f.partners.push(x)); familyOf(s, [id, x]); }
  if (kind === 'parent') { const f = FA.parentFamily(id) || newFamily(s, []); f.partners.push(x); place(s, f, id); }
  if (kind === 'sibling') { const f = FA.parentFamily(id) || FA.parentFamily(x) || newFamily(s, []); if (!f.children.includes(id)) place(s, f, id); place(s, f, x); }
  tidy(s);
};
const unlink = (s, id, kind, x) => {
  if (kind === 'children') return unlink(s, x, 'parents', id);
  if (kind === 'partners') { for (const f of FA.partnerFamilies(id)) f.partners = f.partners.filter(p => p !== x); return; }
  const f = FA.parentFamily(id); if (!f) return;
  const rest = f.partners.filter(p => p !== x); f.children = f.children.filter(c => c !== id);
  if (rest.length) place(s, familyOf(s, rest), id);
};
/* People who may be linked: no loops, no second set of parents, no one who is already this close. */
const candidates = (id, kind) => {
  const parents = FA.parents(id), partners = FA.partners(id), sibs = FA.siblings(id), out = new Set([id, ...FA.ancestors(id), ...FA.descendants(id), ...partners, ...sibs]);
  if (kind === 'parent') [...parents, ...sibs].forEach(x => FA.descendants(x).forEach(d => out.add(d)));
  if (kind === 'child') partners.forEach(x => FA.ancestors(x).forEach(a => out.add(a)));
  return Object.keys(FA.state.people).filter(x => !out.has(x) && !((kind === 'child' || (kind === 'sibling' && FA.parentFamily(id))) && FA.parentFamily(x)));
};

/* ---------- lists of people with a search box ---------- */
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const peopleList = (ids, chosen, attrs) => {
  const by = id => FA.fullName(FA.person(id)), rows = ids.slice().sort((a, b) => chosen.includes(b) - chosen.includes(a) || by(a).localeCompare(by(b), FA.lang)).map(id => {
    const p = FA.person(id), input = el('input', {...attrs, value: id, checked: chosen.includes(id)});
    return {id, input, text: plain([by(id), tx(p.birthName), FA.years(p)].join(' ')), row: el('label.person-row', {}, input, FA.portrait(p), el('span', {}, by(id), el('small', {}, FA.years(p))))};
  });
  const none = el('p.person-soft', {hidden: rows.length > 0}, t('person.noMatch'));
  const filter = e => { const q = plain(e.target.value.trim()); let n = 0; for (const r of rows) { r.row.hidden = !r.text.includes(q) && !r.input.checked; n += !r.row.hidden; } none.hidden = n > 0; };
  const node = el('div.person-list', {}, rows.length > 7 ? el('input', {type: 'search', placeholder: t('person.search'), 'aria-label': t('person.search'), oninput: filter, onkeydown: e => { if (e.key === 'Enter') e.preventDefault(); }}) : null,
    el('div.person-rows', {}, rows.map(r => r.row), none));
  node.value = () => rows.filter(r => r.input.checked).map(r => r.id);
  return node;
};
FA.pickPeople = (selected = []) => peopleList(Object.keys(FA.state.people), selected, {type: 'checkbox'});

/* ---------- forms ---------- */
const errorLine = () => el('p.person-error', {role: 'alert', hidden: true});
const showError = (line, text, input) => { line.textContent = text; line.hidden = !text; if (text) { input?.focus(); line.scrollIntoView({block: 'nearest'}); } return !text; };
const portraitField = p => {
  const ids = p.id ? FA.itemsOf(p.id, 'photo').map(i => i.id) : []; if (FA.state.items[p.portrait] && !ids.includes(p.portrait)) ids.unshift(p.portrait);
  const option = (value, label, face, on) => el('label.person-face', {title: label}, el('input', {type: 'radio', name: 'portrait', value, checked: on, 'aria-label': label}), face);
  const options = el('div.person-faces', {}, option('', t('person.portrait.none'), FA.portrait({first: p.first, last: p.last}), !ids.includes(p.portrait)),
    ids.map(id => option(id, tx(FA.state.items[id].title) || t('person.portrait'), FA.portrait({portrait: id}), id === p.portrait)));
  const error = errorLine(), node = el('fieldset.person-group', {}, el('legend', {}, t('person.portrait')), options, error);
  const file = el('input', {type: 'file', accept: 'image/*', hidden: true, onchange: () => {
    const f = file.files[0]; file.value = ''; if (!f) return; const img = el('img', {alt: ''}), url = URL.createObjectURL(f);
    img.onload = () => { URL.revokeObjectURL(url); showError(error, ''); node.file = f; options.querySelector('[value=new]')?.parentNode.remove(); options.append(option('new', t('person.portrait.new'), el('span.portrait', {}, img), true)); };
    img.onerror = () => { URL.revokeObjectURL(url); showError(error, t('person.portrait.bad')); }; img.src = url;
  }});
  node.append(file, el('button.btn', {type: 'button', onclick: () => file.click()}, FA.icon('upload'), t('person.upload'))); return node;
};
const TEXTS = ['first', 'last', 'birthName', 'born', 'died', 'birthplace', 'bio'];
/* The inputs for one person. .ok(values) checks them, .save(values, id, then) stores them. */
const personFields = p => {
  const start = {portrait: FA.state.items[p.portrait] ? p.portrait : ''}; for (const k of TEXTS) start[k] = tx(p[k]).trim(); /* save only what was changed here: someone else may have changed the rest */
  const input = {}, field = (name, hint) => { input[name] = el(name === 'bio' ? 'textarea' : 'input', {name, value: tx(p[name]), maxLength: name === 'bio' ? FA.LONG : FA.SHORT, autocomplete: 'off'}); return FA.field(t('person.' + name), input[name], hint && t(hint)); };
  const noName = errorLine(), badDates = errorLine(), portrait = portraitField(p);
  const node = el('div', {}, el('div.row', {}, field('first'), field('last')), noName, field('birthName', 'person.birthName.hint'),
    el('div.row', {}, field('born'), field('died')), el('small.person-hint', {}, t('person.date.hint')), badDates, field('birthplace'), field('bio', 'person.bio.hint'), portrait);
  node.ok = v => { const named = v.first || v.last, order = !earlier(dateKey(v.died), dateKey(v.born));
    showError(badDates, order ? '' : t('person.badDates'), input.died); showError(noName, named ? '' : t('person.needName'), input.first); return named && order; };
  node.save = async (v, id, then) => {
    const files = {}; let item = null;
    if (v.portrait === 'new') { const f = portrait.file, thumb = await FA.makeThumb?.(f).catch(() => null);
      item = {id: FA.id('i'), kind: 'photo', title: t('person.portrait.of', {name: [v.first, v.last].filter(Boolean).join(' ')}).slice(0, FA.SHORT), date: '', notes: '', people: [id], name: f.name, type: f.type, size: f.size, added: new Date().toISOString(), thumb: !!thumb};
      files[item.id] = f; if (thumb) files[item.id + '-thumb'] = thumb; }
    return FA.change(s => {
      if (p.id && !s.people[id]) FA.gone(); const q = s.people[id] ??= {id}, born = tx(q.born);
      for (const k of TEXTS) if (start[k] !== v[k] || q[k] == null) q[k] = v[k];
      if (item) s.items[item.id] = item; else if (v.portrait && v.portrait !== start.portrait && !s.items[v.portrait]) FA.gone();
      if (item || (v.portrait || '') !== start.portrait) q.portrait = item?.id || v.portrait || null; q.portrait ??= null;
      const f = FA.parentFamily(id); if (f && v.born && v.born !== born) place(s, f, id);
      then?.(s);
    }, {files});
  };
  return node;
};
const added = id => { FA.toast(t('person.added', {name: FA.fullName(FA.person(id))}), {label: t('person.show'), run: () => FA.go('person', id)}); FA.focusPerson?.(id); return true; };

FA.addPerson = () => { if (!FA.canEdit()) return; const f = personFields({});
  return FA.form({title: t('person.new'), fields: [f], saveLabel: t('add'), onsave: async v => { const id = FA.id('p'); return f.ok(v) && await f.save(v, id) && added(id); }}); };

const linkRows = id => {
  const gone = new Set(), key = (kind, x) => kind + ' ' + x, kinds = ['parents', 'partners', 'children'], box = el('div');
  if (!FA.parents(id).length) kinds.push('siblings'); /* linked without parents: the only place to undo that */
  const shared = x => FA.children(id).filter(c => FA.parents(c).includes(x) && !gone.has(key('children', c)));
  const draw = () => box.replaceChildren(...kinds.filter(k => FA[k](id).length).map(kind => el('div', {}, el('h3', {}, FA.tn('person.' + kind, FA[kind](id).length)), FA[kind](id).map(x => {
    const p = FA.person(x), name = FA.fullName(p), off = gone.has(key(kind, x)), kids = off && kind === 'partners' ? shared(x) : [];
    return el(off ? 'div.person-row.gone' : 'div.person-row', {}, FA.portrait(p), el('span', {}, el('b', {}, name), el('small', {}, !off ? FA.years(p) : kids.length ? t('person.unlinked.kids', {name: FA.fullName(FA.person(id)), kids: names(kids)}) : t('person.unlinked'))),
      el('button.btn', {type: 'button', 'data-link': key(kind, x), 'aria-label': t(off ? 'person.keep.label' : 'person.unlink.label', {name}), onclick: e => { off ? gone.delete(key(kind, x)) : gone.add(key(kind, x)); const k = e.currentTarget.dataset.link; draw(); [...box.querySelectorAll('button')].find(b => b.dataset.link === k)?.focus(); }}, t(off ? 'person.keep' : 'person.unlink')));
  }))));
  draw(); if (!box.firstChild) return null;
  const node = el('fieldset.person-group', {}, el('legend', {}, t('person.links')), el('small', {}, t('person.links.hint')), box);
  /* Children before partners, so that a child removed here stays with the other parent. */
  node.apply = s => { for (const kind of ['children', 'parents', 'partners', 'siblings']) for (const g of gone) if (g.startsWith(kind + ' ')) unlink(s, id, kind, g.slice(kind.length + 1)); if (gone.size) tidy(s); };
  return node;
};
FA.editPerson = id => { const p = FA.person(id); if (!p || !FA.canEdit()) return; const f = personFields(p), links = linkRows(id);
  const d = FA.form({title: t('person.edit'), fields: [f, links].filter(Boolean), onsave: async v => !!f.ok(v) && f.save(v, id, links?.apply),
    extra: [el('button.btn.danger', {type: 'button', onclick: () => { d.close(); FA.deletePerson(id); }}, t('delete'))]});
  return d; };

FA.deletePerson = async id => { const p = FA.person(id); if (!p || !FA.canEdit()) return; const open = FA.route.person === id;
  const ok = await FA.change(s => {
    delete s.people[id];
    for (const f of Object.values(s.families)) { f.partners = f.partners.filter(x => x !== id); f.children = f.children.filter(x => x !== id); }
    for (const i of Object.values(s.items)) i.people = i.people.filter(x => x !== id);
    tidy(s);
  }, {undo: t('person.deleted', {name: FA.fullName(p)})});
  if (ok && open) FA.go('tree'); return ok; };

const guessLast = (id, kind) => { const p = FA.person(id), kid = FA.person(FA.children(id)[0]);
  return kind === 'sibling' ? tx(p.birthName) || tx(p.last) : kind === 'child' ? tx(kid?.birthName) || tx(kid?.last) || tx(p.last) : ''; };
FA.addRelative = (id, kind) => {
  const p = FA.person(id); if (!p || !FA.canEdit()) return; const parents = FA.parents(id);
  if (kind === 'parent' && parents.length > 1) return FA.toast(t('person.parentsFull', {names: names(parents)}));
  const f = personFields({last: guessLast(id, kind)}), ids = candidates(id, kind), error = errorLine();
  const old = el('div', {hidden: true}, el('p.person-soft', {}, t('person.pick.hint')), peopleList(ids, [], {type: 'radio', name: 'existing'}), error);
  const mode = value => el('label', {}, el('input', {type: 'radio', name: 'mode', value, checked: value === 'new', onchange: () => { f.hidden = value !== 'new'; old.hidden = value === 'new'; }}), t('person.mode.' + value));
  const partners = kind === 'child' ? FA.partners(id) : [], kids = kind === 'partner' ? oneParentFamilies(id).flatMap(x => x.children) : [], sibs = kind === 'parent' ? FA.siblings(id) : [];
  return FA.form({title: t('person.for.' + kind, {name: FA.fullName(p)}), saveLabel: t('add'), fields: [
    ids.length ? el('div.person-mode', {role: 'radiogroup'}, mode('new'), mode('old')) : '',
    partners.length ? FA.field(t('person.other'), el('select', {name: 'other'}, [...partners, ''].map((x, i) => el('option', {value: x, selected: i === partners.length - 1}, x ? FA.fullName(FA.person(x)) : t('person.other.none'))))) : '',
    kids.length ? el('label.person-check', {}, el('input', {type: 'checkbox', name: 'alsoParent', checked: true}), t('person.alsoParent', {names: names(kids)})) : '',
    sibs.length ? el('p.person-check', {}, t('person.alsoParent', {names: names(sibs)})) : '', f, old],
  onsave: async v => {
    if (v.mode !== 'old') { const x = FA.id('p'); return f.ok(v) && await f.save(v, x, s => link(s, id, kind, x, v)) && added(x); }
    if (!showError(error, candidates(id, kind).includes(v.existing) ? '' : t('person.pickOne'))) return false;
    if (!await FA.change(s => link(s, id, kind, v.existing, v))) return false;
    FA.focusPerson?.(v.existing);
  }});
};
FA.relativeActions = id => { const p = FA.person(id); if (!p || !FA.canEdit()) return; const parents = FA.parents(id), full = parents.length > 1;
  const add = kind => ({icon: 'plus', label: t('person.add.' + kind), disabled: kind === 'parent' && full, sub: kind === 'parent' && full ? t('person.parentsFull', {names: names(parents)}) : '', run: () => FA.addRelative(id, kind)});
  return FA.actions(FA.fullName(p), [...['parent', 'partner', 'child', 'sibling'].map(add), FA.route.person === id ? null : {icon: 'person', label: t('person.open'), run: () => FA.go('person', id)},
    {icon: 'edit', label: t('person.edit'), run: () => FA.editPerson(id)}, {icon: 'trash', danger: true, label: t('person.delete'), run: () => FA.deletePerson(id)}]); };

/* ---------- the page ---------- */
let unfolded = null; /* id of the person whose long story is shown in full */
FA.view('person', root => {
  const id = FA.route.person, p = FA.person(id), top = root.scrollTop, bio = tx(p.bio), long = bio.length > 320, picture = FA.state.items[p.portrait];
  const toTree = () => FA.go('tree'), fact = (label, ...parts) => { const text = parts.map(tx).filter(Boolean).join(', '); return text ? [el('dt', {}, label), el('dd', {}, text)] : null; };
  const story = el('p.person-story', {}, bio); story.classList.toggle('folded', long && unfolded !== id);
  const relatives = ['parents', 'partners', 'children', 'siblings', 'halfSiblings'].map(kind => { const ids = FA[kind](id);
    return ids.length ? el('div', {}, el('h4', {}, FA.tn('person.' + kind, ids.length)), el('ul', {}, ids.map(x => { const r = FA.person(x);
      return el('li', {}, el('a.person-tile', {href: '#person-' + x}, FA.portrait(r), el('span', {}, FA.fullName(r)), el('small', {}, FA.years(r)))); }))) : null; }).filter(Boolean);
  root.replaceChildren(
    el('div.person-bar', {}, el('button.person-back', {type: 'button', onclick: toTree}, FA.icon('back'), t('person.back')),
      FA.canEdit() && el('button.btn', {type: 'button', onclick: () => FA.editPerson(id)}, FA.icon('edit'), t('edit')),
      el('button.icon-btn.person-close', {type: 'button', 'aria-label': t('close'), title: t('close'), onclick: toTree}, FA.icon('close'))),
    el('article.person-page', {},
      el('header.person-head', {}, picture && FA.openItem ? el('button.person-picture', {type: 'button', 'aria-label': t('person.showPortrait'), onclick: () => FA.openItem(picture.id, [picture.id])}, FA.portrait(p)) : FA.portrait(p),
        el('div', {}, el('h2', {}, FA.fullName(p)), tx(p.birthName) ? el('p.person-soft', {}, t('person.nee', {name: tx(p.birthName)})) : null,
          el('dl', {}, fact(t('person.born'), p.born, p.birthplace), fact(t('person.died'), p.died)))),
      bio ? story : null,
      long ? el('button.person-more', {type: 'button', 'aria-expanded': String(unfolded === id), onclick: e => { unfolded = unfolded === id ? null : id; const open = unfolded === id;
        story.classList.toggle('folded', !open); e.currentTarget.textContent = t(open ? 'person.less' : 'person.more'); e.currentTarget.setAttribute('aria-expanded', open); }}, t(unfolded === id ? 'person.less' : 'person.more')) : null,
      FA.mediaSection?.(id) || null,
      el('section.person-relatives', {}, el('h3', {}, t('person.relatives')), relatives.length ? el('div.person-groups', {}, relatives) : el('p.person-soft', {}, t('person.noRelatives')),
        FA.canEdit() && el('button.btn', {type: 'button', onclick: () => FA.relativeActions(id)}, FA.icon('plus'), t('person.addRelative')))));
  root.scrollTop = top;
});
})();
