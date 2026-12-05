// Electron-Hauptprozess: eine Instanz, starteMyzel() → starteWeb() auf 4747 (läuft dort schon Myzel,
// wird es mitbenutzt, sonst weicht die App aus), Fenster lädt die Oberfläche vom lokalen Dienst.
import { app, BrowserWindow, Menu, dialog, shell, session, nativeTheme, clipboard } from 'electron';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import {
  loginPfad, portWaehlen, erstelleProtokoll, fensterZustandLesen, fensterZustandSchreiben,
  istEigeneAdresse, darfExternGeoeffnetWerden, findeProgramme, STANDARD_PORT, erweiterungKopieren,
} from '../src/desktop.js';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HOME = process.env.MYZEL_HOME || join(homedir(), '.myzel');
const log = erstelleProtokoll(join(HOME, 'app.log'));
const zustand = { myzel: null, web: null, fenster: null, url: null, port: null, beenden: false };

// Eigener Profilordner für Tests (die Einzelinstanz-Sperre hängt am userData-Ordner).
if (process.env.MYZEL_APP_DATEN) app.setPath('userData', process.env.MYZEL_APP_DATEN);

if (!app.requestSingleInstanceLock()) {
  // Zweite Instanz: die erste bekommt „second-instance“ und holt ihr Fenster nach vorn.
  app.quit();
} else {
  app.on('second-instance', () => {
    log.info('zweite Instanz: vorhandenes Fenster nach vorn');
    if (zustand.fenster) { if (zustand.fenster.isMinimized()) zustand.fenster.restore(); zustand.fenster.show(); zustand.fenster.focus(); }
    else if (zustand.url) fensterOeffnen();
  });
  app.whenReady().then(starten).catch((e) => { log.fehler('Start fehlgeschlagen', e); dialog.showErrorBox('Myzel konnte nicht starten', String(e?.message || e)); app.exit(1); });
}

async function starten() {
  log.info(`Start ${app.getVersion()} (Electron ${process.versions.electron}, Node ${process.versions.node})`);
  process.env.PATH = await loginPfad();
  const gefunden = findeProgramme(['claude', 'codex', 'agy', 'ollama'], process.env.PATH);
  log.info(`Agenten im PATH: ${Object.entries(gefunden).map(([n, p]) => `${n}=${p || '-'}`).join(' ')}`);

  session.defaultSession.setPermissionRequestHandler((_wc, _recht, antwort) => antwort(false));
  session.defaultSession.setPermissionCheckHandler(() => false);

  const { starteMyzel } = await import('../src/app.js');
  const { starteWeb } = await import('../src/web/server.js');
  const wunsch = Number(process.env.MYZEL_APP_PORT) || STANDARD_PORT;
  const wahl = await portWaehlen(wunsch);
  if (wahl.vorhanden) {
    log.info(`Port ${wahl.port}: Myzel läuft schon, die App nutzt diesen Dienst`);
    zustand.port = wahl.port;
  } else {
    zustand.myzel = await starteMyzel({ env: process.env });
    zustand.myzel.hintergrundStarten();
    zustand.web = await starteWeb(zustand.myzel, { port: wahl.port });
    zustand.port = zustand.web.port;
    for (const m of zustand.myzel.meldungen || []) log.warn(m);
    log.info(`Web-Dienst auf ${zustand.web.url}${wahl.port !== wunsch ? ` (ausgewichen von ${wunsch})` : ''}`);
    autoImportPlanen();
  }
  zustand.url = `http://127.0.0.1:${zustand.port}/`;
  menueBauen();
  fensterOeffnen();
}

// Automatischer Import: kurz nach dem Start, danach alle intervallMinuten (Standard 60).
function autoImportPlanen() {
  const a = zustand.myzel?.konfig.autoimport || {};
  if (a.aktiv === false) { log.info('Automatischer Import ist ausgeschaltet'); return; }
  const lauf = async () => {
    if (!zustand.myzel) return;
    try {
      const r = await zustand.myzel.autoImportieren();
      log.info(`Automatischer Import: ${r.neu} neu, ${r.aktualisiert} aktualisiert${r.dateien.length ? ` aus ${r.dateien.map((d) => d.datei).join(', ')}` : ''}`);
      for (const f of r.fehler) log.warn(`Automatischer Import: ${f}`);
    } catch (e) { log.fehler('Automatischer Import fehlgeschlagen', e); }
  };
  setTimeout(lauf, 3000).unref?.();
  setInterval(lauf, Math.max(5, Number(a.intervallMinuten) || 60) * 60_000).unref?.();
}

