// CLI-Befehle der Notizpflege: myzel pflege <unterbefehl>.
export const befehlePflege = {
  async pflege({ m, pos, opt, aus, fehlerAus, json }) {
    const np = m.notizpflege;
    const [unter, ...rest] = pos;
    switch (unter) {
      case 'bezuege': {
        if (rest[0] === 'annehmen' || rest[0] === 'ablehnen') {
          const r = np.bezugEntscheiden(rest[1], rest[2], rest[0] === 'annehmen' ? 'angenommen' : 'abgelehnt');
          aus(`Bezug ${r.entscheidung} (Lauf ${r.lauf})`);
          return 0;
        }
        const neu = np.bezuegeVorschlagen({ limit: Number(opt.limit) || 20 });
        const offen = np.offeneBezuege();
        if (opt.json) return json({ neu: neu.length, offen }), 0;
        aus(`${neu.length} neue Vorschläge, ${offen.length} offen:`);
        for (const p of offen) aus(`  ${p.a_titel} ↔ ${p.b_titel}  (${p.aehnlichkeit.toFixed(2)}, ${p.grund})\n    myzel pflege bezuege annehmen ${p.a_id} ${p.b_id}`);
        return 0;
      }
      case 'duplikate': {
        if (rest[0] === 'zusammenfuehren') {
          const r = np.duplikateZusammenfuehren(rest[1], rest[2]);
          aus(`„${r.geloescht.titel}“ in „${r.bleibt.titel}“ zusammengeführt (Lauf ${r.lauf})`);
          return 0;
        }
        np.duplikateFinden({ limit: Number(opt.limit) || 20 });
        const offen = np.offeneDuplikate();
        if (opt.json) return json(offen), 0;
        if (!offen.length) aus('Keine Duplikate gefunden.');
        for (const p of offen) aus(`  ${p.a_titel} = ${p.b_titel}  (${p.aehnlichkeit.toFixed(2)})\n    myzel pflege duplikate zusammenfuehren ${p.a_id} ${p.b_id}`);
        return 0;
      }
      case 'regeln': {
        if (rest[0] === 'setzen') { np.regelnSetzen(JSON.parse(rest.slice(1).join(' '))); aus('Regeln gespeichert.'); return 0; }
        const plan = np.probelauf();
        if (opt.json) return json({ regeln: np.regeln(), plan }), 0;
        aus(`${np.regeln().length} Regel(n), ${plan.length} geplante Schritte (Probelauf, nichts geändert):`);
        for (const s of plan) aus(`  ${s.pfad}: ${s.aktion} ${s.schluessel ? `${s.schluessel}=` : ''}${s.wert}`);
        return 0;
      }
      case 'ausfuehren': {
        const r = np.ausfuehren();
        aus(`${r.schritte} Schritte ausgeführt (Lauf ${r.lauf})${r.fehler.length ? `\nFehler:\n  ${r.fehler.join('\n  ')}` : ''}`);
        return r.fehler.length ? 1 : 0;
      }
      case 'laeufe':
        for (const l of np.laeufeListe({ limit: Number(opt.limit) || 20 })) aus(`${l.id}  ${l.erstellt_am.slice(0, 16).replace('T', ' ')}  ${l.art.padEnd(10)} ${l.status.padEnd(12)} ${l.beschreibung}`);
        return 0;
      case 'rueckgaengig': {
        if (!rest[0]) { fehlerAus('Lauf-ID fehlt (myzel pflege laeufe)'); return 1; }
        const r = np.rueckgaengig(rest[0]);
        aus(`Lauf ${r.id}: ${r.status}${r.fehler.length ? `\n  ${r.fehler.join('\n  ')}` : ''}`);
        return 0;
      }
      case 'canvas': {
        const r = await np.canvasErzeugenKi({ thema: rest.join(' ') });
        aus(`Canvas angelegt: ${r.pfad}`);
        return 0;
      }
      default:
        fehlerAus('myzel pflege bezuege | duplikate | regeln | ausfuehren | laeufe | rueckgaengig <id> | canvas "<thema>"');
        return 1;
    }
  },
};
