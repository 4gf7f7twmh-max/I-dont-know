// CLI-Befehle für Plugins, Agentenrechte und Zugriffsprotokoll.
import { alleRechte, rechteSetzen, rechteZuruecksetzen, protokoll } from './mcp/rechte.js';

export const befehleErweiterung = {
  async plugins({ m, pos, aus, fehlerAus }) {
    const [unter, arg] = pos;
    const pv = m.plugins;
    if (unter === 'installieren') { const p = pv.installieren(arg); aus(`Installiert: ${p.name} ${p.version || ''}`); return 0; }
    if (unter === 'entfernen') { aus(pv.entfernen(arg) ? `Entfernt: ${arg} (liegt in plugins/.entfernt)` : `${arg} ist nicht installiert`); return 0; }
    if (unter === 'an' || unter === 'aus') { pv.aktivSetzen(arg, unter === 'an'); aus(`${arg}: ${unter}`); return 0; }
    if (unter === 'aufrufen') {
      const [, , werkzeug, argsJson] = pos;
      aus(JSON.stringify(await pv.aufrufen(arg, werkzeug, argsJson ? JSON.parse(argsJson) : {}), null, 2));
      return 0;
    }
    if (unter && unter !== 'liste') { fehlerAus('myzel plugins [liste | installieren <ordner> | entfernen <name> | an|aus <name> | aufrufen <name> <werkzeug> <json>]'); return 1; }
    const l = pv.liste();
    if (!l.length) aus('Keine Plugins installiert.');
    for (const p of l) aus(`${p.name.padEnd(20)} ${p.fehler ? `Fehler: ${p.fehler}` : `${p.aktiv ? 'an ' : 'aus'}  ${(p.werkzeuge || []).map((w) => w.name).join(', ')}`}`);
    return 0;
  },

  async rechte({ m, pos, opt, aus, json }) {
    const g = m.gedaechtnis;
    const [agent] = pos;
    if (agent && opt.zurueck) { json(rechteZuruecksetzen(g, agent)); return 0; }
    if (agent && (opt.schreiben || opt.loeschen || opt.privat || opt.ordner || opt.projekte || opt.lesen)) {
      const neu = {};
      if (opt.schreiben) neu.schreiben = opt.schreiben;
      if (opt.loeschen) neu.loeschen = opt.loeschen === true || opt.loeschen === 'ja';
      if (opt.privat) neu.privat = opt.privat === true || opt.privat === 'ja';
      if (opt.lesen) neu.lesen = opt.lesen !== 'nein';
      if (opt.ordner) neu.ordner = String(opt.ordner).split(',').filter(Boolean);
      if (opt.projekte) neu.projekte = String(opt.projekte).split(',').filter(Boolean);
      json(rechteSetzen(g, agent, neu));
      return 0;
    }
    for (const r of agent ? alleRechte(g).filter((x) => x.agent === agent) : alleRechte(g)) {
      aus(`${r.agent.padEnd(18)} lesen ${r.lesen ? 'ja' : 'nein'}, schreiben ${r.schreiben}, löschen ${r.loeschen ? 'ja' : 'nein'}, privat ${r.privat ? 'ja' : 'nein'}${r.ordner.length ? `, Ordner ${r.ordner.join(',')}` : ''}${r.projekte.length ? `, Projekte ${r.projekte.join(',')}` : ''}`);
    }
    return 0;
  },

  async protokoll({ m, opt, aus }) {
    for (const z of protokoll(m.gedaechtnis, { agent: opt.agent, limit: Number(opt.limit) || 50 })) {
      aus(`${z.zeit.slice(0, 19).replace('T', ' ')}  ${z.agent.padEnd(14)} ${z.erlaubt ? '   ' : 'NEIN'} ${z.werkzeug.padEnd(26)} ${z.ziel || ''}${z.hinweis ? `  (${z.hinweis})` : ''}`);
    }
    return 0;
  },
};
