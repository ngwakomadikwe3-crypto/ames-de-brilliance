import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOCK, current } from './jewellery-lock.mjs';

test('the approved jewellery has not changed: every model, metal, stone and light is as it was sealed', () => {
  const sealed = JSON.parse(readFileSync(LOCK, 'utf8')), now = current(), changed = [];
  for (const part of ['models', 'look']) for (const f of new Set([...Object.keys(sealed[part]), ...Object.keys(now[part])]))
    if (sealed[part][f] !== now[part][f]) changed.push(`${f}: ${!now[part][f] ? 'gone' : !sealed[part][f] ? 'new' : 'changed'}`);
  assert.deepEqual(changed, [], 'If the owner asked for this and has seen it, run: node scripts/jewellery-lock.mjs --approve');
});
