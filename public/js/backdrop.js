/* Pressed plants behind the tree, drawn by code: linden (the German family-tree tree) and fern.
   Every shape is a translucent silhouette, so overlaps turn paler, as on a herbarium sheet. The drawing is the same every time. */
(() => {
const FA = window.FA;
/* ---------- small geometry kit ---------- */
let seed = 1;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const n = v => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.');
const P = (x, y) => n(x) + ' ' + n(y);
const RAD = Math.PI / 180;
const polar = (x, y, deg, r) => [x + Math.cos(deg * RAD) * r, y + Math.sin(deg * RAD) * r];
const cubic = (a, b, c, d, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };
const quad = (a, b, c, t) => { const u = 1 - t; return [0, 1].map(i => u * u * a[i] + 2 * u * t * b[i] + t * t * c[i]); };
const line = (d, w, o, extra = '') => `<path class="plant-line" d="${d}" stroke-width="${w}" stroke-opacity="${o}"${extra}/>`;
const fill = (d, o) => `<path d="${d}" fill-opacity="${o}"/>`;
const use = (id, x, y, deg, sx, sy = sx, extra = '') => `<use href="#${id}" transform="translate(${P(x, y)})rotate(${n(deg)})scale(${+sx.toFixed(3)} ${+sy.toFixed(3)})"${extra}/>`;
/* A stem that tapers along a cubic curve, as a filled shape */
const stem = (a, b, c, d, w0, w1) => { const L = [], R = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, p = cubic(a, b, c, d, t), q = cubic(a, b, c, d, t + .01), h = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, w = (w0 + (w1 - w0) * t) / 2;
    const nx = -(q[1] - p[1]) / h * w, ny = (q[0] - p[0]) / h * w; L.push(P(p[0] + nx, p[1] + ny)); R.unshift(P(p[0] - nx, p[1] - ny)); }
  return 'M' + L.concat(R).join('L') + 'z'; };

/* ---------- linden leaf: heart-shaped, lopsided at the base, saw-toothed, with a drawn-out tip ----------
   Points along +x from the end of its stalk at 0 0; 100 long. */
function leaf(bend, lop, teeth, ladder, saw = 1) {
  const warp = ([x, y]) => [x, y + bend * x * Math.abs(x) / 1e4];
  const side = s => { const k = s > 0 ? 1 + lop : 1 - lop, back = s > 0 ? 1 + 2 * lop : 1 - 2 * lop, seg = [
      [[0, 0], [-9 * back, 5], [-17 * back, 20], [-6 * back, 33]], [[-6 * back, 33], [6, 47], [38, 45], [60, 26]], [[60, 26], [75, 13], [85, 5], [106, 0]]];
    const pts = []; for (const g of seg) for (let i = 0; i < 40; i++) { const p = cubic(...g, i / 40); pts.push([p[0], p[1] * k * s]); } pts.push([106, 0]);
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return f => { const L = f * len[len.length - 1]; let i = 1; while (i < len.length - 1 && len[i] < L) i++;
      const a = pts[i - 1], b = pts[i], h = len[i] - len[i - 1] || 1, t = (L - len[i - 1]) / h;
      return {p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], nx: -(b[1] - a[1]) / h * s, ny: (b[0] - a[0]) / h * s}; }; };
  const edge = [side(1), side(-1)];
  const half = at => { const out = []; for (let i = 0; i < teeth; i++) { const a = i / teeth, h = !saw ? 0 : i < 2 || i > teeth - 3 ? .3 : rnd(1.5, 2.7) * (28 / teeth) ** .5, q = at(a + rnd(.74, .86) / teeth), m = at(a + .4 / teeth);
      out.push([warp(at(a).p), warp([m.p[0] + m.nx * h * .7, m.p[1] + m.ny * h * .7]), warp([q.p[0] + q.nx * h, q.p[1] + q.ny * h])]); } return out; };
  const [r, l] = edge.map(half), tip = warp([107, 0]);
  const outline = 'M' + r.map(([a, m, q]) => P(...a) + 'Q' + P(...m) + ' ' + P(...q)).join('L') + 'L' + P(...tip) + l.reverse().map(([a, m, q]) => 'L' + P(...q) + 'Q' + P(...m) + ' ' + P(...a)).join('') + 'z';
  /* veins: three from the base on each side, then pairs along the midrib; outer side branches; ladder-like cross veins */
  let main = 'M0 0Q' + P(...warp([52, 0]).map((v, i) => i ? v * .1 : v)) + ' ' + P(...tip), side2 = '', fine = '';
  const from = [0, 0, 11, 25, 39, 53, 66, 78], to = [.17, .335, .48, .585, .675, .755, .83, .9];
  edge.forEach((at, e) => { const v = from.map((x, i) => { const a = warp([x + (i > 1 ? e * 4 : 0), 0]), b = warp(at(to[i] + e * .012).p.map(c => c * .985)), dx = b[0] - a[0], dy = b[1] - a[1], s = (e ? -1 : 1) * .13;
      return [a, [(a[0] + b[0]) / 2 - dy * s, (a[1] + b[1]) / 2 + dx * s], b]; });
    v.forEach(([a, c, b], i) => { side2 += `M${P(...a)}Q${P(...c)} ${P(...b)}`;
      if (i < 5) for (const u of i < 2 ? [.35, .55, .75] : [.5, .74]) { const p = quad(a, c, b, u), prev = i ? to[i - 1] : .02, q = warp(at(to[i] - (to[i] - prev) * (.95 - u) * .95).p.map(k => k * .97)), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + (e ? -1.5 : 1.5)]; fine += `M${P(...p)}Q${P(...m)} ${P(...q)}`; }
      const w = v[i + 1]; if (w && ladder) for (let u = .16; u < .93; u += ladder / (Math.hypot(b[0] - a[0], b[1] - a[1]) + 8)) { const p = quad(a, c, b, u), q = quad(...w, Math.min(.96, u * .96 + rnd(-.03, .05))), k = rnd(-1.6, 1.6); fine += `M${P(...p)}Q${P((p[0] + q[0]) / 2 + k, (p[1] + q[1]) / 2 + k)} ${P(...q)}`; } }); });
  return {outline, main, side: side2, fine};
}
const leafDefs = (id, L) => `<path id="${id}o" d="${L.outline}"/><g id="${id}v" class="plant-line"><path d="${L.fine}" stroke-width=".35" stroke-opacity=".34"/><path d="${L.side}" stroke-width=".8" stroke-opacity=".5"/><path d="${L.main}" stroke-width="1.5" stroke-opacity=".62"/></g>`;
/* A leaf on its stalk, from the twig at x y. */
function hangLeaf(id, x, y, deg, len, {stalk = .34, curl = 14, flat = 1, o = .3} = {}) {
  const s = len / 106, [bx, by] = polar(x, y, deg - curl, len * stalk), [cx, cy] = polar(x, y, deg - curl * 2.4, len * stalk * .55);
  const pet = line(`M${P(x, y)}Q${P(cx, cy)} ${P(bx, by)}`, n(len * .017), Math.min(.75, o * 1.9));
  const u = extra => use(id + 'o', bx, by, deg, s, s * flat, extra);
  return pet + u(` fill-opacity="${o}"`) + use(id + 'v', bx, by, deg, s, s * flat);
}
/* ---------- linden blossom: a pale strap-shaped bract, joined to the flower stalk along half its length ---------- */
const flower = r => { let st = '', dots = '', pet = ''; const turn = rnd(0, 72);
  for (let i = 0; i < 5; i++) { const a = turn + i * 72, [x, y] = polar(0, 0, a, r), [p, q] = polar(0, 0, a - 24, r * .72), [u, v] = polar(0, 0, a + 24, r * .72); pet += `M0 0Q${P(p, q)} ${P(x, y)}Q${P(u, v)} 0 0z`; }
  for (let i = 0; i < 22; i++) { const [x, y] = polar(0, 0, i * 16.4 + rnd(-5, 5), r * rnd(.75, 1.2)); st += `M0 0L${P(x, y)}`; dots += `M${P(x, y)}h0`; }
  return fill(pet, .38) + line(st, .5, .5) + line(dots, 1.9, .8) + line('M0 0h0', r * .42, .6); };
