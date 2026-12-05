// Frage → Doppelte → Vorwissen → Prompt → Agent → Ergebnis speichern und verknüpfen.
import { findeDoppelt, istZeitabhaengig, verstaerke, umformulierungen } from '../gedaechtnis/doppelte.js';
import { umwegeFuer } from '../wissen/umwege.js';
import { waehleAgenten, kategorie as bestimmeKategorie } from './router.js';
import { behandleFehler } from './limits.js';
import { loeseAgent } from '../agenten/register.js';
import { AgentFehler } from '../agenten/basis.js';
import { GedaechtnisFehler } from '../gedaechtnis/store.js';

export const MAX_KONTEXT_ZEICHEN = 12_000;
export const MAX_EINTRAG_ZEICHEN = 2000;
export const MAX_UMWEG_ZEICHEN = 700;

export function kurztitel(text, max = 80) {
  const z = String(text || '').trim().split('\n').find((x) => x.trim()) || 'Ohne Titel';
  const t = z.replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

function datumZeit(jetzt) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const lokal = jetzt.toLocaleString('de-DE', { dateStyle: 'full', timeStyle: 'short', timeZone: zone });
  return `${lokal} (Zeitzone ${zone}, ISO ${jetzt.toISOString()})`;
}

export function bauePrompt({ agent, aufgabe, vorwissen = [], rolle = null, jetzt = new Date() }) {
  const teile = [];
  teile.push(`Du bist "${agent}", ein Teil von Myzel: mehrere KI-Agenten teilen sich ein Gedächtnis. Was ein Agent herausfindet, wissen alle anderen.`);
  teile.push(`Jetzt ist ${datumZeit(jetzt)}.`);
  teile.push([
    'Regeln:',
    '- Beantworte nur die Aufgabe unten.',
    '- Nutze das Vorwissen, wenn es passt, und nenne einen genutzten Eintrag beim Titel.',
    '- Erfinde nichts. Wenn du unsicher bist, sag das.',
    '- Nenne Quellen (URLs), wenn du welche hast.',
    '- Antworte auf Deutsch.',
  ].join('\n'));
  teile.push('Hinweis: Myzel speichert deine Antwort selbst. Lege sie nicht zusätzlich über gedaechtnis_speichern oder aufgabe_abschliessen ab.');
  if (rolle?.anweisung) teile.push(`## Deine Rolle\n\n${rolle.anweisung}`);
  if (vorwissen.length) {
    let budget = MAX_KONTEXT_ZEICHEN;
    const bloecke = [];
    for (const e of vorwissen) {
      const max = e.umweg ? MAX_UMWEG_ZEICHEN : MAX_EINTRAG_ZEICHEN;
      const inhalt = String(e.inhalt || '').trim();
      const text = inhalt.length > max ? inhalt.slice(0, max) + ' …' : inhalt;
      const weg = e.umweg ? `, über ${e.umweg.weg.map((w) => w.titel).join(' → ')}` : '';
      const block = `### [${e.art}] ${e.titel} (${e.id}, von ${e.quelle}, ${String(e.geaendert_am || e.erstellt_am).slice(0, 10)}${weg})\n${text}`;
      if (block.length > budget) break;
      budget -= block.length;
      bloecke.push(block);
    }
    if (bloecke.length) teile.push(`## Vorwissen aus dem gemeinsamen Gedächtnis\n\n${bloecke.join('\n\n')}`);
  }
  teile.push(`## Aufgabe\n\n${aufgabe}`);
  return teile.join('\n\n');
}

/** Markiert, welche Vorwissens-Titel in der Antwort genannt wurden. */
export function quellenListe(vorwissen, text) {
  const t = String(text || '').toLowerCase();
  return vorwissen.map((e) => ({ id: e.id, titel: e.titel, art: e.art, genannt: e.titel.length >= 4 && t.includes(e.titel.toLowerCase()), umweg: !!e.umweg }));
}

export class Orchestrator {
  constructor({ g, vektor = null, adapter, konfig = {}, nachAntwort = null, quelle = 'mensch' }) {
    this.g = g;
    this.vektor = vektor;
    this.adapter = adapter;
    this.konfig = konfig;
    this.nachAntwort = nachAntwort;
    this.quelle = quelle;
  }

  async vorwissen(aufgabe, { projekt, erlaubtPrivat = false, ohne = [], limit = 8 } = {}) {
    let direkt;
    if (this.vektor) direkt = await this.vektor.kontextFuer(aufgabe, { limit, projekt, erlaubtPrivat, ohne });
    else direkt = this.g.suchen(aufgabe, { limit, projekt, maxVertraulich: erlaubtPrivat ? 'privat' : 'intern' }).filter((e) => !ohne.includes(e.id) && !(e.art === 'aufgabe' && e.quelle === 'myzel'));
    const vw = this.konfig.vorwissen || { tiefe: 3, umwege: 4 };
    const umwege = umwegeFuer(this.g, direkt, { tiefe: vw.tiefe, umwege: vw.umwege, erlaubtPrivat }).filter((e) => !ohne.includes(e.id));
    return [...direkt, ...umwege];
  }

