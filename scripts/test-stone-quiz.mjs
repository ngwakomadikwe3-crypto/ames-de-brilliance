// node --experimental-strip-types --import ./scripts/ts-resolve.mjs --test scripts/test-stone-quiz.mjs
// Know your stones: over a thousand questions, five a day (owner, 21 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { QUIZ_BANK, questionsForDay, quizDay, PER_DAY } from '../src/lib/stone-quiz.ts';
import { GEMSTONE_FACTS } from '../src/lib/gemstone-facts.ts';

test('at least a thousand questions, each sound and explained', () => {
  assert.ok(QUIZ_BANK.length >= 1000, `${QUIZ_BANK.length} questions`);
  const seen = new Set();
  for (const q of QUIZ_BANK) {
    assert.ok(q.answer >= 0 && q.answer < q.choices.length, q.question);
    assert.equal(new Set(q.choices).size, q.choices.length, `choices repeat: ${q.question}`);
    assert.ok(q.why.length > 20, q.question);
    const k = q.question + '|' + [...q.choices].sort().join('|'); assert.ok(!seen.has(k), `twice: ${q.question}`); seen.add(k);
  }
});

test('five a day, the same for everyone, none again until all are asked, kinds mixed', () => {
  assert.equal(PER_DAY, 5);
  assert.deepEqual(questionsForDay(3), questionsForDay(3));
  const days = Math.floor(QUIZ_BANK.length / PER_DAY), asked = new Set();
  for (let d = 0; d < days; d++) {
    const five = questionsForDay(d); assert.equal(five.length, 5);
    for (const q of five) { assert.ok(!asked.has(q), `day ${d} repeats`); asked.add(q); }
    const kinds = five.map(q => q.kind); assert.ok(Math.max(...kinds.map(k => kinds.filter(x => x === k).length)) <= 3, `day ${d}: ${kinds}`);
  }
  assert.equal(quizDay(new Date(2026, 11, 21, 0, 5)), 0); assert.equal(quizDay(new Date(2026, 11, 21, 23, 55)), 0); assert.equal(quizDay(new Date(2026, 11, 22, 0, 1)), 1);
});

test('facts hold: harder, scratch, birthstones, sources', () => {
  const mohs = { Diamond: [10, 10], Moissanite: [9.25, 9.25] };
  for (const [id, f] of Object.entries(GEMSTONE_FACTS)) { const w = id.replace('stone-', '').split('-'); mohs[[w[0][0].toUpperCase() + w[0].slice(1), ...w.slice(1)].join(' ')] = f.mohs; }
  const named = s => Object.keys(mohs).find(n => n.toLowerCase() === s);
  for (const q of QUIZ_BANK.filter(q => q.kind === 'harder')) {
    const [a, b] = q.question.match(/harder: (.+) or (.+)\?/).slice(1).map(named), right = q.choices[q.answer], other = right === a ? b : a;
    assert.ok(mohs[right][0] > mohs[other][1], q.question);
  }
  const scratch = QUIZ_BANK.filter(q => q.kind === 'scratch');
  assert.deepEqual([...new Set(scratch.map(q => q.choices.join('/')))], ['Yes/No']);
  assert.ok(scratch.some(q => q.answer === 0) && scratch.some(q => q.answer === 1), 'both yes and no');
  for (const q of scratch) { const [a, b] = q.question.match(/Can (.+) scratch (.+)\?/).slice(1).map(named); assert.equal(q.answer === 0, mohs[a][0] > mohs[b][1], q.question); }
  const june = QUIZ_BANK.find(q => q.question.includes("which stone is June's"));
  assert.equal(june.choices[june.answer], 'Alexandrite'); assert.ok(!june.choices.some(c => ['Pearl', 'Moonstone'].includes(c)), 'June alternates never wrong');
  const big = ['Brazil', 'Madagascar', 'Sri Lanka', 'Tanzania', 'Australia', 'USA', 'Russia', 'China', 'Myanmar'];
  for (const q of QUIZ_BANK.filter(q => q.kind === 'source' && q.question.startsWith('Which of these is'))) for (const [i, c] of q.choices.entries()) if (i !== q.answer) assert.ok(!big.includes(c) && !/,| and /.test(c), `${q.question}: ${c}`);
});
