import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOCK, current } from './jewellery-lock.mjs';

test('the approved jewellery has not changed: every model, metal, stone and light is as it was sealed', () => {
  const sealed = JSON.parse(readFileSync(LOCK, 'utf8')), now = current(), changed = [];
  for (const part of ['models', 'look', 'engine', 'made']) for (const f of new Set([...Object.keys(sealed[part]), ...Object.keys(now[part])]))
    if (sealed[part][f] !== now[part][f]) changed.push(`${f}: ${!now[part][f] ? 'gone' : !sealed[part][f] ? 'new' : 'changed'}`);
  assert.deepEqual(changed, [], 'If the owner asked for this and has seen it, run: node scripts/jewellery-lock.mjs --approve');
});
test('every build checks its stones against the seal before it can go live', () => {
  const p = JSON.parse(readFileSync('package.json', 'utf8')).scripts; assert.match(p.prebuild, /&& node scripts\/verify-look\.mjs$/);
  const steps = k => p[k].split('&&').map(x => x.trim()).filter(x => /^(node|python3) /.test(x) && !/verify-look/.test(x)); assert.deepEqual(steps('prebuild'), steps('predev'), 'the deployed engine is made by the very steps that were sealed');
});
