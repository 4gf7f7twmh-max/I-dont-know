// Adapter aus der Konfiguration erstellen. Reihenfolge = Vorrang bei gleicher Eignung.
import { ClaudeCodeAdapter, CodexAdapter, AntigravityAdapter, GeminiAdapter } from './cli-adapter.js';
import { OllamaAdapter, MyzelKiAdapter, ManuellAdapter, AttrappeAdapter } from './weitere-adapter.js';

export const ADAPTER_TYPEN = {
  'claude-code': ClaudeCodeAdapter,
  codex: CodexAdapter,
  antigravity: AntigravityAdapter,
  gemini: GeminiAdapter,
  ollama: OllamaAdapter,
  'myzel-ki': MyzelKiAdapter,
  manuell: ManuellAdapter,
  attrappe: AttrappeAdapter,
};

/** Aliase für Rollen und Kommandozeile: „codex“ meint das erste aktive Codex-Konto. */
export function loeseAgent(adapter, name) {
  if (!name) return null;
  if (adapter.has(name)) return adapter.get(name);
  const kandidaten = [...adapter.values()].filter((a) => a.typ === name || a.name.startsWith(`${name}:`) || (name === 'agy' && a.typ === 'antigravity'));
  return kandidaten.find((a) => a.aktiv) || kandidaten[0] || null;
}

export function erstelleAdapter(konfig, { env = process.env, ki = null, ersatz = {} } = {}) {
  const adapter = new Map();
  for (const [name, einst] of Object.entries(konfig.agenten || {})) {
    if (!einst) continue;
    const Typ = ADAPTER_TYPEN[einst.typ];
    if (!Typ) continue;
    const a = ersatz[name] || new Typ(name, { zeitlimitSekunden: konfig.zeitlimitSekunden, ...einst }, { env, ki });
    adapter.set(name, a);
  }
  for (const [name, a] of Object.entries(ersatz)) if (!adapter.has(name)) adapter.set(name, a);
  return adapter;
}
