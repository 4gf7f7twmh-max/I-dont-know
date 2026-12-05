// Füllwortlisten und seltene gemeinsame Begriffe.

export const FUELLWOERTER = new Set(`
der die das den dem des ein eine einer einen einem eines und oder aber doch denn sondern wenn dann als wie
ist sind war waren bin bist sein seid wird werden wurde wurden worden hat haben hatte hatten habe hast
ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn ihnen mein meine dein deine sein seine unser
nicht kein keine keinen keiner auch noch schon nur sehr mehr viel viele wieder immer bitte mal etwa
zu zum zur im in an am auf aus bei mit nach von vom vor für fuer über ueber unter um durch gegen ohne bis
was wer wo wann warum wieso weshalb welche welcher welches wieviel kann könnte koennte kannst können koennen
soll sollte muss müssen muessen darf dürfen will wollen möchte moechte gibt geben gib es man hier da dort so
dass daß ob also eigentlich ja nein okay ok gerne genau einfach eben halt dies diese dieser dieses jetzt
the a an and or but if then of to in on at for with by from is are was were be been being have has had do does
did what which who whom whose when where why how this that these those it its i you he she we they me my your our
can could should would will shall may might must not no yes please about into than too very just also
`.split(/\s+/).filter(Boolean));

export function woerter(text) {
  return String(text || '').toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);
}

export function inhaltsWoerter(text) {
  const alle = woerter(text);
  const ohne = alle.filter((w) => !FUELLWOERTER.has(w));
  return ohne.length ? ohne : alle;
}

/** Seltene gemeinsame Begriffe zweier Texte, gewichtet nach Dokumenthäufigkeit. */
export function selteneGemeinsameBegriffe(a, b, haeufigkeit = new Map(), gesamt = 1, max = 5) {
  const wa = new Set(inhaltsWoerter(a).filter((w) => !FUELLWOERTER.has(w)));
  const wb = new Set(inhaltsWoerter(b).filter((w) => !FUELLWOERTER.has(w)));
  const gemeinsam = [...wa].filter((w) => wb.has(w));
  return gemeinsam
    .map((w) => ({ wort: w, idf: Math.log((gesamt + 1) / ((haeufigkeit.get(w) || 0) + 1)) + 1 }))
    .sort((x, y) => y.idf - x.idf)
    .slice(0, max);
}
