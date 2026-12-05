const $ = (id) => document.getElementById(id);
const stand = (text, klasse) => { $('stand').textContent = text; $('stand').className = klasse || ''; };

async function laden() {
  const e = await chrome.storage.local.get(['adresse', 'schluessel', 'automatisch']);
  $('adresse').value = e.adresse || 'http://127.0.0.1:4747';
  $('schluessel').value = e.schluessel || '';
  $('automatisch').checked = e.automatisch !== false;
}

async function speichern() {
  await chrome.storage.local.set({
    adresse: $('adresse').value.trim() || 'http://127.0.0.1:4747',
    schluessel: $('schluessel').value.trim(),
    automatisch: $('automatisch').checked,
  });
  stand('Gespeichert.', 'ok');
}

async function pruefen() {
  await speichern();
  const { adresse, schluessel } = await chrome.storage.local.get(['adresse', 'schluessel']);
  try {
    const r = await fetch(`${adresse.replace(/\/$/, '')}/api/erweiterung/status`, { headers: { 'x-myzel-schluessel': schluessel } });
    const d = await r.json().catch(() => ({}));
    if (r.ok) stand(`Verbunden. Neue Gespräche landen im Projekt „${d.projekt}“.`, 'ok');
    else stand(d.fehler || `Myzel antwortet mit ${r.status}`, 'fehler');
  } catch { stand('Keine Verbindung. Läuft die Myzel-App?', 'fehler'); }
}

$('speichern').addEventListener('click', speichern);
$('pruefen').addEventListener('click', pruefen);
laden();
