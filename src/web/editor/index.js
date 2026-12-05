// Notiz-Editor: CodeMirror 6 mit Markdown, Live-Vorschau-Hervorhebung (Überschriften, Links, Tags),
// Vervollständigung für [[Links]] und #tags. Gebündelt nach src/web/editor-bundle.js (npm run editor:bauen).
import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection, placeholder, Decoration, ViewPlugin, MatchDecorator } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxHighlighting, HighlightStyle, indentOnInput, bracketMatching } from '@codemirror/language';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { tags as t } from '@lezer/highlight';

const stil = HighlightStyle.define([
  { tag: t.heading1, fontSize: '1.5em', fontWeight: '700' },
  { tag: t.heading2, fontSize: '1.3em', fontWeight: '700' },
  { tag: t.heading3, fontSize: '1.15em', fontWeight: '650' },
  { tag: [t.heading4, t.heading5, t.heading6], fontWeight: '650' },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.link, color: 'var(--akzent)' },
  { tag: t.url, color: 'var(--leise)' },
  { tag: t.monospace, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', background: 'var(--flaeche2)' },
  { tag: t.quote, color: 'var(--leise)', fontStyle: 'italic' },
  { tag: [t.processingInstruction, t.meta], color: 'var(--leise)' },
]);

const wikiDeko = new MatchDecorator({ regexp: /!?\[\[[^\]\n]+\]\]/g, decoration: () => Decoration.mark({ class: 'cm-wikilink' }) });
const tagDeko = new MatchDecorator({ regexp: /(?<=^|\s)#[\p{L}\p{N}_][\p{L}\p{N}_/-]*/gu, decoration: () => Decoration.mark({ class: 'cm-tag' }) });
const plugin = (deko) => ViewPlugin.fromClass(class {
  constructor(view) { this.decorations = deko.createDeco(view); }
  update(u) { this.decorations = deko.updateDeco(u, this.decorations); }
}, { decorations: (v) => v.decorations });

function vervollstaendigung(quellen) {
  return async (ctx) => {
    const link = ctx.matchBefore(/\[\[[^\]\n]*$/);
    if (link && quellen.notizen) {
      const eingabe = link.text.slice(2);
      const liste = await quellen.notizen(eingabe);
      return { from: link.from + 2, options: liste.map((n) => ({ label: n.titel, detail: n.pfad, apply: `${n.titel}]]` })), validFor: /^[^\]\n]*$/ };
    }
    const tag = ctx.matchBefore(/(?<=^|\s)#[\p{L}\p{N}_/-]*$/u);
    if (tag && quellen.tags) {
      const liste = await quellen.tags(tag.text.slice(1));
      return { from: tag.from + 1, options: liste.map((x) => ({ label: x })) };
    }
    return null;
  };
}

/**
 * @param {HTMLElement} el
 * @param {{ text?: string, beiAenderung?: (text) => void, beiSpeichern?: () => void, quellen?: object, zeilennummern?: boolean, platzhalter?: string }} o
 */
export function erstelleEditor(el, o = {}) {
  const nummern = new Compartment();
  const view = new EditorView({
    parent: el,
    state: EditorState.create({
      doc: o.text || '',
      extensions: [
        history(), drawSelection(), highlightActiveLine(), indentOnInput(), bracketMatching(), closeBrackets(),
        nummern.of(o.zeilennummern ? lineNumbers() : []),
        markdown({ base: markdownLanguage }),
        syntaxHighlighting(stil),
        plugin(wikiDeko), plugin(tagDeko),
        autocompletion({ override: [vervollstaendigung(o.quellen || {})] }),
        placeholder(o.platzhalter || 'Schreiben …'),
        EditorView.lineWrapping,
        keymap.of([{ key: 'Mod-s', preventDefault: true, run: () => { o.beiSpeichern?.(); return true; } }, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...completionKeymap, indentWithTab]),
        EditorView.updateListener.of((u) => { if (u.docChanged) o.beiAenderung?.(u.state.doc.toString()); }),
        EditorView.theme({ '&': { height: '100%' }, '.cm-scroller': { fontFamily: 'inherit', lineHeight: '1.6' }, '.cm-content': { padding: '16px 0' }, '.cm-line': { padding: '0 18px' } }),
      ],
    }),
  });
  return {
    view,
    get text() { return view.state.doc.toString(); },
    setzeText(text) { if (text !== view.state.doc.toString()) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); },
    einfuegen(text) { const r = view.state.selection.main; view.dispatch({ changes: { from: r.from, to: r.to, insert: text }, selection: { anchor: r.from + text.length } }); view.focus(); },
    zeilennummern(an) { view.dispatch({ effects: nummern.reconfigure(an ? lineNumbers() : []) }); },
    fokus() { view.focus(); },
    zerstoeren() { view.destroy(); },
  };
}

globalThis.MyzelEditor = { erstelleEditor };
