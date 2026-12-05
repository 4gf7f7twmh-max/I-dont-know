// Abläufe: Zerlegen (Planer, max. 6 Schritte) und Agenten-Rat (bis zu 3 Anbieter, ein Richter).
import { kurztitel } from './orchestrator.js';
import { loeseAgent } from '../agenten/register.js';
import { waehleAgenten } from './router.js';

export const MAX_SCHRITTE = 6;

export function leseSchritte(text) {
  const t = String(text || '');
  const m = t.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const liste = Array.isArray(j) ? j : j.schritte;
    if (!Array.isArray(liste) || !liste.length) return null;
    return liste.slice(0, MAX_SCHRITTE).map((s, i) => (typeof s === 'string' ? { titel: kurztitel(s), aufgabe: s } : {
      titel: s.titel || kurztitel(s.aufgabe || `Schritt ${i + 1}`), aufgabe: s.aufgabe || s.titel || '', rolle: s.rolle || null,
    })).filter((s) => s.aufgabe);
  } catch { return null; }
}

export async function zerlegen(orch, { aufgabe, projekt, privat = false, signal, beiSchritt } = {}) {
  const g = orch.g;
  const haupt = g.speichern({ art: 'aufgabe', titel: kurztitel(aufgabe), inhalt: aufgabe, projekt: projekt || orch.konfig.projekt, quelle: orch.quelle, vertraulich: privat ? 'privat' : 'intern', status: 'laeuft', metadaten: { ablauf: 'zerlegen' } });
  const rollen = Object.keys(orch.konfig.rollen || {}).filter((r) => r !== 'planer' && r !== 'zusammenfasser');
  const planFrage = `Zerlege die folgende Aufgabe in 2 bis 5 klar abgegrenzte Schritte. Antworte NUR mit JSON der Form {"schritte":[{"titel":"…","aufgabe":"…","rolle":"${rollen.join('|')}"}]}.\n\nAufgabe: ${aufgabe}`;
  let schritte;
  try {
    const plan = await orch.frage({ aufgabe: planFrage, rolle: 'planer', projekt, privat, elternId: haupt.id, signal, quelle: 'myzel', mitVorwissen: false });
    schritte = leseSchritte(plan.text);
  } catch { schritte = null; }
  if (!schritte) schritte = [{ titel: kurztitel(aufgabe), aufgabe, rolle: null }];
  const ergebnisse = [];
  for (const [i, s] of schritte.entries()) {
    const vorher = ergebnisse.map((e, j) => `### Ergebnis Schritt ${j + 1}: ${e.titel}\n${e.text}`).join('\n\n');
    const text = `${s.aufgabe}${vorher ? `\n\nBisherige Ergebnisse:\n\n${vorher}` : ''}\n\n(Gesamtaufgabe: ${aufgabe})`;
    const rolle = s.rolle && orch.konfig.rollen?.[s.rolle] ? s.rolle : null;
    try {
      const r = await orch.frage({ aufgabe: text, rolle, projekt, privat, elternId: haupt.id, signal, quelle: 'myzel' });
      ergebnisse.push({ titel: s.titel, text: r.text, agent: r.agent, rolle, id: r.ergebnis?.id });
    } catch (e) { ergebnisse.push({ titel: s.titel, text: `(fehlgeschlagen: ${e.message})`, fehler: true, rolle }); }
    beiSchritt?.({ nr: i + 1, von: schritte.length, ...ergebnisse.at(-1) });
  }
  let zusammen;
  if (ergebnisse.length > 1) {
    const text = `Führe die Ergebnisse zu einer klaren Antwort auf die Gesamtaufgabe zusammen und markiere Widersprüche.\n\nGesamtaufgabe: ${aufgabe}\n\n${ergebnisse.map((e, j) => `### Schritt ${j + 1}: ${e.titel} (${e.agent || '–'})\n${e.text}`).join('\n\n')}`;
    try { zusammen = await orch.frage({ aufgabe: text, rolle: 'zusammenfasser', projekt, privat, elternId: haupt.id, signal, quelle: 'myzel', mitVorwissen: false }); } catch { zusammen = null; }
  }
  const endText = zusammen?.text || ergebnisse.map((e) => e.text).join('\n\n');
  const ergebnis = g.speichern({ art: 'ergebnis', titel: `Ergebnis (zerlegt): ${kurztitel(aufgabe)}`, inhalt: endText, projekt: haupt.projekt, vertraulich: haupt.vertraulich, quelle: zusammen?.agent || 'myzel', metadaten: { ablauf: 'zerlegen', schritte: ergebnisse.map((e) => ({ titel: e.titel, agent: e.agent, rolle: e.rolle })) } });
  g.verknuepfen(ergebnis.id, haupt.id, 'beantwortet', { herkunft: 'myzel' });
  for (const e of ergebnisse) if (e.id) g.verknuepfen(ergebnis.id, e.id, 'basiert_auf', { herkunft: 'myzel' });
  g.aktualisieren(haupt.id, { status: ergebnisse.some((e) => !e.fehler) ? 'erledigt' : 'fehlgeschlagen' });
  return { aufgabe: g.holen(haupt.id), schritte: ergebnisse, ergebnis, text: endText };
}

