// Attrappe eines Ollama-Servers für Tests: /api/tags, /api/embed, /api/generate.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

export function attrappenVektor(text, dim = 64) {
  const v = new Array(dim).fill(0);
  const woerter = String(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
  for (const w of woerter) { const h = createHash('md5').update(w).digest(); v[h[0] % dim] += 1; }
  return v;
}

export async function starteAttrappeOllama({ antwort = 'Antwort der Attrappe.', dim = 64, modelle = ['qwen3-embedding:0.6b', 'qwen3:4b'], generiere } = {}) {
  const anfragen = [];
  const zustand = { antwort, aus: false };
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', async () => {
      const daten = body ? JSON.parse(body) : {};
      anfragen.push({ pfad: req.url, daten });
      if (zustand.aus) { res.writeHead(503); res.end('aus'); return; }
      res.setHeader('content-type', 'application/json');
      if (req.url === '/api/tags') { res.end(JSON.stringify({ models: modelle.map((name) => ({ name, size: 1 })) })); return; }
      if (req.url === '/api/embed') {
        const input = [].concat(daten.input);
        res.end(JSON.stringify({ model: daten.model, embeddings: input.map((t) => attrappenVektor(t, dim)) }));
        return;
      }
      if (req.url === '/api/generate') {
        const text = generiere ? await generiere(daten) : zustand.antwort;
        res.end(JSON.stringify({ model: daten.model, response: text, done: true }));
        return;
      }
      res.writeHead(404); res.end('{}');
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, anfragen, zustand, schliessen: () => new Promise((r) => server.close(r)) };
}
