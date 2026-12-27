// Local editor for the learning radar. Run: node server.mjs   Self-check: node server.mjs test
// Editor: http://localhost:4321   Preview of the public page: http://localhost:4321/view
// Only docs/ is published to GitHub Pages; this server and editor.html stay local.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parse, stringify } from './docs/radar.js';

const DIR = import.meta.dirname, DOCS = path.join(DIR, 'docs'), DB = path.join(DOCS, 'radar.csv'), PORT = process.env.PORT || 4321;
const FILES = {
  '/': [path.join(DIR, 'editor.html'), 'text/html; charset=utf-8'],
  '/view': [path.join(DOCS, 'index.html'), 'text/html; charset=utf-8'],
  '/radar.js': [path.join(DOCS, 'radar.js'), 'text/javascript'],
  '/radar.css': [path.join(DOCS, 'radar.css'), 'text/css'],
  '/radar.csv': [DB, 'text/csv; charset=utf-8'],
};

const send = (res, code, body, type = 'text/plain') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache' }); res.end(body); };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x').pathname;
    if (url === '/api' && req.method === 'GET') {
      const text = await fs.readFile(DB, 'utf8').catch(e => e.code === 'ENOENT' ? '' : Promise.reject(e));
      return send(res, 200, JSON.stringify(parse(text)), 'application/json');
    }
    if (url === '/api' && req.method === 'PUT') {
      let body = '';
      for await (const c of req) if ((body += c).length > 5e6) return send(res, 413, 'too large');
      const rows = JSON.parse(body);
      if (!Array.isArray(rows) || !rows.every(r => r && typeof r.name === 'string' && r.name.trim()))
        return send(res, 400, 'expected an array of blips, each with a name');
      await fs.writeFile(DB + '.tmp', stringify(rows)); // write-then-rename so a crash never truncates the CSV
      await fs.rename(DB + '.tmp', DB);
      return send(res, 204, '');
    }
    const file = FILES[url];
    if (file && req.method === 'GET') return send(res, 200, await fs.readFile(file[0]), file[1]);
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
} else server.listen(PORT, '127.0.0.1', () => console.log(`Editor: http://localhost:${PORT}   Public view: http://localhost:${PORT}/view`));
