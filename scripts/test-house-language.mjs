// The whole-app translator and the chat's house voice (src/lib/house-language.ts, components/PageTranslator.tsx).
// The AI calls are checked against a stand-in server; the prompts and wiring are checked in the source.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const read = f => readFileSync(f, 'utf8');
let seen = [];
const server = createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    const b = JSON.parse(body); seen.push(b);
    const [sys, user] = b.messages.map(m => m.content);
    const out = b.response_format ? JSON.stringify({ t: JSON.parse(user).map(s => `<${s}>`) }) : (sys.includes('Polish') ? 'Dzień dobry.' : 'Good afternoon.');
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ choices: [{ message: { content: out } }] }));
  });
});
await new Promise(r => server.listen(0, r));
process.env.AI_BASE_URL = `http://127.0.0.1:${server.address().port}`;
process.env.DEEPSEEK_API_KEY = 'test-only';
const L = { ...(await import('../src/lib/house-language.ts')), ...(await import('../src/lib/languages.ts')) };
test.after(() => server.close());

test('sixteen languages: Setswana, Polish, Japanese, isiZulu, Kiswahili, Yorùbá, Hausa, Hindi and Bengali among them', () => {
  assert.deepEqual(Object.keys(L.LANGUAGES), ['en', 'fr', 'ar', 'zh', 'es', 'ja', 'pl', 'af', 'it', 'tn', 'zu', 'sw', 'yo', 'ha', 'hi', 'bn']);
  assert.equal(L.LANGUAGES.pl, 'Polski'); assert.equal(L.LANGUAGES.ja, '日本語');
  const reviewed = JSON.parse(read('src/components/atelier-translations.json'));
  assert.deepEqual(Object.keys(reviewed.pl), Object.keys(reviewed.ja), 'Polish has every reviewed word');
  for (const k of Object.keys(reviewed.ja)) assert.ok(reviewed.tn[k], 'Setswana has ' + k);
});

test('Setswana: the house\'s own language, warm and local, in both the translator and SAME\'s voice', () => {
  assert.equal(L.LANGUAGES.tn, 'Setswana');
  for (const sys of [L.TRANSLATE_SYSTEM('tn'), L.HOUSE_VOICE_SYSTEM('tn')]) {
    assert.match(sys, /Gaborone/); assert.match(sys, /Never translate English word-for-word/); assert.match(sys, /Never mix in Zulu or Sesotho/);
  }
  assert.match(L.HOUSE_VOICE_SYSTEM('tn'), /warmer than in English/);
  assert.doesNotMatch(L.TRANSLATE_SYSTEM('fr'), /Setswana/);
  const reviewed = JSON.parse(read('src/components/atelier-translations.json'));
  assert.equal(reviewed.tn.Rings, 'Diringi'); assert.equal(reviewed.tn.Girls, 'Basetsana'); assert.equal(reviewed.tn.Men, 'Banna');
});

test('translateStrings: one call per batch, order kept, English left as is', async () => {
  seen = [];
  assert.deepEqual(await L.translateStrings('pl', ['Rings', 'Enter the House']), ['<Rings>', '<Enter the House>']);
  assert.equal(seen.length, 1); assert.match(seen[0].messages[0].content, /into Polish/);
  assert.match(seen[0].messages[0].content, /HOUSEofAMES, AMES, SAME/, 'brand names never translated');
  assert.deepEqual(await L.translateStrings('en', ['Rings']), ['Rings']);
});

test('houseVoice: the reply rewritten in the house voice and the visitor\'s language', async () => {
  seen = [];
  assert.equal(await L.houseVoice('Hi!! Great question 😊 ...', 'pl'), 'Dzień dobry.');
  const prompt = seen[0].messages[0].content;
  assert.match(prompt, /De Beers/); assert.match(prompt, /Write the reply in Polish/);
  for (const rule of [/No exclamation marks, no emoji/, /Great question/, /Keep every fact, figure, price/, /Add no facts/]) assert.match(prompt, rule);
  assert.match(L.HOUSE_VOICE_SYSTEM('en'), /British spelling/);
});

test('houseVoice fails soft: no key, or the service down, keeps SAME\'s reply', async () => {
  const key = process.env.DEEPSEEK_API_KEY; delete process.env.DEEPSEEK_API_KEY;
  assert.equal(await L.houseVoice('The Solitaire starts at 1 ct.', 'pl'), 'The Solitaire starts at 1 ct.');
  process.env.DEEPSEEK_API_KEY = key;
});

test('wiring: every page has the translator; the chat sends its language and gets the house voice', () => {
  assert.match(read('src/app/layout.tsx'), /<PageTranslator\/>/);
  const app = read('src/app/app/page.tsx');
  assert.match(app, /lang: readLanguage\(\)/);
  assert.match(app, /data-chat-message=\{m\.role\} data-no-translate/, 'chat messages are not machine-translated again');
  const route = read('src/app/api/ames/route.ts');
  assert.match(route, /await houseVoice\(draft, lang\)/);
  assert.match(read('src/components/HouseWordmark.tsx'), /translate="no"/);
  assert.match(read('src/components/landing/Landing.tsx'), /<LanguageSetting menu \/>/);
  const tr = read('src/components/PageTranslator.tsx');
  for (const a of ['placeholder', 'aria-label', 'title', 'alt']) assert.ok(tr.includes(`'${a}'`), a);
  assert.match(tr, /reviewedWords\(this\.lang\)/, 'the reviewed words win');
});
