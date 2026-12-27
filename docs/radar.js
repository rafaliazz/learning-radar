// Shared by the public viewer (docs/index.html), the local editor (editor.html) and server.mjs.
// Data is CSV in the Thoughtworks BYOR format, plus BYOR's optional status column.
export const RINGS = ['Adopt', 'Trial', 'Assess', 'Hold'];
export const QUADS = ['Techniques', 'Tools', 'Platforms', 'Languages & Frameworks'];
export const STATUS = ['', 'New', 'Moved In', 'Moved Out', 'No Change'];
export const COLORS = ['#3fb950', '#f0883e', '#58a6ff', '#bc8cff']; // GitHub dark accents, to match rafaliazz.github.io
export const COLS = ['name', 'ring', 'quadrant', 'isNew', 'status', 'description'];

export function parse(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head = [], ...body] = rows;
  return body.filter(r => r.some(Boolean)).map(r => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])));
}

const csvEsc = v => /[",\r\n]/.test(v = String(v ?? '')) ? `"${v.replaceAll('"', '""')}"` : v;
export const stringify = rows => [COLS, ...rows.map(r => COLS.map(c => r[c]))].map(r => r.map(csvEsc).join(',')).join('\n') + '\n';

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const find = (list, v) => list.find(x => x.toLowerCase() === String(v ?? '').trim().toLowerCase());
// BYOR renamed Hold -> Caution; accept both
export const normalize = b => ({ ...b, quadrant: find(QUADS, b.quadrant) ?? b.quadrant, ring: /^caution$/i.test(b.ring) ? 'Hold' : find(RINGS, b.ring) ?? b.ring });

// deterministic placement: same name -> same spot on every load
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const C = 300, R = [0.38, 0.62, 0.82, 1].map(f => f * 280);
const CORNERS = [[12, 22, 'start'], [588, 22, 'end'], [588, 584, 'end'], [12, 584, 'start']];

// Draws the radar into svg and the numbered list into legend. Clickable items carry data-i (index into blips).
export function render(svg, legend, blips, sel) {
  const items = blips.map((b, i) => ({ ...b, i, q: QUADS.indexOf(b.quadrant), r: RINGS.indexOf(b.ring) }))
    .filter(b => b.q >= 0 && b.r >= 0)
    .sort((a, b) => a.q - b.q || a.r - b.r || a.name.localeCompare(b.name));

  let s = R.map((r, k) => `<circle cx="${C}" cy="${C}" r="${r}" fill="${['#2a313c', '#232a33', '#1c222b', '#161b22'][k]}" stroke="#0d1117" stroke-width="2"/>`).reverse().join('');
  s += `<path d="M${C - 280} ${C}H${C + 280}M${C} ${C - 280}V${C + 280}" stroke="#0d1117" stroke-width="4"/>`;
  RINGS.forEach((n, k) => s += `<text class="rl" x="${C + 5}" y="${C - (R[k] + (k ? R[k - 1] : 0)) / 2}">${n}</text>`);
  QUADS.forEach((n, q) => s += `<text class="ql" x="${CORNERS[q][0]}" y="${CORNERS[q][1]}" style="text-anchor:${CORNERS[q][2]};fill:${COLORS[q]}">${esc(n)}</text>`);

  const placed = [];
  items.forEach((b, n) => {
    b.n = n + 1;
    // quadrant order: top-left, top-right, bottom-right, bottom-left
    const rand = rng(hash(b.name)), a0 = (b.q + 2) * Math.PI / 2, r0 = b.r ? R[b.r - 1] : 0, r1 = R[b.r];
    let x, y;
    for (let t = 0; t < 80; t++) { // ponytail: rejection sampling, gets crowded past ~40 blips per ring segment
      const a = a0 + rand() * Math.PI / 2, rr = r0 + 12 + rand() * (r1 - r0 - 24);
      x = C + rr * Math.cos(a); y = C + rr * Math.sin(a);
      if (Math.abs(x - C) > 12 && Math.abs(y - C) > 12 && placed.every(([px, py]) => Math.hypot(px - x, py - y) > 21)) break;
    }
    placed.push([x, y]);
    const st = (b.status || '').toLowerCase(), isNew = st === 'new' || (!st && /^true$/i.test(b.isNew));
    s += `<g data-i="${b.i}"><title>${esc(b.name)} (${b.ring})</title>`
      + (isNew ? `<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="${COLORS[b.q]}" stroke-width="2"/>` : '')
      + `<circle cx="${x}" cy="${y}" r="9" fill="${COLORS[b.q]}"`
      + (b.i === sel ? ' stroke="#f0f6fc" stroke-width="3"' : st.startsWith('moved') ? ' stroke="#e6edf3" stroke-width="2" stroke-dasharray="3 2"' : '')
      + `/><text x="${x}" y="${y}">${b.n}</text></g>`;
  });
  svg.innerHTML = s;

  // one numbered list per quadrant, number coloured like the quadrant; empty quadrants are skipped
  legend.innerHTML = QUADS.map((_, q) => {
    const list = items.filter(b => b.q === q);
    return list.length ? `<ol style="--c:${COLORS[q]}">${list.map(b => `<li value="${b.n}" data-i="${b.i}"${b.i === sel ? ' class="sel"' : ''}>${esc(b.name)}</li>`).join('')}</ol>` : '';
  }).join('');
}
