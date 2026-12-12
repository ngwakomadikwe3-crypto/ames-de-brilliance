// The house's inventory, counted from the app's own catalogue (Dec 2026 audit): every made-to-order design, its
// options and how many distinct pieces it can be made as; the Boutique's own pieces; the stones; the collections;
// the 3D models. Prices and stock are not in the code (staff set each configuration's price from supplier quotes,
// and stock lives in the house database), so this counts what can be made, not what it sells for.
//   node scripts/audit-inventory.mjs [--json out.json]
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), ts = require('typescript');
// the app's own modules, loaded as the app has them (relative and @/lib imports resolved from src/lib, once each)
const cache = new Map();
const local = n => { const base = n.startsWith('@/lib/') ? join('src/lib', n.slice(6)) : n.startsWith('./') ? join('src/lib', n.slice(2)) : null; if (!base) return null;
  for (const f of [base, base + '.ts', base + '.tsx']) if (existsSync(f) && statSync(f).isFile()) return f; return null; };
const load = (file, deps = {}) => { if (cache.has(file)) return cache.get(file); const exports = {}; cache.set(file, exports);
  vm.runInNewContext(ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText,
    { exports, module: { exports }, require: n => { if (n in deps) return deps[n]; const f = local(n); if (f) return f.endsWith('.json') ? JSON.parse(readFileSync(f, 'utf8')) : load(f); return require(n); }, console, URLSearchParams, URL });
  return exports; };
const stones = load('src/lib/house-stones.ts');
const designs = load('src/lib/custom-designs.ts').CUSTOM_DESIGNS;
const engraving = load('src/lib/engraving.ts');
const collections = load('src/lib/collections.ts');
const gallery = load('src/lib/gem-gallery-list.ts');
const registry = JSON.parse(readFileSync('src/lib/gemstone-registry.json', 'utf8'));
const boutique = JSON.parse(readFileSync('public/ames-engine/boutique/index.json', 'utf8')).contracts.map(p => JSON.parse(readFileSync('public/ames-engine/' + p, 'utf8')));
const display = readFileSync('src/lib/customer-jewelry-display.ts', 'utf8');
const hidden = id => (id === 'ames-watch-roll') || /dev-test-/.test(id);

const rows = designs.map(d => {
  const counts = d.options.map(o => o.choices.length);
  let configurations = counts.reduce((a, b) => a * b, 1);
  const engravable = d.engravable || engraving.ENGRAVABLE.has(d.category);
  return { code: d.code, name: d.name, category: d.category, audience: d.audience ?? '', wearer: d.wearer ?? '', options: d.options.map(o => `${o.label} (${o.choices.length})`), configurations, engravable, model: !!d.glb };
});
const byCategory = {}; for (const r of rows) { const k = r.audience ? `${r.audience}/${r.wearer}` : r.category; (byCategory[k] ??= { designs: 0, configurations: 0 }); byCategory[k].designs++; byCategory[k].configurations += r.configurations; }
const glbs = dir => { let n = 0, bytes = 0; const walk = p => { for (const f of readdirSync(p)) { const q = join(p, f), s = statSync(q); if (s.isDirectory()) walk(q); else if (f.endsWith('.glb')) { n++; bytes += s.size; } } }; if (existsSync(dir)) walk(dir); return { n, mb: +(bytes / 1e6).toFixed(1) }; };
const pages = (() => { let n = 0; const walk = p => { for (const f of readdirSync(p)) { const q = join(p, f); if (statSync(q).isDirectory()) walk(q); else if (f === 'page.tsx') n++; } }; walk('src/app'); return n; })();
const apis = (() => { let n = 0; const walk = p => { for (const f of readdirSync(p)) { const q = join(p, f); if (statSync(q).isDirectory()) walk(q); else if (f === 'route.ts' || f === 'route.tsx') n++; } }; walk('src/app/api'); return n; })();
const report = {
  designs: rows, byCategory,
  totals: { designs: rows.length, withModel: rows.filter(r => r.model).length, configurations: rows.reduce((a, r) => a + r.configurations, 0), engravable: rows.filter(r => r.engravable).length },
  fees: { engraving: engraving.ENGRAVING_FEE, initials: engraving.LEATHER_INITIALS_FEE },
  boutique: boutique.map(p => ({ id: p.assetId, name: p.name, category: p.category, shownToCustomers: !hidden(p.assetId) })),
  stones: { houseStones: stones.HOUSE_STONES.length, gallery: (gallery.GALLERY_STONE_NAMES ?? []).length, sameRegistry: registry.length },
  collections: collections.COLLECTIONS.map(c => ({ id: c.id, name: c.name, pieces: c.pieces })),
  models: { madeToOrder: glbs('public/atelier/designs'), engine: glbs('public/ames-engine') },
  app: { pages, apiRoutes: apis, testSuites: readdirSync('scripts').filter(f => /^test-.*\.mjs$/.test(f)).length },
};
const out = process.argv.indexOf('--json'); if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify(report, null, 1));
console.log(JSON.stringify({ totals: report.totals, byCategory, stones: report.stones, collections: report.collections.length, boutique: report.boutique, models: report.models, app: report.app, fees: report.fees }, null, 1));
