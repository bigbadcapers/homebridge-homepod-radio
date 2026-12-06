// Copy only the Python helpers the plugin runs into dist/. Upstream's
// `cp bin/* dist` needs a POSIX shell and also ships the sample MP3s and
// shell test scripts, which the runtime never reads.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME_FILES = ['stream.py', 'warm-worker.py'];

mkdirSync(join(root, 'dist'), { recursive: true });
for (const name of RUNTIME_FILES) {
    copyFileSync(join(root, 'bin', name), join(root, 'dist', name));
}
console.log(`copied ${RUNTIME_FILES.join(', ')} to dist/`);