function blossom() {
  const at = (x, y, a, s) => use('bd-f', x, y, a, s);
  const tips = [[128, -30, 1], [150, -10, .95], [146, 16, 1.05], [126, 34, .9]], buds = [[136, -44], [164, -27], [166, 3], [161, 29], [141, 48]];
  let d = 'M0 0Q30 3 62 1Q82 0 100 2M100 2Q112 -8 128 -30M100 2Q122 2 150 -10M100 2Q124 8 146 16M100 2Q110 18 126 34M119 -18Q126 -34 136 -44M132 -3Q150 -12 164 -27M126 9Q148 12 166 3M126 9Q146 26 161 29M112 17Q126 40 141 48';
  return `<g id="bd-b">${fill('M4 -1C14 -17 44 -21 78 -17C100 -15 116 -12 121 -5C112 3 90 5 66 4C40 4 18 8 4 -1z', .3)}`
    + line('M4 -1Q60 -4 121 -5M18 -3Q30 -12 44 -14M34 -3Q48 -12 62 -14M50 -4Q66 -13 80 -13M68 -5Q84 -12 97 -11M26 -3Q36 3 50 3M46 -3Q58 3 72 2M66 -4Q80 2 92 1', .5, .45)
    + line(d, 1.2, .72) + tips.map(([x, y, s], i) => at(x, y, i * 31, s)).join('') + line(buds.map(([x, y]) => `M${P(x, y)}h0`).join(''), 6.4, .62) + '</g>'; }
