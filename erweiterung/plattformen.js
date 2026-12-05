// Liest ein Gespräch aus der Seite einer Chat-Plattform. Reine Funktionen über document und location,
// damit sie sich ohne Browser-Erweiterung testen lassen. Die Selektoren hängen am Aufbau der fremden Seiten
// und können sich jederzeit ändern (Briefing: ChatGPT etwa 75 %, Claude/Gemini etwa 50 % verlässlich).
(function (g) {
  const text = (el) => (el ? (el.innerText || el.textContent || '') : '').replace(/ /g, ' ').trim();
  const ohneVerschachtelte = (liste) => liste.filter((el) => !liste.some((o) => o !== el && o.contains(el)));

  const PLATTFORMEN = {
    chatgpt: {
      hosts: ['chatgpt.com', 'chat.openai.com'],
      id: (loc) => (loc.pathname.match(/\/c\/([\w-]+)/) || [])[1],
      nachrichten: (doc) => ohneVerschachtelte([...doc.querySelectorAll('[data-message-author-role]')])
        .filter((el) => ['user', 'assistant'].includes(el.getAttribute('data-message-author-role')))
        .map((el) => ({ rolle: el.getAttribute('data-message-author-role') === 'user' ? 'mensch' : 'ki', text: text(el) })),
    },
    gemini: {
      hosts: ['gemini.google.com'],
      id: (loc) => (loc.pathname.match(/\/app\/([\w-]+)/) || [])[1],
      nachrichten: (doc) => [...doc.querySelectorAll('user-query, model-response')].map((el) => {
        const frage = el.tagName.toLowerCase() === 'user-query';
        return { rolle: frage ? 'mensch' : 'ki', text: text(el.querySelector(frage ? '.query-text' : 'message-content') || el) };
      }),
    },
    claude: {
      hosts: ['claude.ai'],
      id: (loc) => (loc.pathname.match(/\/chat\/([\w-]+)/) || [])[1],
      nachrichten: (doc) => ohneVerschachtelte([...doc.querySelectorAll('[data-testid="user-message"], .font-claude-response, .font-claude-message')])
        .map((el) => ({ rolle: el.matches('[data-testid="user-message"]') ? 'mensch' : 'ki', text: text(el) })),
    },
  };

  function erkenne(loc) {
    const host = String(loc.hostname || '').toLowerCase();
    return Object.keys(PLATTFORMEN).find((n) => PLATTFORMEN[n].hosts.includes(host)) || null;
  }

  /** Gibt { plattform, id, titel, url, nachrichten } zurück oder null, wenn die Seite kein Gespräch zeigt. */
  function lese(doc, loc) {
    const plattform = erkenne(loc);
    if (!plattform) return null;
    const p = PLATTFORMEN[plattform];
    const id = p.id(loc);
    if (!id) return null;
    const nachrichten = p.nachrichten(doc).filter((n) => n.text);
    const titel = String(doc.title || '').replace(/\s*[|·-]\s*(ChatGPT|Gemini|Claude)\s*$/i, '').trim();
    return { plattform, id, titel: titel && !/^(ChatGPT|Gemini|Claude)$/i.test(titel) ? titel : '', url: `${loc.origin}${loc.pathname}`, nachrichten };
  }

  g.MyzelPlattformen = { PLATTFORMEN, erkenne, lese };
})(globalThis);