  #antwortZu(aufgabeId) {
    const r = this.g.db.prepare(`SELECT e.* FROM verknuepfungen v JOIN eintraege e ON e.id = v.von_id
      WHERE v.zu_id = ? AND v.beziehung = 'beantwortet' AND e.art = 'ergebnis' ORDER BY e.erstellt_am DESC LIMIT 1`).get(aufgabeId);
    return r ? this.g.zeile(r) : null;
  }

  /**
   * @returns {Promise<{ aufgabe, ergebnis, agent, text, ausGedaechtnis, vorwissen, quellen, versuche, kategorie }>}
   */
  async frage({
    aufgabe, agent = null, projekt = this.konfig.projekt || 'allgemein', privat = false, rolle = null, modell, aufwand,
    neu = false, signal, antwort, quelle = this.quelle, elternId = null, cwd, mitVorwissen = true, ausschliessen = [],
  } = {}) {
    if (!aufgabe?.trim()) throw new GedaechtnisFehler('Aufgabe fehlt');
    const rollenEinst = rolle ? this.konfig.rollen?.[rolle] : null;
    if (rolle && !rollenEinst) throw new GedaechtnisFehler(`Unbekannte Rolle „${rolle}“`);
    const vertraulich = privat ? 'privat' : 'intern';
    const kat = bestimmeKategorie(aufgabe, { privat }).kategorie;
    const titel = kurztitel(aufgabe);
    const zeitabhaengig = istZeitabhaengig(aufgabe);
    // 1. Doppelte
    let aufgabeEintrag = null;
    if (!elternId) {
      const d = findeDoppelt(this.g, { art: 'aufgabe', titel, inhalt: aufgabe, projekt, vertraulich });
      if (d) {
        aufgabeEintrag = d.eintrag;
        const vorhanden = this.#antwortZu(d.eintrag.id);
        if (vorhanden && !neu && !zeitabhaengig && !agent && !antwort) {
          verstaerke(this.g, d.eintrag.id, quelle);
          return { aufgabe: this.g.holen(d.eintrag.id), ergebnis: vorhanden, agent: vorhanden.quelle, text: vorhanden.inhalt, ausGedaechtnis: true, vorwissen: [], quellen: vorhanden.metadaten?.quellen || [], versuche: [], kategorie: kat };
        }
      }
    }
    // 2. Aufgabe-Eintrag
    if (aufgabeEintrag) aufgabeEintrag = this.g.aktualisieren(aufgabeEintrag.id, { status: 'laeuft' });
    else {
      aufgabeEintrag = this.g.speichern({ art: 'aufgabe', titel, inhalt: aufgabe, projekt, quelle, vertraulich, status: 'laeuft', metadaten: { kategorie: kat, ...(rolle ? { rolle } : {}) } });
      if (elternId) this.g.verknuepfen(aufgabeEintrag.id, elternId, 'gehoert_zu', { herkunft: 'myzel' });
    }
    const hinweise = [];
    if (!elternId) {
      const aehnlich = await umformulierungen(this.vektor, aufgabe, { ohne: [aufgabeEintrag.id] });
      for (const a of aehnlich) { hinweise.push({ id: a.id, titel: a.titel, aehnlichkeit: a.aehnlichkeit }); this.g.verknuepfen(aufgabeEintrag.id, a.id, 'verwandt', { herkunft: 'automatisch', status: 'vorschlag', staerke: a.aehnlichkeit, grund: 'umformulierung' }); }
    }
    // 3. Kandidaten
    let kandidaten;
    if (agent) {
      const a = loeseAgent(this.adapter, agent);
      if (!a) throw new GedaechtnisFehler(`Unbekannter Agent „${agent}“`);
      if (privat && !a.lokal) throw new GedaechtnisFehler(`Private Aufgaben gehen nur an lokale Agenten, nicht an „${a.name}“`);
      kandidaten = [{ name: a.name, adapter: a, grund: 'vom Menschen gewählt' }];
    } else if (rollenEinst?.agent && loeseAgent(this.adapter, rollenEinst.agent)) {
      const a = loeseAgent(this.adapter, rollenEinst.agent);
      const rest = await waehleAgenten({ adapter: this.adapter, g: this.g, konfig: this.konfig }, { aufgabe, privat, ausschliessen: [a.name, ...ausschliessen] });
      kandidaten = [...(privat && !a.lokal ? [] : [{ name: a.name, adapter: a, grund: `Rolle „${rolle}“` }]), ...rest];
    } else {
      kandidaten = await waehleAgenten({ adapter: this.adapter, g: this.g, konfig: this.konfig }, { aufgabe, privat, ausschliessen });
    }
    if (!kandidaten.length) {
      this.g.aktualisieren(aufgabeEintrag.id, { status: 'fehlgeschlagen', metadaten: { fehler: 'Kein Agent verfügbar' } });
      throw new AgentFehler(`Kein Agent verfügbar${kandidaten.ausgeschlossen?.length ? ` (${kandidaten.ausgeschlossen.map((x) => `${x.name}: ${x.grund}`).join('; ')})` : ''}`, { code: 'kein_agent' });
    }
    // 4. Vorwissen
    const erlaubtPrivat = privat || kandidaten.every((k) => k.adapter.lokal);
    const vorwissen = mitVorwissen ? await this.vorwissen(aufgabe, { projekt, erlaubtPrivat, ohne: [aufgabeEintrag.id] }) : [];
    // 5. Agenten der Reihe nach
    const versuche = [];
    for (const k of kandidaten) {
      if (signal?.aborted) break;
      const prompt = bauePrompt({ agent: k.name, aufgabe, vorwissen, rolle: rollenEinst });
      const start = Date.now();
      let r;
      try {
        r = await k.adapter.ausfuehren({ prompt, cwd, signal, modell, aufwand, antwort });
        if (!r?.text?.trim()) throw new AgentFehler(`${k.name}: leere Antwort`, { code: 'leer' });
      } catch (e) {
        const dauer = Date.now() - start;
        this.g.nutzungProtokollieren({ agent: k.name, aufgabe_id: aufgabeEintrag.id, erfolg: false, dauer_ms: dauer, fehler: String(e.message).slice(0, 500) });
        const l = behandleFehler(this.g, k.name, e);
        versuche.push({ agent: k.name, fehler: e.message, limit: l.limit, bis: l.bis });
        if (agent || e.code === 'ungueltig' || e.code === 'manuell') break;
        continue;
      }
      const dauer = Date.now() - start;
      this.g.nutzungProtokollieren({ agent: k.name, aufgabe_id: aufgabeEintrag.id, erfolg: true, dauer_ms: dauer });
      versuche.push({ agent: k.name, erfolg: true, dauer_ms: dauer });
      // 6. Ergebnis speichern (ein Fehler beim Ablegen zählt nicht als Fehlschlag des Agenten)
      let ergebnis = null;
      const quellen = quellenListe(vorwissen, r.text);
      try {
        const kandidat = { art: 'ergebnis', titel: `Antwort von ${k.name}: ${titel}`, inhalt: r.text, projekt, vertraulich, quelle: k.name };
        const gleich = findeDoppelt(this.g, kandidat);
        if (gleich && this.g.verknuepfung(gleich.eintrag.id, aufgabeEintrag.id, 'beantwortet')) ergebnis = verstaerke(this.g, gleich.eintrag.id, k.name);
        else {
          ergebnis = this.g.speichern({
            ...kandidat,
            metadaten: { modell: r.modell || modell || null, aufwand: r.aufwand || aufwand || null, dauer_ms: dauer, begruendung: k.grund, kategorie: kat, rolle, quellen },
          });
        }
        this.g.verknuepfen(ergebnis.id, aufgabeEintrag.id, 'beantwortet', { herkunft: 'myzel' });
        for (const q of quellen) if (q.genannt) this.g.verknuepfen(ergebnis.id, q.id, 'basiert_auf', { herkunft: 'myzel', grund: 'vorwissen' });
        this.g.aktualisieren(aufgabeEintrag.id, { status: 'erledigt', metadaten: { agent: k.name } });
      } catch (e) {
        versuche.push({ agent: k.name, ablegen: e.message });
      }
      const out = { aufgabe: this.g.holen(aufgabeEintrag.id), ergebnis, agent: k.name, text: r.text, ausGedaechtnis: false, vorwissen, quellen, versuche, kategorie: kat, hinweise, modell: r.modell, aufwand: r.aufwand };
      if (this.nachAntwort && ergebnis) Promise.resolve().then(() => this.nachAntwort(out)).catch(() => {});
      return out;
    }
    this.g.aktualisieren(aufgabeEintrag.id, { status: 'fehlgeschlagen', metadaten: { fehler: versuche.map((v) => `${v.agent}: ${v.fehler}`).join(' | ').slice(0, 1000) } });
    const f = new AgentFehler(`Kein Agent konnte antworten: ${versuche.map((v) => `${v.agent}: ${v.fehler}`).join(' | ')}`, { code: 'alle_fehlgeschlagen' });
    f.versuche = versuche;
    f.aufgabe = aufgabeEintrag;
    throw f;
  }
}