function linden() {
  seed = 41;
  const defs = `<path id="bd-s" d="${leaf(8, .05, 9, 0, 0).outline}"/>` + leafDefs('bd-1', leaf(9, .07, 30, 5.4)) + leafDefs('bd-2', leaf(-7, -.09, 28, 5.6)) + `<g id="bd-f">${flower(13)}</g>` + blossom();
  const twig = [[654, -4], [548, 40], [450, 76], [352, 128], [268, 200], [214, 276]];
  let wood = ''; for (let i = 0; i < 5; i++) { const [a, b] = [twig[i], twig[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1]; wood += stem(a, [a[0] + dx * .33 - dy * .05, a[1] + dy * .33 + dx * .05], [a[0] + dx * .66 - dy * .05, a[1] + dy * .66 + dx * .05], b, 9 - i * 1.4, 7.6 - i * 1.4); }
  const bud = twig.slice(1).map(([x, y], i) => { const [p, q] = polar(x, y, i % 2 ? 250 : 60, 9 - i); return `M${P(x, y)}L${P(p, q)}`; }).join('');
  return `<svg class="backdrop-linden" viewBox="0 0 600 600"><defs>${defs}</defs>`
    + ''
    + hangLeaf('bd-1', 548, 40, 74, 236, {o: .36}) + hangLeaf('bd-2', 450, 76, 196, 176, {o: .26, curl: -16, flat: .86})
    + hangLeaf('bd-2', 352, 128, 72, 188, {o: .3, curl: 12}) + hangLeaf('bd-1', 268, 200, 176, 152, {o: .26, curl: -18}) + hangLeaf('bd-2', 214, 276, 112, 138, {o: .26, stalk: .26, curl: 4, flat: .92})
    + fill(wood, .54) + line(bud, 7, .5) + use('bd-b', 450, 78, 98, 1.32) + use('bd-b', 268, 200, 82, .98, -.98) + '</svg>';
}

/* ---------- fern: twice-divided frond. One pinna is drawn, the frond repeats it along a bending stalk ---------- */
function pinna(id, pairs) { let d = '', rib = 'M0 0Q50 1 100 -5';
  for (let i = 0; i < pairs; i++) { const t = (i + .5) / pairs, x = 100 * t, y = -5 * t * t + 1 * t, len = 17 * (1 - t) ** .62 * (i === 0 ? .92 : 1) + 1.6, w = 100 / pairs * .56;
    for (const s of [1, -1]) { const a = s * (64 - 18 * t) + rnd(-3, 3), l = len * rnd(.93, 1.05), R = (u, v) => { const c = Math.cos(a * RAD), q = Math.sin(a * RAD); return P(x + u * c - v * q, y + u * q + v * c); };
      /* a leaflet: broad foot, scalloped edge, blunt tip */
      d += `M${R(0, -w * .9)}Q${R(l * .2, -w * 1.15)} ${R(l * .36, -w * .82)}Q${R(l * .55, -w * 1.02)} ${R(l * .68, -w * .6)}Q${R(l * .95, -w * .6)} ${R(l, 0)}Q${R(l * .92, w * .55)} ${R(l * .66, w * .62)}Q${R(l * .52, w * 1)} ${R(l * .34, w * .8)}Q${R(l * .15, w * 1.1)} ${R(0, w * .9)}z`;
      if (len > 5) rib += `M${P(x, y)}L${R(l * .8, 0)}`; } }
  return `<g id="${id}"><path d="${d}"/><path class="plant-line" d="${rib}" stroke-width=".9" stroke-opacity=".5"/></g>`; }
function fern() {
  seed = 77;
  const a = [96, 760], b = [84, 520], c = [150, 250], d = [372, 92], N = 27; let out = '';
  for (let i = 0; i < N; i++) { const t = .2 + .795 * (1 - (1 - i / N) ** 1.18), p = cubic(a, b, c, d, t), q = cubic(a, b, c, d, t + .005), dir = Math.atan2(q[1] - p[1], q[0] - p[0]) / RAD, u = i / N;
    const len = 1.72 * Math.min(1, .5 + u * 2.1) * (1 - u) ** .82 + .06;
    for (const s of [1, -1]) out += use('bd-p', p[0], p[1], dir + s * (74 - 22 * u) + rnd(-2.5, 2.5), len, s * (len * .62 + .3) * (1 - u * .35)); }
  const frond = `<g id="bd-fr">${out}<path d="${stem(a, b, c, d, 7, .8)}" fill-opacity=".55"/></g>`;
  /* a young frond, still rolled up */
  const spiral = (k, off) => polar(262, 560, 180 + k * 830, 34 * (1 - k) ** .85 + 2 + off), out1 = [], in1 = []; let hair = '';
  for (let i = 0; i <= 90; i++) { const k = i / 90, w = 4.2 * (1 - k * .62); out1.push(P(...spiral(k, w))); in1.unshift(P(...spiral(k, -w))); if (i < 74) hair += `M${P(...spiral(k, w))}L${P(...spiral(k + .006, w + 3.2 * (1 - k * .8)))}`; }
  return `<svg class="backdrop-fern" viewBox="0 0 500 700"><defs>${pinna('bd-p', 13)}</defs>`
    + `<use href="#bd-fr" fill-opacity=".33" opacity=".42" transform="translate(-86 96)rotate(-17 96 700)scale(.94)"/>`
    + `<g fill-opacity=".33">${frond}</g>` + fill(stem([196, 740], [200, 670], [212, 620], [226, 560], 10, 8.4) + 'M' + out1.concat(in1).join('L') + 'z', .5) + line(hair, 1.3, .5) + '</svg>';
}

let art;
const node = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };
FA.backdrop = () => { art ??= fern() + linden(); const box = FA.el('div.backdrop', {'aria-hidden': 'true'}); box.append(node(art)); return box; };

