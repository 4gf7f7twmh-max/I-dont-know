// Hilfen für Tests: eigenes MYZEL_HOME im Temp-Ordner, nie der echte Datenordner.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function tempHome(praefix = 'myzel-test-') {
  const home = mkdtempSync(join(tmpdir(), praefix));
  return { home, env: { ...process.env, MYZEL_HOME: home, MYZEL_DB: join(home, 'myzel.db'), MYZEL_VAULT: join(home, 'vault') }, aufraeumen: () => rmSync(home, { recursive: true, force: true }) };
}
