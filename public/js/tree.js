/* The family tree: layout (FA.treeLayout), drawing, pan and zoom, edit mode, search. */
(() => {
const {el, t} = FA;
FA.strings({
  'tree.edit': ['Edit tree', 'Stammbaum bearbeiten'], 'tree.done': ['Done', 'Fertig'], 'tree.add': ['Add person', 'Person hinzufügen'],
  'tree.hint': ['Choose a person to change them or add relatives', 'Wähle eine Person zum Ändern oder Ergänzen'],
  'tree.in': ['Zoom in', 'Vergrößern'], 'tree.out': ['Zoom out', 'Verkleinern'], 'tree.fit': ['Show the whole tree', 'Ganzen Stammbaum zeigen'],
  'tree.find': ['Find a person', 'Person suchen'], 'tree.find.label': ['Name, job or school', 'Name, Beruf oder Schule'], 'tree.find.none': ['No one found', 'Niemand gefunden'],
  'tree.empty.title': ['Who comes first?', 'Wer kommt zuerst?'],
  'tree.empty.text': ['Start with yourself or a grandparent. You can add everyone else from there.', 'Beginne mit dir oder deinen Großeltern. Alle anderen kommen von dort aus dazu.'],
  'tree.empty.button': ['Add the first person', 'Erste Person hinzufügen'],
  'tree.empty.view.title': ['Nobody here yet', 'Noch niemand da'],
  'tree.empty.view.text': ['As soon as someone in your family adds people, they appear here.', 'Sobald jemand aus deiner Familie Personen einträgt, erscheinen sie hier.'],
  'tree.canvas': ['Family tree', 'Stammbaum'], 'tree.card.edit': ['{name}: edit or add relatives', '{name}: bearbeiten oder Verwandte hinzufügen'],
});

/* ================= layout ================= */
const W = 148, H = 220, PAIR = 48, SIB = 30, APART = 60, LANE = 16, GAP = 78;
const range = n => Array.from({length: n}, (_, i) => i);
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

/* Returns {pos: {id: {x, y, row}}, width, height, links: [{points: [[x, y]...]}], leaves: [[x, y]], families}. Pure: no DOM. */
FA.treeLayout = state => {
  const ids = Object.keys(state.people), known = new Set(ids), childOf = {}, fams = [];
  for (const f of Object.values(state.families)) {
    const partners = [...new Set(f.partners)].filter(p => known.has(p));
    const children = [...new Set(f.children)].filter(c => known.has(c) && !childOf[c] && !partners.includes(c));
    if (partners.length + children.length < 2) continue;
    const fam = {id: f.id, partners, children}; for (const c of children) childOf[c] = fam; fams.push(fam);
  }
  /* A unit is everyone joined by partnership, in one row. */
  const unitOf = {}, mates = {}; for (const id of ids) mates[id] = [];
  for (const f of fams) for (const a of f.partners) for (const b of f.partners) if (a !== b && !mates[a].includes(b)) mates[a].push(b);
  const units = [], partnerFams = {}; for (const f of fams) for (const p of f.partners) (partnerFams[p] ||= []).push(f);
  const far = from => { const prev = new Map([[from, null]]), q = [from]; for (const a of q) for (const b of mates[a]) if (!prev.has(b)) { prev.set(b, a); q.push(b); } return {q, prev, last: q.at(-1)}; };
  for (const id of ids) if (!unitOf[id]) {
    const {q, last} = far(id), {prev, last: end} = far(last); let path = [];
    for (let a = end; a != null; a = prev.get(a)) path.push(a);
    const first = fams.find(f => f.partners.length > 1 && q.includes(f.partners[0]));
    if (first) { const at = first.partners.map(p => path.indexOf(p)).filter(i => i >= 0), mid = (path.length - 1) / 2;
      if (path.length === 2 ? path[0] !== first.partners[0] : at.length && mean(at) > mid) path.reverse(); }
    for (const a of q) if (!path.includes(a)) { const i = path.findIndex(b => mates[a].includes(b)); path.splice(i < 0 ? path.length : i + 1, 0, a); }
    const u = {members: path, width: path.length * W + (path.length - 1) * PAIR, x: 0}; units.push(u); for (const a of q) unitOf[a] = u;
  }
  const off = id => unitOf[id].members.indexOf(id) * (W + PAIR) + W / 2, cx = id => unitOf[id].x + off(id);
  const famOff = f => mean(f.partners.map(off)), famX = f => f.partners.length ? unitOf[f.partners[0]].x + famOff(f) : kidsX(f);
  const kidsX = f => { const xs = f.children.map(cx); return (Math.min(...xs) + Math.max(...xs)) / 2; };

  /* Rows. Nodes are units, plus a stand-in for the unknown parents of a sibling group. Edges that would close a circle are dropped. */
  const nodes = [...units], edges = [];
  for (const f of fams) { let from = f.partners.length ? unitOf[f.partners[0]] : null; if (!from) nodes.push(from = f.ghost = {ghost: true});
    for (const c of f.children) if (unitOf[c] !== from) edges.push({a: from, b: unitOf[c]}); }
  for (const n of nodes) { n.out = []; n.in = []; n.near = new Set(); }
  for (const e of edges) { e.a.out.push(e); e.a.near.add(e.b); e.b.near.add(e.a); }
  const order = [], visit = n => { n.mark = 1; n.out = n.out.filter(e => { if (!e.b.mark) visit(e.b); return e.b.mark !== 1; }); n.mark = 2; order.push(n); };
  for (const n of nodes) if (!n.mark) visit(n);
  order.reverse(); for (const n of order) { n.row = 0; for (const e of n.out) e.b.in.push(e); }
  for (const n of order) for (const e of n.out) e.b.row = Math.max(e.b.row, n.row + 1);
  /* Lower ancestors who have room, together with whoever must move along, while that shortens the lines. */
  for (let pass = 0, moved = true; moved && pass < 30; pass++) { moved = false;
    for (const n of order) { if (!n.out.some(e => e.b.row - n.row > 1)) continue;
      const set = new Set([n]); let room = Infinity, gain = 0;
      for (const m of set) for (const e of m.out) if (e.b.row === m.row + 1) set.add(e.b);
      for (const m of set) { for (const e of m.out) if (!set.has(e.b)) { gain++; room = Math.min(room, e.b.row - m.row - 1); } for (const e of m.in) if (!set.has(e.a)) gain--; }
      if (gain > 0 && room < Infinity) { for (const m of set) m.row += room; moved = true; } } }

  /* Connected parts are laid out one by one and set side by side. */
  const parts = [], seen = new Set();
  for (const n of nodes) if (!seen.has(n)) { const part = new Set([n]); for (const m of part) for (const k of m.near) part.add(k); for (const m of part) seen.add(m); parts.push([...part].filter(m => !m.ghost)); }
  const real = parts.filter(p => p.length > 1 || p[0].members.length > 1).sort((a, b) => b.length - a.length), alone = parts.filter(p => p.length === 1 && p[0].members.length === 1).map(p => p[0]);
  let left = 0, rowCount = 0; const partRows = [];
  for (const part of real) {
    const top = Math.min(...part.map(u => u.row)); for (const u of part) u.row -= top;
    const rows = arrange(part); partRows.push(rows); rowCount = Math.max(rowCount, rows.length);
    const min = Math.min(...part.map(u => u.x)), max = Math.max(...part.map(u => u.x + u.width));
    for (const u of part) u.x = Math.round(u.x - min + left); left += max - min + APART * 2;
  }
  if (alone.length) { const cols = real.length ? Math.ceil(alone.length / Math.max(rowCount, 1)) : Math.ceil(Math.sqrt(alone.length * 1.4));
    alone.forEach((u, i) => { u.row = Math.floor(i / cols); u.x = left + (i % cols) * (W + SIB); }); left += cols * (W + SIB) - SIB + APART * 2; rowCount = Math.max(rowCount, Math.ceil(alone.length / cols)); }

  function arrange(part) {
    const rows = [], inPart = new Set(part), pf = fams.filter(f => inPart.has(unitOf[f.partners[0] ?? f.children[0]]));
    /* Clusters: sibling groups of one row, chained where two of them marry. Brothers and sisters keep their birth order. */
    const clusters = [], done = new Set(), used = new Set(), kids = (f, row) => [...new Set(f.children.map(c => unitOf[c]).filter(u => u.row === row))];
    const expandFam = (f, row, side) => { const key = f.id + ' ' + row; if (used.has(key)) return []; used.add(key);
      const k = kids(f, row); return k.flatMap((u, i) => done.has(u) ? [] : expandUnit(u, u.members.find(m => childOf[m] === f), side || (i < (k.length - 1) / 2 ? -1 : 1))); };
    const expandUnit = (u, m, side) => { done.add(u); const others = u.members.filter(o => o !== m && childOf[o]);
      if (others.length) { const lean = mean(others.map(o => u.members.indexOf(o))) - u.members.indexOf(m); if (lean * side < 0) u.members.reverse(); }
      else if (u.members.length === 2 && u.members[0] !== m) u.members.reverse();
      const at = u.members.indexOf(m), pre = [], post = [];
      u.members.forEach((o, i) => { if (o === m || !childOf[o]) return; if (i < at) pre.unshift(...expandFam(childOf[o], u.row, -1)); else post.push(...expandFam(childOf[o], u.row, 1)); });
      return [...pre, u, ...post]; };
    const roots = []; for (const f of pf) for (const row of new Set(f.children.map(c => unitOf[c].row))) { const k = kids(f, row);
      roots.push({f, row, n: k.length, links: k.filter(u => u.members.some(m => childOf[m] && childOf[m] !== f)).length}); }
    roots.sort((a, b) => (b.links > 1) - (a.links > 1) || b.n - a.n || b.links - a.links);
    const add = (row, list) => { if (list.length) { const c = {row, units: list}; for (const u of list) u.cluster = c; clusters.push(c); } };
    for (const r of roots) add(r.row, expandFam(r.f, r.row, 0));
    for (const u of part) if (!done.has(u)) { done.add(u); add(u.row, [u]); }
    for (const c of clusters) { c.ups = c.units.flatMap(u => u.members.map(m => childOf[m]).filter(f => f?.partners.length));
      c.downs = [...new Set(c.units.flatMap(u => u.members.flatMap(m => partnerFams[m] || [])))].filter(f => f.children.length); }
    for (const i of range(Math.max(...part.map(u => u.row)) + 1)) rows[i] = [];
    /* First order: walk the family from the top, parents before children. */
    const walk = c => { if (c.placed) return; c.placed = true; for (const f of c.ups) walk(unitOf[f.partners[0]].cluster); rows[c.row].push(c); for (const f of c.downs) for (const k of f.children) walk(unitOf[k].cluster); };
    for (const c of [...clusters].sort((a, b) => a.row - b.row || b.downs.length - a.downs.length)) walk(c);
    const gap = (a, b) => a.members.some(m => childOf[m] && b.members.some(n => childOf[n] === childOf[m])) ? SIB : APART;
    const pack = row => { let x = 0, prev = null; for (const c of rows[row]) for (const u of c.units) { if (prev) x += gap(prev, u); u.x = x; x += u.width; prev = u; } for (const c of rows[row]) for (const u of c.units) u.x -= x / 2; };
    const wires = pf.filter(f => f.partners.length).flatMap(f => f.children.map(c => ({f, c, r0: unitOf[f.partners[0]].row, r1: unitOf[c].row})));
    const cost = () => { for (const w of wires) { w.a = famX(w.f); w.b = cx(w.c); } let n = 0;
      for (let i = 0; i < wires.length; i++) { const v = wires[i]; n += Math.abs(v.a - v.b) / W / 100;
        for (let j = i + 1; j < wires.length; j++) { const w = wires[j]; if (v.f !== w.f && v.r0 < w.r1 && w.r0 < v.r1 && (v.a - w.a) * (v.b - w.b) < 0) n++; } } return n; };
    rows.forEach((_, i) => pack(i)); let best = cost(), keep = rows.map(r => [...r]);
    const small = wires.length < 700;
    for (let i = 0; small && i < 14; i++) { const down = i % 2 === 0;
      for (const r of down ? range(rows.length) : range(rows.length).reverse()) {
        for (const c of rows[r]) { const u0 = c.units[0], u1 = c.units.at(-1), now = (u0.x + u1.x + u1.width) / 2, fs = down ? c.ups : c.downs; c.key = fs.length ? mean(fs.map(down ? famX : kidsX)) - (down ? 0 : mean(fs.map(famX)) - now) : now; }
        rows[r].sort((a, b) => a.key - b.key); pack(r); }
      const n = cost(); if (n < best) { best = n; keep = rows.map(r => [...r]); } }
    keep.forEach((r, i) => { rows[i] = r; pack(i); });
    let tries = small ? 60000000 / (wires.length ** 2 + 1) : 0;
    for (let pass = 0, better = true; better && pass < 6; pass++) { better = false;
      for (const [r, row] of rows.entries()) for (let i = 0; i < row.length && tries > 0; i++) {
        const test = (act) => { act(); pack(r); tries--; const n = cost(); if (n < best - 1e-6) { best = n; better = true; } else { act(); pack(r); } };
        if (i + 1 < row.length) test(() => { [row[i], row[i + 1]] = [row[i + 1], row[i]]; });
        if (row[i].units.length === 1 && row[i].units[0].members.length > 1) test(() => { row[i].units[0].members.reverse(); }); } }
    /* Horizontal places: pull towards parents and children, then the closest fit without overlaps (pooled least squares). */
    const lines = rows.map(r => r.flatMap(c => c.units));
    const settle = line => { const pools = []; let o = 0;
      line.forEach((u, i) => { if (i) o += line[i - 1].width + gap(line[i - 1], u); u.o = o; let p = {s: (u.want - o) * u.pull, w: u.pull, n: 1};
        while (pools.length && pools.at(-1).s / pools.at(-1).w > p.s / p.w) { const q = pools.pop(); p = {s: p.s + q.s, w: p.w + q.w, n: p.n + q.n}; } pools.push(p); });
      let i = 0; for (const p of pools) for (let k = 0; k < p.n; k++, i++) line[i].x = p.s / p.w + line[i].o; };
    const tight = new Map(); for (const f of pf) { const us = [...new Set(f.children.map(c => unitOf[c]))]; let x = 0; const at = us.map((u, i) => { if (i) x += us[i - 1].width + SIB; return x; });
      const xs = f.children.map(c => at[us.indexOf(unitOf[c])] + off(c)), mid = (Math.min(...xs) + Math.max(...xs)) / 2; us.forEach((u, i) => tight.set(f.id + unitKey(u), at[i] - mid)); }
    for (let i = 0; i < 81; i++) { const down = i % 2 === 0, both = i > 50;
      for (const r of down ? range(lines.length) : range(lines.length).reverse()) { const line = lines[r];
        for (const u of line) { const w = [];
          if (down || both) for (const m of u.members) { const f = childOf[m]; if (f && inPart.has(u)) w.push((f.partners.length ? famX(f) : kidsX(f)) + (tight.get(f.id + unitKey(u)) ?? 0)); }
          if (!down || both) for (const f of new Set(u.members.flatMap(m => partnerFams[m] || []))) if (f.children.length) { const x = kidsX(f) - famOff(f); w.push(x); if (both) w.push(x); }
          u.want = w.length ? mean(w) : u.x; u.pull = w.length || .05; }
        settle(line); } }
    return lines;
  }
  function unitKey(u) { return ' ' + u.members.slice().sort()[0]; }

  /* Lines: every family has one bar per gap between rows. Bars that overlap get their own lane. */
  const gaps = range(rowCount + 1).map(() => []), taken = {};
  const lineOf = u => partRows.find(rows => rows[u.row]?.includes(u))?.[u.row] ?? [];
  const freeX = (line, row, target) => { const c = []; line.forEach((u, i) => { const next = line[i + 1]; if (!i) c.push(u.x - 24); c.push(next ? (u.x + u.width + next.x) / 2 : u.x + u.width + 24); });
    const used = taken[row] ||= []; const x = c.map(x => { while (used.some(y => Math.abs(y - x) < 7)) x += 8; return x; }).sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0] ?? target; used.push(x); return x; };
  const leaves = [], couples = [];
  for (const f of fams) {
    const [a, b] = f.partners, near = b && Math.abs(unitOf[a].members.indexOf(a) - unitOf[a].members.indexOf(b)) === 1;
    let x = f.partners.length ? famX(f) : null; if (b && !near) x += 14;
    if (a && !b) x += 16 * partnerFams[a].filter(o => o.partners.length === 1).indexOf(f);
    /* An only child almost underneath gets a straight line instead of a small jog. */
    if (a && f.children.length === 1 && Math.abs(cx(f.children[0]) - x) < (b ? 13 : 45) && partnerFams[a].length === 1) x = cx(f.children[0]);
    if (b) couples.push({f, near, x, a: Math.min(cx(a), cx(b)), b: Math.max(cx(a), cx(b)), row: unitOf[a].row});
    const start = f.partners.length ? unitOf[a].row : Math.min(...f.children.map(c => unitOf[c].row)) - 1;
    let left = f.children.filter(c => unitOf[c].row > start), row = start; f.lane = [];
    while (left.length && row < rowCount) {
      const here = left.filter(c => unitOf[c].row === row + 1).map(cx); left = left.filter(c => unitOf[c].row !== row + 1);
      const through = left.length ? freeX(partRows.flatMap(rows => rows.some(l => l.includes(unitOf[left[0]])) ? rows[row + 1] ?? [] : []), row + 1, mean(left.map(cx))) : null;
      if (x != null && here.length === 1 && through == null && Math.abs(here[0] - x) < 3) here[0] = x;
      const all = [x, through, ...here].filter(v => v != null), bar = {f, x, here, through, from: Math.min(...all), to: Math.max(...all)};
      gaps[row + 1 > rowCount ? rowCount : row + 1].push(bar); f.lane.push(bar); bar.row = row; x = through; row++; }
  }
  const heights = gaps.map(bars => {
    const wide = bars.filter(b => b.to - b.from > .5), seq = [], ends = b => b.through == null ? b.here : [...b.here, b.through], hit = (a, b) => a.from < b.to + 14 && b.from < a.to + 14;
    const price = (a, b) => { /* a above b */ let n = 0; if (!hit(a, b)) return 0; for (const x of ends(a)) { if (x > b.from && x < b.to) n++; if (b.x != null && Math.abs(x - b.x) < 6) n += 50; } if (b.x != null && b.x > a.from && b.x < a.to) n++; return n; };
    for (const b of wide) { let at = 0, low = Infinity; for (let i = 0; i <= seq.length; i++) { let n = 0; seq.forEach((o, k) => { n += k < i ? price(o, b) : price(b, o); }); if (n < low) { low = n; at = i; } } seq.splice(at, 0, b); }
    let lanes = 0; seq.forEach((b, i) => { b.lane = 0; for (let k = 0; k < i; k++) if (hit(seq[k], b)) b.lane = Math.max(b.lane, seq[k].lane + 1); lanes = Math.max(lanes, b.lane + 1); });
    for (const b of bars) b.lanes = lanes; return Math.max(GAP, GAP - 20 + lanes * LANE); });
  /* gaps[r] lies above row r; the topmost one is only used by siblings without known parents. */
  const rowY = []; let y = gaps[0].length ? 56 : 0; for (const r of range(rowCount)) { rowY[r] = y; y += H + (heights[r + 1] ?? GAP); }
  const links = [];
  for (const c of couples) { const y0 = rowY[c.row];
    if (c.near) { links.push({f: c.f.id, points: [[c.a, y0 + H * .5], [c.b, y0 + H * .5]]}); leaves.push([c.x, y0 + H * .5]); }
    else { links.push({f: c.f.id, points: [[c.a + 14, y0 + H - 4], [c.a + 14, y0 + H + 16], [c.b - 14, y0 + H + 16], [c.b - 14, y0 + H - 4]]}); leaves.push([c.x, y0 + H + 16]); } }
  for (const f of fams) { const c = couples.find(c => c.f === f);
    f.lane.forEach((b, i) => { const above = b.row < 0 ? -56 + rowY[0] : rowY[b.row] + H, below = rowY[b.row + 1];
      const top = i ? above - H : c ? (c.near ? above - H * .5 : above + 16) : above - 4, bar = b.row < 0 ? below - 28 : b.lane == null ? (above + below) / 2 : (above + below) / 2 - (b.lanes - 1) * LANE / 2 + b.lane * LANE;
      const x0 = b.x ?? (b.from + b.to) / 2, start = b.x == null ? [[x0, bar]] : [[x0, top], [x0, bar]];
      for (const x of b.here) links.push({f: f.id, points: [...start, [x, bar], [x, below + 4]]});
      if (b.through != null) links.push({f: f.id, points: [...start, [b.through, bar], [b.through, below]]}); }); }
  const pos = {}; for (const id of ids) { const u = unitOf[id]; pos[id] = {x: cx(id) - W / 2, y: rowY[u.row] ?? 0, row: u.row}; }
  return {pos, links, leaves, families: fams, width: Math.max(W, left - APART * 2), height: rowCount ? rowY[rowCount - 1] + H : H};
};

/* ================= view ================= */
let ui = null, plan = null, sign = '', editing = false, view = {x: 0, y: 0, k: 1}, goal = null, frame = 0;
let started = false, untouched = true, size = {w: 0, h: 0}, wanted = null, marked = null, selected = null;
const NS = 'http://www.w3.org/2000/svg', still = matchMedia('(prefers-reduced-motion:reduce)');
const svg = (name, attrs) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const isWide = () => innerWidth > 860;
/* The part of the canvas not covered by buttons */
const room = () => isWide() ? {l: 20, t: 74, r: size.w - 76, b: size.h - 70} : {l: 12, t: 58, r: size.w - 12, b: size.h - 66};

const scaleIn = (r, w, h) => Math.min((r.r - r.l) / w, (r.b - r.t) / h);
/* On wide screens a narrow tree may use the full height between the buttons in the corners. */
function fitRoom() { const r = room(); if (!isWide()) return r;
  const tall = {l: ui.edit.offsetWidth + 32, t: 24, r: size.w - ui.find.offsetWidth - 32, b: size.h - 24};
  return scaleIn(tall, plan.width, plan.height) > scaleIn(r, plan.width, plan.height) ? tall : r; }
const fitScale = () => Math.min(scaleIn(fitRoom(), plan.width, plan.height), 1.15);
function limit(v) {
  const k = clamp(v.k, Math.min(fitScale() * .8, .35), 2.5), edge = Math.min(120, size.w / 3);
  return {k, x: clamp(v.x, edge - plan.width * k, size.w - edge), y: clamp(v.y, edge - plan.height * k, size.h - edge)};
}
function show(v) { view = v; ui.world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`; }
function stop() { cancelAnimationFrame(frame); goal = null; }
function moveTo(v, animate = true) {
  stop(); v = limit(v); if (!animate || still.matches || !size.w) return show(v);
  goal = v; const from = view, begin = performance.now();
  const step = now => { const p = clamp((now - begin) / 280, 0, 1), e = 1 - (1 - p) ** 3; show({x: from.x + (v.x - from.x) * e, y: from.y + (v.y - from.y) * e, k: from.k + (v.k - from.k) * e}); if (p < 1) frame = requestAnimationFrame(step); else goal = null; };
  frame = requestAnimationFrame(step);
}
function zoom(factor, px, py, animate) { const v = goal || view, k = limit({...v, k: v.k * factor}).k; untouched = false;
  moveTo({k, x: px - (px - v.x) * k / v.k, y: py - (py - v.y) * k / v.k}, animate); }
function centre(wx, wy, k, animate) { const r = room(); moveTo({k, x: (r.l + r.r) / 2 - wx * k, y: (r.t + r.b) / 2 - wy * k}, animate); }
const fit = animate => { untouched = true; const r = fitRoom(), k = fitScale(), half = plan.width * k / 2;
  moveTo({k, x: clamp(size.w / 2, r.l + half, Math.max(r.l + half, r.r - half)) - half, y: (r.t + r.b - plan.height * k) / 2}, animate); };
function firstView(animate) {
  if (fitScale() > (isWide() ? .3 : .6)) return fit(animate);
  /* Phones and very large trees: readable size, around the parents of the youngest generation nearest the middle. */
  const last = Math.max(...Object.values(plan.pos).map(p => p.row)), mid = plan.width / 2, x = f => mean(f.partners.map(p => plan.pos[p].x)) + W / 2;
  const f = plan.families.filter(f => f.partners.length && f.children.some(c => plan.pos[c].row === last)).sort((a, b) => Math.abs(x(a) - mid) - Math.abs(x(b) - mid))[0];
  /* The couple, their children and, if there is height for them, the couple's parents. The top row starts below the buttons, so that the row above it stays out of sight. */
  if (f) { const r = room(), box = ids => { const p = ids.map(id => plan.pos[id]), l = Math.min(...p.map(q => q.x)), y = Math.min(...p.map(q => q.y)); return {l, y, w: Math.max(...p.map(q => q.x)) + W - l, h: Math.max(...p.map(q => q.y)) + H - y}; };
    const near = [...f.partners, ...f.children], sets = f.partners.map(p => plan.families.find(g => g.children.includes(p))?.partners).filter(a => a?.length).map(a => [...near, ...a]);
    const boxes = [...sets, near].map(box), b = boxes.find(b => scaleIn(r, b.w, b.h) > .6) || box(f.partners), k = clamp(scaleIn(r, b.w, b.h), .6, 1);
    moveTo({k, x: (r.l + r.r) / 2 - (b.l + b.w / 2) * k, y: r.t - b.y * k}, animate); }
  else centre(mid, plan.height / 2, .78, animate);
  untouched = true;
}
/* Pan just enough that the card is fully visible. */
function reveal(id, animate = true) { const p = plan?.pos[id]; if (!p || !size.w) return; const v = goal || view, r = room(), k = Math.max(v.k, .2);
  const nudge = (a, len, lo, hi) => len > hi - lo ? (lo + hi - len) / 2 - a : a < lo ? lo - a : a + len > hi ? hi - a - len : 0;
  const dx = nudge(v.x + p.x * k, W * k, r.l, r.r), dy = nudge(v.y + p.y * k, H * k, r.t, r.b);
  if (dx || dy) { untouched = false; moveTo({k, x: v.x + dx, y: v.y + dy}, animate); } }
/* Pan the tree to a person and mark the card. Works before the tree is visible: it then happens on the next draw. */
FA.focusPerson = id => { wanted = id; requestAnimationFrame(goWanted); };
function goWanted() { const p = plan?.pos[wanted]; if (!ui || !p || !measure()) return; marked = wanted; wanted = null; markCards(); untouched = false;
  centre(p.x + W / 2, p.y + H / 2, Math.max(view.k, .75)); }
function measure() { size = {w: ui.canvas.clientWidth, h: ui.canvas.clientHeight}; return size.w > 0; }
function resized() {
  const old = {...size}; if (!plan || !measure()) { size = old; return; }
  if (!started) { started = true; firstView(false); goWanted(); if (selected) reveal(selected, false); return; }
  if (old.w === size.w && old.h === size.h) return;
  if (selected) showSelected(); else if (untouched) firstView(true); else moveTo(view, false);
}
/* The person panel opened: refit a tree that was still shown whole, otherwise just bring the card into view. */
function showSelected() { if (untouched && isWide() && fitScale() > .45) fit(true); else reveal(selected); }

function build(root) {
  const canvas = el('div.tree-canvas', {role: 'group'}), world = el('div.tree-world'), button = (cls, icon, run) => el('button.btn.' + cls, {type: 'button', onclick: run}, icon ? FA.icon(icon) : null, el('span'));
  ui = {root, canvas, world, edit: button('tree-edit', 'edit', () => { editing = !editing; FA.render(); }), add: button('tree-add', 'plus', () => FA.addPerson?.()),
    find: button('tree-find-button', 'search', find), hint: el('p.tree-hint'), empty: el('div.tree-empty')};
  ui.tools = el('div.tree-tools', {}, ui.edit, ui.add, ui.find);
  const mid = () => [size.w / 2, size.h / 2];
  ui.zoom = [['in', 'plus', () => zoom(1.35, ...mid(), true)], ['out', 'minus', () => zoom(1 / 1.35, ...mid(), true)], ['fit', 'fit', () => fit(true)]].map(([key, icon, run]) => Object.assign(el('button.icon-btn', {type: 'button', onclick: run}, FA.icon(icon)), {key}));
  ui.zooms = el('div.tree-zoom', {}, ui.zoom); canvas.append(world);
  const back = FA.backdrop?.(); if (back) root.prepend(back);
  root.append(canvas, ui.tools, ui.hint, ui.zooms, ui.empty);
  gestures(canvas); new ResizeObserver(resized).observe(canvas);
  for (const e of [root, canvas]) e.addEventListener('scroll', () => { e.scrollTop = e.scrollLeft = 0; });
  canvas.addEventListener('focusin', e => { const id = e.target.dataset?.id; if (id && e.target.matches(':focus-visible')) reveal(id); });
  world.addEventListener('click', e => { const id = e.target.closest('.tree-card')?.dataset.id; if (!id) return; if (editing) FA.relativeActions?.(id); else FA.go('person', id); });
}

function gestures(canvas) {
  const down = new Map(); let dragged = false, box;
  const spot = () => { const p = [...down.values()].slice(0, 2), x = mean(p.map(q => q.x)) - box.left, y = mean(p.map(q => q.y)) - box.top; return {x, y, d: p[1] ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0}; };
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; if (e.isPrimary) { down.clear(); dragged = false; }
    box = canvas.getBoundingClientRect(); stop(); if (marked) { marked = null; markCards(); } down.set(e.pointerId, {x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY}); });
  addEventListener('pointermove', e => { const p = down.get(e.pointerId); if (!p) return; if (e.pointerType === 'mouse' && !e.buttons) { down.delete(e.pointerId); return; }
    if (!dragged) { if (down.size < 2 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < (e.pointerType === 'mouse' ? 5 : 9)) return;
      dragged = true; untouched = false; canvas.classList.add('tree-dragging'); }
    /* Capture only now: capturing at the press would swallow taps on cards in Safari. */
    if (!canvas.hasPointerCapture(e.pointerId)) try { canvas.setPointerCapture(e.pointerId); } catch {}
    const a = spot(); p.x = e.clientX; p.y = e.clientY; const b = spot(), k = limit({...view, k: view.k * (a.d && b.d ? b.d / a.d : 1)}).k;
    show(limit({k, x: b.x - (a.x - view.x) * k / view.k, y: b.y - (a.y - view.y) * k / view.k})); });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { down.delete(e.pointerId); if (!down.size) canvas.classList.remove('tree-dragging'); });
  canvas.addEventListener('click', e => { if (dragged && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);
  canvas.addEventListener('wheel', e => { e.preventDefault(); const b = canvas.getBoundingClientRect(), d = clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120);
    if (d) { stop(); zoom(Math.exp(-d * (e.ctrlKey ? .01 : .0022)), e.clientX - b.left, e.clientY - b.top, false); } }, {passive: false});
  for (const type of ['gesturestart', 'gesturechange', 'dragstart']) canvas.addEventListener(type, e => e.preventDefault());
}

const path = points => { const p = points.filter((q, i) => !i || Math.hypot(q[0] - points[i - 1][0], q[1] - points[i - 1][1]) > .5); let d = `M${p[0]}`;
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], c = p[i + 1]; if (!c) { d += `L${b}`; break; }
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(9, l1 / 2, l2 / 2);
    d += `L${b[0] + (a[0] - b[0]) / l1 * r},${b[1] + (a[1] - b[1]) / l1 * r}Q${b} ${b[0] + (c[0] - b[0]) / l2 * r},${b[1] + (c[1] - b[1]) / l2 * r}`; } return d; };
/* Long names get smaller type so that they never push the years off the card. */
const nameSize = n => n.length > 32 || /[^\s-]{14}/.test(n) ? '.tree-longest' : n.length > 20 || /[^\s-]{12}/.test(n) ? '.tree-long' : '';
function drawWorld() {
  const art = svg('svg', {class: 'tree-lines', width: plan.width, height: plan.height, 'aria-hidden': 'true'}), byFam = new Map();
  for (const l of plan.links) byFam.set(l.f, (byFam.get(l.f) || '') + path(l.points));
  /* The wide ground-coloured stroke under each family's lines makes crossings readable. */
  for (const d of byFam.values()) art.append(svg('path', {class: 'tree-under', d}), svg('path', {class: 'tree-line', d}));
  for (const [x, y] of plan.leaves) art.append(svg('path', {class: 'tree-leaves', transform: `translate(${x} ${y})`, d: 'M0 1C-3-9-9-14-18-15-18-6-11 1 0 1ZM0 1C2-6 7-11 15-12 15-4 9 1 0 1Z'}));
  const ids = Object.keys(plan.pos).sort((a, b) => plan.pos[a].y - plan.pos[b].y || plan.pos[a].x - plan.pos[b].x);
  ui.world.replaceChildren(art, ...ids.map(id => { const p = FA.person(id), at = plan.pos[id];
    return el('button.tree-card', {type: 'button', 'data-id': id, style: `left:${at.x}px;top:${at.y}px;width:${W}px;height:${H}px`},
      FA.portrait(p), el('span.tree-name' + nameSize(FA.fullName(p)), {}, FA.fullName(p)), el('span.tree-years', {}, FA.years(p)), el('span.tree-plus', {'aria-hidden': 'true'}, FA.icon('plus'))); }));
}
function markCards() { for (const c of ui.world.querySelectorAll('.tree-card')) { const on = c.dataset.id === (selected || marked); c.classList.toggle('tree-selected', on); on ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current');
  if (editing) c.setAttribute('aria-label', t('tree.card.edit', {name: FA.fullName(FA.person(c.dataset.id))})); else c.removeAttribute('aria-label'); } }

FA.view('tree', root => {
  if (!ui) build(root);
  const s = FA.state, empty = !Object.keys(s.people).length, can = FA.canEdit(); if (empty || !can) editing = false;
  root.classList.toggle('tree-editing', editing); ui.canvas.setAttribute('aria-label', t('tree.canvas'));
  for (const e of [ui.canvas, ui.tools, ui.zooms]) e.hidden = empty;
  ui.edit.lastChild.textContent = t(editing ? 'tree.done' : 'tree.edit'); ui.add.lastChild.textContent = t('tree.add'); ui.find.lastChild.textContent = t('tree.find');
  ui.find.title = t('tree.find'); ui.find.setAttribute('aria-label', t('tree.find'));
  ui.add.hidden = !editing; ui.hint.hidden = !editing; ui.hint.textContent = t('tree.hint');
  for (const b of ui.zoom) { b.title = t('tree.' + b.key); b.setAttribute('aria-label', b.title); }
  ui.edit.hidden = !can;
  ui.empty.hidden = !empty;
  if (empty) { stop(); plan = null; sign = ''; started = false; selected = marked = null; ui.world.replaceChildren();
    ui.empty.replaceChildren(...[FA.sprig?.(), el('h2', {}, t(can ? 'tree.empty.title' : 'tree.empty.view.title')), el('p', {}, t(can ? 'tree.empty.text' : 'tree.empty.view.text')), can && el('button.btn.main', {type: 'button', onclick: () => FA.addPerson?.()}, t('tree.empty.button'))].filter(Boolean)); return; }
  const was = selected; selected = FA.route.person; if (selected) marked = null;
  const now = JSON.stringify([FA.lang, s.people, s.families, Object.values(s.people).map(p => !!s.items[p.portrait])]);
  if (now !== sign) {
    const old = plan, focus = document.activeElement?.closest?.('.tree-card')?.dataset.id; sign = now; plan = FA.treeLayout(s); drawWorld();
    if (focus) ui.world.querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus({preventScroll: true});
    if (old && started) { const kept = Object.keys(old.pos).filter(id => plan.pos[id]), fresh = Object.keys(plan.pos).filter(id => !old.pos[id]);
      if (!kept.length) { stop(); started = false; requestAnimationFrame(resized); }
      else { /* Keep the person nearest the middle (or the selected one) where they were on screen. */
        const v = goal || view, mx = (size.w / 2 - v.x) / v.k, my = (size.h / 2 - v.y) / v.k, dist = id => Math.hypot(old.pos[id].x + W / 2 - mx, old.pos[id].y + H / 2 - my);
        const a = selected && old.pos[selected] && plan.pos[selected] ? selected : kept.reduce((m, id) => dist(id) < dist(m) ? id : m), refit = untouched && isWide() && !selected;
        stop(); show({k: v.k, x: v.x + (old.pos[a].x - plan.pos[a].x) * v.k, y: v.y + (old.pos[a].y - plan.pos[a].y) * v.k});
        if (refit) requestAnimationFrame(() => { if (plan && measure()) fit(true); });
        else if (fresh.length) requestAnimationFrame(() => { if (plan && measure()) reveal(fresh.at(-1)); }); } } }
  markCards();
  if (!started) requestAnimationFrame(resized); /* if the canvas was hidden and shown within one frame, the observer stays silent */
  if (wanted) requestAnimationFrame(goWanted); else if (selected && selected !== was) requestAnimationFrame(() => { if (started && plan && selected && measure()) showSelected(); });
});

/* ---------- search ---------- */
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').toLowerCase();
function find() {
  const input = el('input', {type: 'search', autocomplete: 'off', enterKeyHint: 'search', oninput: list, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); out.querySelector('button')?.click(); } }}), out = el('div.menu-list');
  function list() { const words = plain(input.value).split(/\s+/).filter(Boolean);
    /* Words that are not in the name may be in one job or school, which is then shown. Matching names come first. */
    const hits = Object.values(FA.state.people).map(p => { const name = plain([FA.fullName(p), FA.tx(p.birthName)].join(' ')), rest = words.filter(w => !name.includes(w));
      return {p, name: !rest.length, why: rest.length ? FA.LISTS.flatMap(k => p[k] ?? []).map(e => [e.what, e.where].map(FA.tx).filter(Boolean).join(', ')).find(s => rest.every(w => plain(s).includes(w))) : ''}; })
      .filter(h => h.name || h.why).sort((a, b) => b.name - a.name || FA.fullName(a.p).localeCompare(FA.fullName(b.p), FA.lang));
    out.replaceChildren(...hits.length ? hits.map(({p, why}) => el('button.tree-hit', {type: 'button', onclick: () => { d.close(); FA.focusPerson(p.id); FA.go('person', p.id); }}, FA.portrait(p), el('span', {}, FA.fullName(p), el('small', {}, FA.years(p)), why ? el('small', {}, why) : null))) : [el('p.tree-none', {}, t('tree.find.none'))]); }
  const d = FA.sheet({title: t('tree.find'), body: el('div', {}, FA.field(t('tree.find.label'), input), out)});
  d.classList.add('tree-find'); list(); input.focus();
}
})();
