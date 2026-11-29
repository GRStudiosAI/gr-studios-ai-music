import fs from 'node:fs';
import path from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
const root = 'D:/Projects/Websites/music/website';
for (const name of ['catalogUtils', 'slugUtils', 'mediaUtils', 'listeningSync']) {
  let source = fs.readFileSync(path.join(root, 'src/lib', name + '.ts'), 'utf8');
  source = source.replace(/^import[^\n]*\n/gm, '');
  source = source.replace(/^\s*console\.log\([^\n]*\);\r?\n/gm, '');
  if (name === 'listeningSync') source = "import { apiFetch } from '../services/api.js';\n" + source;
  const dest = path.join(root, name === 'listeningSync' ? 'js/services' : 'js/utilities');
  fs.mkdirSync(dest, { recursive: true });
  fs.writeFileSync(path.join(dest, name + '.js'), stripTypeScriptTypes(source, { mode: 'transform' }));
}