export function leseUrteil(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (!m) return { antwort: String(text || '').trim(), widersprueche: [] };
  try {
    const j = JSON.parse(m[0]);
    return { antwort: String(j.antwort || text).trim(), widersprueche: Array.isArray(j.widersprueche) ? j.widersprueche : [] };
  } catch { return { antwort: String(text || '').trim(), widersprueche: [] }; }
}

/** Rat: bis zu 3 Agenten verschiedener Anbieter parallel, ein Richter vergleicht. */
export async function rat(orch, { aufgabe, agenten, richter, projekt, signal } = {}) {
  const g = orch.g;
  let auswahl;
  if (agenten?.length) auswahl = agenten.map((n) => loeseAgent(orch.adapter, n)).filter(Boolean);
  else {
    const k = await waehleAgenten({ adapter: orch.adapter, g, konfig: orch.konfig }, { aufgabe, kategorie: 'allgemein' });
    const anbieter = new Set();
    auswahl = [];
    for (const x of k) { if (x.adapter.lokal || anbieter.has(x.adapter.anbieter)) continue; anbieter.add(x.adapter.anbieter); auswahl.push(x.adapter); if (auswahl.length >= 3) break; }
  }
  if (!auswahl.length) throw new Error('Kein Agent für den Rat verfügbar');
  const haupt = g.speichern({ art: 'aufgabe', titel: kurztitel(aufgabe), inhalt: aufgabe, projekt: projekt || orch.konfig.projekt, quelle: orch.quelle, status: 'laeuft', metadaten: { ablauf: 'rat', agenten: auswahl.map((a) => a.name) } });
  const antworten = await Promise.all(auswahl.map(async (a) => {
    try { const r = await orch.frage({ aufgabe, agent: a.name, projekt, elternId: haupt.id, signal, quelle: 'myzel' }); return { agent: a.name, text: r.text, id: r.ergebnis?.id }; }
    catch (e) { return { agent: a.name, fehler: e.message }; }
  }));
  const gute = antworten.filter((a) => !a.fehler);
  if (!gute.length) { g.aktualisieren(haupt.id, { status: 'fehlgeschlagen' }); throw new Error(`Rat ohne Antworten: ${antworten.map((a) => `${a.agent}: ${a.fehler}`).join(' | ')}`); }
  const richterName = richter || orch.konfig.rollen?.pruefer?.agent;
  const text = `Vergleiche die Antworten mehrerer Agenten auf dieselbe Frage. Gib die beste, zusammengeführte Antwort und nenne Widersprüche. Antworte NUR mit JSON: {"antwort":"…","widersprueche":[{"a":"<agent>","b":"<agent>","punkt":"…"}]}\n\nFrage: ${aufgabe}\n\n${gute.map((a) => `### ${a.agent}\n${a.text}`).join('\n\n')}`;
  let urteil = { antwort: gute[0].text, widersprueche: [] }, richterAgent = null;
  try {
    const r = await orch.frage({ aufgabe: text, agent: richterName && loeseAgent(orch.adapter, richterName) ? richterName : undefined, rolle: richterName ? undefined : 'pruefer', projekt, elternId: haupt.id, signal, quelle: 'myzel', mitVorwissen: false });
    urteil = leseUrteil(r.text);
    richterAgent = r.agent;
  } catch { /* erste Antwort bleibt */ }
  const nachName = new Map(gute.map((a) => [a.agent, a]));
  for (const w of urteil.widersprueche) {
    const a = nachName.get(w.a), b = nachName.get(w.b);
    if (a?.id && b?.id && a.id !== b.id) g.verknuepfen(a.id, b.id, 'widerspricht', { herkunft: 'ki', grund: String(w.punkt || '').slice(0, 300) });
  }
  const ergebnis = g.speichern({ art: 'ergebnis', titel: `Rat: ${kurztitel(aufgabe)}`, inhalt: urteil.antwort, projekt: haupt.projekt, quelle: richterAgent || 'myzel', metadaten: { ablauf: 'rat', richter: richterAgent, widersprueche: urteil.widersprueche } });
  g.verknuepfen(ergebnis.id, haupt.id, 'beantwortet', { herkunft: 'myzel' });
  for (const a of gute) if (a.id) g.verknuepfen(ergebnis.id, a.id, 'basiert_auf', { herkunft: 'myzel' });
  g.aktualisieren(haupt.id, { status: 'erledigt' });
  return { aufgabe: g.holen(haupt.id), antworten, urteil, ergebnis, text: urteil.antwort, richter: richterAgent };
}
