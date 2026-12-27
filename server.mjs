// Learning radar: zero-dependency server. Run: node server.mjs   Self-check: node server.mjs test
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

const DIR = import.meta.dirname, DB = path.join(DIR, 'radar.csv'), PORT = process.env.PORT || 4321;
// BYOR columns (name,ring,quadrant,isNew,description) + its optional status column
const COLS = ['name', 'ring', 'quadrant', 'isNew', 'status', 'description'];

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

const esc = v => /[",\r\n]/.test(v = String(v ?? '')) ? `"${v.replaceAll('"', '""')}"` : v;
export const stringify = rows => [COLS, ...rows.map(r => COLS.map(c => r[c]))].map(r => r.map(esc).join(',')).join('\n') + '\n';

const send = (res, code, body, type = 'text/plain') => { res.writeHead(code, { 'content-type': type }); res.end(body); };

const server = http.createServer(async (req, res) => {
  try {
    if (req.url === '/api' && req.method === 'GET') {
      const text = await fs.readFile(DB, 'utf8').catch(e => e.code === 'ENOENT' ? '' : Promise.reject(e));
      return send(res, 200, JSON.stringify(parse(text)), 'application/json');
    }
    if (req.url === '/api' && req.method === 'PUT') {
      let body = '';
      for await (const c of req) if ((body += c).length > 5e6) return send(res, 413, 'too large');
      const rows = JSON.parse(body);
      if (!Array.isArray(rows) || !rows.every(r => r && typeof r.name === 'string' && r.name.trim()))
        return send(res, 400, 'expected an array of blips, each with a name');
      await fs.writeFile(DB + '.tmp', stringify(rows)); // write-then-rename so a crash never truncates the CSV
      await fs.rename(DB + '.tmp', DB);
      return send(res, 204, '');
    }
    if (req.url === '/' && req.method === 'GET')
      return send(res, 200, await fs.readFile(path.join(DIR, 'index.html')), 'text/html; charset=utf-8');
    send(res, 404, 'not found');
  } catch (e) { send(res, e instanceof SyntaxError ? 400 : 500, String(e.message)); }
});

if (process.argv[2] === 'test') {
  const { deepEqual } = (await import('node:assert')).default;
  const rows = [{ name: 'a,"b"', ring: 'Adopt', quadrant: 'Tools', isNew: 'TRUE', status: 'New', description: 'line1\nline2' }];
  deepEqual(parse(stringify(rows)), rows);
  deepEqual(parse('﻿name,ring\r\nx,Trial\r\n\r\n'), [{ name: 'x', ring: 'Trial' }]);
  deepEqual(parse(''), []);
  console.log('ok');
} else server.listen(PORT, '127.0.0.1', () => console.log(`Learning radar on http://localhost:${PORT}`));
