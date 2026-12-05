// Extraktionsprüfung: Jeder extrahierte Eintrag muss in Frage oder Antwort verankert sein.
import { FUELLWOERTER } from '../gedaechtnis/begriffe.js';

const HOEFLICH = /^(danke|vielen dank|gern geschehen|bitte|hallo|hi|hey|tschüss|ok|okay|alles klar|super|prima|thanks|thank you|you're welcome)\b/i;
export const MIN_ANTWORT = 80;

export function lohntExtraktion(frage, antwort) {
  const a = String(antwort || '').trim();
  if (a.length < MIN_ANTWORT) return false;
  if (HOEFLICH.test(String(frage || '').trim()) && a.length < 300) return false;
  return true;
}

function woerter(t) {
  return String(t || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4 && !FUELLWOERTER.has(w));
}

/** Anteil der Inhaltswörter eines Eintrags, die in der Quelle vorkommen (Präfix 5). */
export function verankerung(eintrag, quelle) {
  const q = new Set(woerter(quelle).map((w) => w.slice(0, 5)));
  const w = woerter(`${eintrag.titel || ''} ${eintrag.inhalt || ''}`);
  if (!w.length) return 0;
  return w.filter((x) => q.has(x.slice(0, 5))).length / w.length;
}

export function istVerankert(eintrag, frage, antwort, { mindestens = 0.5 } = {}) {
  return verankerung(eintrag, `${frage}\n${antwort}`) >= mindestens;
}
