import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });
const out = join(dist, 'zotero-dsh-chat-' + manifest.version + '.xpi');
rmSync(out, { force: true });
const entries = ['manifest.json', 'bootstrap.js', 'prefs.js', 'content'];
for (const entry of entries) {
  if (!existsSync(join(root, entry))) throw new Error('Missing build input: ' + entry);
}
execFileSync('zip', ['-rq', out, ...entries], { cwd: root, stdio: 'inherit' });
console.log(out);
