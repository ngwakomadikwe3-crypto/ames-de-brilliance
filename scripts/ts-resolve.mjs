// The app's modules import each other without extensions (Next resolves them); this lets the plain node test runner
// do the same. Import it first in a test that loads app modules from src/: import './ts-resolve.mjs';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s, c, next) { try { return await next(s, c); } catch (e) { if (s.startsWith('.') && !/\\.[a-z]+$/.test(s)) return next(s + '.ts', c); throw e; } }"));