function fensterOeffnen() {
  const z = fensterZustandLesen(HOME);
  const f = new BrowserWindow({
    ...z, minWidth: 720, minHeight: 480, show: false, title: 'Myzel',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f1117' : '#f6f6f9',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    ...(process.platform === 'linux' ? { icon: new URL('./icon.png', import.meta.url).pathname } : {}),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: true },
  });
  zustand.fenster = f;
  if (z.maximiert) f.maximize();
  f.once('ready-to-show', () => f.show());
  f.webContents.setWindowOpenHandler(({ url }) => {
    if (!istEigeneAdresse(url, zustand.port) && darfExternGeoeffnetWerden(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  f.webContents.on('will-navigate', (ev, url) => {
    if (istEigeneAdresse(url, zustand.port)) return;
    ev.preventDefault();
    if (darfExternGeoeffnetWerden(url)) shell.openExternal(url);
  });
  const merken = () => { if (!f.isDestroyed()) fensterZustandSchreiben(HOME, { ...f.getNormalBounds(), maximiert: f.isMaximized() }); };
  f.on('resized', merken); f.on('moved', merken);
  // Fenster zu heißt nicht beendet: auf dem Mac bleibt die App im Dock, ⌘Q beendet.
  f.on('close', (ev) => {
    merken();
    if (process.platform === 'darwin' && !zustand.beenden) { ev.preventDefault(); f.hide(); }
  });
  f.webContents.on('render-process-gone', (_e, d) => log.fehler(`Oberfläche beendet: ${d.reason} (${d.exitCode})`));
  f.webContents.on('did-fail-load', (_e, code, text) => log.fehler(`Laden fehlgeschlagen: ${code} ${text}`));
  f.on('closed', () => { if (zustand.fenster === f) zustand.fenster = null; });
  f.loadURL(zustand.url);
}

function menueBauen() {
  const mac = process.platform === 'darwin';
  const anmelden = () => app.getLoginItemSettings().openAtLogin;
  const vorlage = [
    ...(mac ? [{ role: 'appMenu', submenu: [
      { role: 'about' }, { type: 'separator' },
      { label: 'Beim Anmelden öffnen', type: 'checkbox', checked: anmelden(), click: (m) => app.setLoginItemSettings({ openAtLogin: m.checked }) },
      { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { type: 'separator' }, { role: 'quit' }] }] : []),
    { label: 'Ablage', submenu: [
      { label: 'Datenordner öffnen', click: () => shell.openPath(HOME) },
      { label: 'Protokoll öffnen', click: () => shell.openPath(log.datei) },
      { label: 'Bildschirmfoto speichern', accelerator: 'CmdOrCtrl+Shift+S', click: bildschirmfoto },
      { label: 'Browser-Erweiterung einrichten …', click: () => erweiterungEinrichten().catch((e) => { log.fehler('Erweiterung', e); dialog.showErrorBox('Browser-Erweiterung', String(e?.message || e)); }) },
      ...(!mac ? [{ label: 'Beim Anmelden öffnen', type: 'checkbox', checked: anmelden(), click: (m) => app.setLoginItemSettings({ openAtLogin: m.checked }) }, { type: 'separator' }, { role: 'quit', label: 'Beenden' }] : [{ type: 'separator' }, { role: 'close' }]),
    ] },
    { role: 'editMenu' },
    { label: 'Darstellung', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(vorlage));
}

// Kopiert die Erweiterung nach ~/.myzel/erweiterung, legt den Schlüssel in die Zwischenablage und erklärt die Schritte in Chrome.
async function erweiterungEinrichten() {
  const quelle = fileURLToPath(new URL('../erweiterung', import.meta.url));
  const ziel = erweiterungKopieren(quelle, HOME);
  const { ladeWebSchluessel } = await import('../src/web/server.js');
  clipboard.writeText(zustand.web?.schluessel || ladeWebSchluessel(HOME).schluessel);
  log.info(`Erweiterung nach ${ziel} kopiert`);
  const { response } = await dialog.showMessageBox({
    type: 'info', buttons: ['Chrome und Ordner öffnen', 'Schließen'], defaultId: 0,
    message: 'Browser-Erweiterung einrichten',
    detail: `Der Schlüssel liegt jetzt in der Zwischenablage.\n\n1. In Chrome chrome://extensions öffnen und oben rechts den Entwicklermodus einschalten.\n2. „Entpackte Erweiterung laden“ und den Ordner ${ziel} wählen.\n3. Die Optionen öffnen sich: Schlüssel mit ⌘V einfügen, „Verbindung prüfen“.\n\nDanach landen Gespräche aus ChatGPT, Gemini und Claude von selbst in Myzel, sobald eine Antwort fertig ist. Markierten Text speicherst du über das Kontextmenü.`,
  });
  if (response !== 0) return;
  shell.openPath(ziel);
  if (process.platform === 'darwin') execFile('open', ['-a', 'Google Chrome', 'chrome://extensions'], () => {});
}

async function bildschirmfoto() {
  if (!zustand.fenster) return;
  const bild = await zustand.fenster.webContents.capturePage();
  const ziel = join(app.getPath('desktop'), `Myzel ${new Date().toISOString().replace(/[:.]/g, '-')}.png`);
  writeFileSync(ziel, bild.toPNG());
  log.info(`Bildschirmfoto: ${ziel}`);
}

app.on('activate', () => { if (zustand.fenster) zustand.fenster.show(); else if (zustand.url) fensterOeffnen(); });
app.on('window-all-closed', () => { log.info('alle Fenster zu'); if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { log.info('before-quit'); zustand.beenden = true; });
let aufgeraeumt = false;
app.on('will-quit', (ev) => {
  if (aufgeraeumt || (!zustand.web && !zustand.myzel)) return;
  ev.preventDefault();
  aufgeraeumt = true;
  Promise.resolve()
    .then(() => zustand.web?.schliessen())
    .then(() => zustand.myzel?.schliessen())
    .catch((e) => log.fehler('Beenden', e))
    .finally(() => { log.info('beendet'); app.exit(0); });
});
