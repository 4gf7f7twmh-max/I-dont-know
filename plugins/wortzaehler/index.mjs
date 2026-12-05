// Beispiel-Plugin: zählt Wörter. Läuft im Kindprozess, liest Notizen nur über die api.
function zaehlen(text) {
  const ohneKopf = String(text || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const woerter = ohneKopf.split(/[^\p{L}\p{N}'-]+/u).filter(Boolean).length;
  return { woerter, zeichen: ohneKopf.length, lesezeitMinuten: Math.max(1, Math.round(woerter / 200)) };
}

export const werkzeuge = {
  async woerter_zaehlen({ text, notiz }, api) {
    if (notiz) {
      const n = await api.notizLesen(notiz);
      if (!n) throw new Error(`Notiz „${notiz}“ nicht gefunden`);
      return { notiz: n.titel, ...zaehlen(n.text) };
    }
    if (text == null) throw new Error('text oder notiz angeben');
    return zaehlen(text);
  },
};