/* A linden twig in the text colour, for empty states. Size it with CSS width/height; 96px by default. */
const sprigs = {leaf() {
  seed = 41; const leafAt = (L, x, y, deg, len) => `<g transform="translate(${x} ${y})rotate(${deg})scale(${n(len / 1.06) / 100})">${fill(L.outline, .26)}${line(L.side, 1.7, .7)}${line(L.main, 2.6, .9)}</g>`;
  const A = leaf(9, .07, 17), B = leaf(-7, -.09, 17);
  return leafAt(A, 39, 36, 98, 46) + leafAt(B, 60, 24, 32, 38) + leafAt(B, 25, 27, 168, 26)
    + line('M88 4Q68 10 50 17Q36 21 18 13M50 17Q42 24 39 36M66 11Q62 16 60 24M34 19Q28 21 25 27', 1.7, .9)
    + fill('M54 33C62 40 66 55 65 70C61 72 58 69 57 62C55 50 52 42 54 33z', .4) + line('M57 14Q54 26 57 40Q60 54 68 62M66 60Q74 64 80 63M66 60Q71 70 78 74M66 60Q67 72 66 80', 1.1, .9) + line('M81 63h0M79 75h0M66 81h0', 6, .85); }};
FA.sprig = (kind = 'leaf') => node(`<svg class="sprig" viewBox="0 0 96 96" aria-hidden="true">${(sprigs[kind] || sprigs.leaf)()}</svg>`).firstChild;
})();
