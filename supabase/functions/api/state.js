import {invalid, isObject} from './http.js';

export const KINDS = ['people', 'families', 'items'];
const LONG = 50_000, SHORT = 500, NOTES = 5000, ENTRIES = 50;

/* "-thumb" is reserved: the preview of item x is stored as x-thumb */
export const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id) && !id.endsWith('-thumb') && !['__proto__', 'constructor', 'prototype'].includes(id);

const string = max => v => typeof v === 'string' && v.length <= max;
const text = max => v => string(max)(v) || (isObject(v) && Object.entries(v).every(([lang, s]) => (lang === 'en' || lang === 'de') && string(max)(s)));
const ids = max => v => Array.isArray(v) && v.length <= max && v.every(validId) && new Set(v).size === v.length;
const short = [text(SHORT), () => ''];

/* Education and career: a list of small records, whose ids only have to be unique within the person. */
const entryShape = {what: SHORT, where: SHORT, from: SHORT, to: SHORT, notes: NOTES};
const entry = e => isObject(e) && validId(e.id) && Object.keys(e).every(k => k === 'id' || (Object.hasOwn(entryShape, k) && text(entryShape[k])(e[k])));
const entries = [v => Array.isArray(v) && v.length <= ENTRIES && v.every(entry), () => [],
  v => v.map(e => ({id: e.id, ...Object.fromEntries(Object.keys(entryShape).map(k => [k, e[k] ?? '']))}))];

/* field: [check, default, fill]. fill completes a value that was accepted. A missing field gets its default; without one it is left out, or refused if required. */
const required = Symbol();
const shapes = {
  people: {first: short, last: short, birthName: short, born: short, died: short, birthplace: short, bio: [text(LONG), () => ''], education: entries, career: entries,
    portrait: [v => v === null || validId(v), () => null]},
  families: {partners: [ids(2), () => []], children: [ids(Infinity), () => []]},
  items: {kind: [v => ['photo', 'video', 'document'].includes(v), required], title: short, date: short, notes: [text(LONG), () => ''], people: [ids(Infinity), () => []],
    name: [string(SHORT), () => ''], type: [string(SHORT), () => ''], size: [v => Number.isSafeInteger(v) && v >= 0, () => 0],
    added: [v => string(40)(v) && /^\d{4}-\d\d-\d\d(T[\d:.]+(Z|[+-]\d\d:\d\d)?)?$/.test(v) && !Number.isNaN(Date.parse(v)), () => new Date().toISOString()], thumb: [v => typeof v === 'boolean', () => false],
    ratio: [v => Number.isFinite(v) && v > 0, null]},
};

function cleanRecord(kind, id, record) {
  const at = `${kind}.${id}`, shape = shapes[kind];
  if (!validId(id)) throw invalid(kind);
  if (!isObject(record)) throw invalid(at);
  if (record.id !== id) throw invalid(at + '.id');
  for (const key of Object.keys(record)) if (key !== 'id' && !Object.hasOwn(shape, key)) throw invalid(at);
  const out = {id};
  for (const [key, [check, fallback, fill]] of Object.entries(shape)) {
    if (Object.hasOwn(record, key)) { if (!check(record[key])) throw invalid(`${at}.${key}`); out[key] = fill ? fill(record[key]) : record[key]; }
    else if (fallback === required) throw invalid(`${at}.${key}`);
    else if (fallback) out[key] = fallback();
  }
  if (kind === 'people' && new Set([...out.education, ...out.career].map(e => e.id)).size < out.education.length + out.career.length) throw invalid(at + '.career');
  return out;
}

/* → {put: {kind: Map(id → record)}, del: {kind: [ids]}} */
export function cleanChanges({put = {}, del = {}}) {
  const out = {put: {}, del: {}};
  for (const [side, name] of [[put, 'put'], [del, 'del']]) if (!isObject(side) || Object.keys(side).some(k => !KINDS.includes(k))) throw invalid(name);
  for (const kind of KINDS) {
    const records = put[kind] ?? {}, gone = del[kind] ?? [];
    if (!isObject(records)) throw invalid('put.' + kind);
    if (!Array.isArray(gone) || !gone.every(validId)) throw invalid('del.' + kind);
    out.put[kind] = new Map(Object.keys(records).map(id => [id, cleanRecord(kind, id, records[id])]));
    out.del[kind] = gone;
  }
  return out;
}

/* Everything that involves more than one record. state: {kind: Map(id → record)} */
export function checkState({people, families, items}) {
  for (const p of people.values()) if (p.portrait !== null && !items.has(p.portrait)) throw invalid(`people.${p.id}.portrait`);
  for (const i of items.values()) if (!i.people.every(id => people.has(id))) throw invalid(`items.${i.id}.people`);
  const parents = new Map();
  for (const f of families.values()) {
    if (!f.partners.every(id => people.has(id))) throw invalid(`families.${f.id}.partners`);
    for (const id of f.children) {
      if (!people.has(id) || parents.has(id)) throw invalid(`families.${f.id}.children`);
      parents.set(id, f);
    }
  }
  /* Nobody is their own ancestor. A stack instead of recursion: the line may be long. */
  const done = new Set(), open = new Set();
  for (const start of parents.keys()) {
    const stack = [start];
    while (stack.length) {
      const id = stack.at(-1);
      if (done.has(id)) { stack.pop(); continue; }
      if (open.has(id)) { open.delete(id); done.add(id); stack.pop(); continue; }
      open.add(id);
      for (const up of parents.get(id)?.partners ?? []) {
        if (open.has(up)) throw invalid(`families.${parents.get(id).id}.children`);
        if (!done.has(up)) stack.push(up);
      }
    }
  }
}
