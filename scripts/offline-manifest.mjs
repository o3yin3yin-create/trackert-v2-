// Lists every JS/CSS/font build asset so the service worker can precache lazy chunks for offline launches.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = join(process.cwd(), '.next', 'static');
const out = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|css|woff2?)$/.test(name)) out.push('/_next/static/' + relative(root, p).split(sep).join('/'));
  }
};
try { walk(root); } catch (e) { console.warn('[offline-manifest] skipped:', e.message); }
writeFileSync(join(process.cwd(), 'public', 'offline-assets.json'), JSON.stringify({ v: Date.now(), assets: out }));
console.log(`[offline-manifest] ${out.length} assets`);
