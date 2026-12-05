// Notizsuche: Hybrid nur über Notizen, mit Ausschnitt und Pfad.
export async function notizenSuchen({ g, vektor, notizen }, frage, { limit = 20, projekt, maxVertraulich = 'intern', netz = true } = {}) {
  let treffer;
  if (!frage?.trim()) treffer = g.neueste({ limit, art: 'notiz', projekt, maxVertraulich });
  else if (vektor) treffer = netz && vektor.netzmodell ? await vektor.netzHybrid(frage, { limit, art: 'notiz', projekt, maxVertraulich }) : await vektor.hybrid(frage, { limit, art: 'notiz', projekt, maxVertraulich });
  else treffer = g.suchen(frage, { limit, art: 'notiz', projekt, maxVertraulich });
  return treffer.map((e) => {
    const z = notizen?.zeile(e.id);
    let ausschnitt = e.ausschnitt;
    if (!ausschnitt && e.vertraulich !== 'privat') {
      const text = String(e.inhalt || '');
      const w = String(frage || '').toLowerCase().split(/\s+/).find((x) => x.length > 2 && text.toLowerCase().includes(x));
      const i = w ? text.toLowerCase().indexOf(w) : 0;
      ausschnitt = (i > 40 ? '… ' : '') + text.slice(Math.max(0, i - 40), i + 160).replace(/\s+/g, ' ') + (text.length > i + 160 ? ' …' : '');
    }
    return { id: e.id, titel: e.titel, pfad: z?.pfad || null, tags: e.tags, projekt: e.projekt, ausschnitt, treffer: e.treffer, netz: e.netz, wert: e.wert ?? e.punkte };
  });
}
