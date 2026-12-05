// Routen für Tagesnotizen, Vorlagen, Favoriten, Verlauf und Organisationseinstellungen.
import { muss } from './router.js';

export function routenOrganisation(r) {
  r.get('/api/organisation', ({ myzel: m }) => m.organisation.einstellungen());
  r.put('/api/organisation', ({ myzel: m, body: b }) => m.organisation.einstellungenSetzen(b || {}));
  r.post('/api/organisation/obsidian', ({ myzel: m }) => m.organisation.obsidianUebernehmen());
  r.post('/api/tagesnotiz', ({ myzel: m, body: b }) => m.organisation.tagesnotiz(b.datum || new Date()));
  r.get('/api/vorlagen', ({ myzel: m }) => m.organisation.vorlagen());
  r.post('/api/vorlage', ({ myzel: m, body: b }) => m.organisation.ausVorlage(muss(b.vorlage, 'vorlage'), { titel: muss(b.titel, 'titel'), ordner: b.ordner || '' }));
  r.get('/api/favoriten', ({ myzel: m }) => m.organisation.favoriten());
  r.post('/api/favoriten', ({ myzel: m, body: b }) => m.organisation.favoritSetzen(muss(b.id, 'id'), b.an !== false));
  r.get('/api/verlauf', ({ myzel: m }) => m.organisation.verlauf());
}
