// MCP-Server über stdio: McpServer + StdioServerTransport, Schemas mit zod.
// Start: myzel mcp [--agent <name>] [--quelle <name>] oder MYZEL_AGENT / MYZEL_QUELLE.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { alleWerkzeuge, rufeAuf, ANWEISUNG } from './werkzeuge.js';

export const SERVER_NAME = 'myzel-gedaechtnis';
export const SERVER_VERSION = '0.2.0';

const LESEN = new Set(['lesen']);

/** Baut den McpServer mit allen Werkzeugen (ohne Transport, für Tests mit In-Memory-Transport). */
export function baueMcpServer(myzel, { agent, quelle } = {}) {
  const name = agent || quelle || 'unbekannt';
  const q = quelle || agent || 'mcp';
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION }, { instructions: ANWEISUNG });
  const werkzeuge = alleWerkzeuge(myzel);
  for (const w of werkzeuge) {
    server.registerTool(w.name, {
      title: w.titel,
      description: w.beschreibung,
      inputSchema: w.eingabe,
      annotations: { readOnlyHint: LESEN.has(w.art), destructiveHint: w.art === 'loeschen' || w.art === 'aendern', idempotentHint: LESEN.has(w.art) },
    }, async (args) => {
      try {
        const r = await rufeAuf(myzel, werkzeuge, w.name, args || {}, { agent: name, quelle: q });
        return { content: [{ type: 'text', text: JSON.stringify(r ?? null, null, 2) }] };
      } catch (e) {
        return { isError: true, content: [{ type: 'text', text: `Fehler: ${e.message}` }] };
      }
    });
  }
  return { server, werkzeuge };
}

export async function starteMcp(myzel, { agent = process.env.MYZEL_AGENT, quelle = process.env.MYZEL_QUELLE } = {}) {
  const { server } = baueMcpServer(myzel, { agent, quelle });
  const transport = new StdioServerTransport();
  await server.connect(transport);
  const ende = async () => { try { await server.close(); } catch { /* egal */ } await myzel.schliessen(); process.exit(0); };
  process.stdin.on('end', ende);
  process.on('SIGINT', ende);
  process.on('SIGTERM', ende);
  return server;
}
