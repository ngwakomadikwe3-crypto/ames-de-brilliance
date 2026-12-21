// The House's languages, and the two language jobs done on the server with the house AI (DeepSeek, as in ai.ts):
//  - translateStrings: interface text for the whole-app translator (/api/translate, components/PageTranslator)
//  - houseVoice: SAME's chat reply rewritten in the house voice, in the visitor's language
// Both fail soft: without DEEPSEEK_API_KEY, or on any error, the app keeps the English text / the original reply.

import type { LanguageCode } from './languages';

/** The language named in English, for prompts. */
const ENGLISH_NAME: Record<LanguageCode, string> = {
  en: 'British English', fr: 'French', ar: 'Modern Standard Arabic', zh: 'Simplified Chinese', es: 'Spanish', ja: 'Japanese', pl: 'Polish', af: 'Afrikaans', it: 'Italian',
  tn: 'Setswana, as spoken in Gaborone, Botswana', zu: 'isiZulu (Zulu)', sw: 'Kiswahili (Swahili)', yo: 'Yorùbá, with its tone marks', ha: 'Hausa (Latin script)', hi: 'Hindi (Devanagari script)', bn: 'Bengali (Bengali script)',
};

const AI_BASE_URL = process.env.AI_BASE_URL || 'https://api.deepseek.com';
const AI_MODEL = process.env.AI_MODEL || 'deepseek-chat';

async function complete(system: string, user: string, json: boolean, timeoutMs: number): Promise<string> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) throw new Error('DEEPSEEK_API_KEY is not set');
  const res = await fetch(AI_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST', signal: AbortSignal.timeout(timeoutMs),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
    body: JSON.stringify({
      model: AI_MODEL, temperature: 0.2,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) throw new Error('translation service ' + res.status);
  const data = await res.json();
  return String(data.choices?.[0]?.message?.content ?? '');
}

/** How the house writes Setswana (the owner's brief, Dec 2026): warm and local, never word-for-word. */
export const SETSWANA_STYLE = `Setswana, the house's own language (Gaborone tone):
- Never translate English word-for-word or copy stiff English sentence structure.
- Sound warm, helpful and natural, like a friendly local jewellery specialist, not a stiff literal translator.
- Keep interface labels short and clear; keep chat replies conversational, polite and easy to follow.
- For pieces, metals, stones and sizing use the clear terms a local buyer understands (for example ringi/diringi,
  taemane/ditaemane, gauta, selefera, leje/majwe), not awkward forced coinages.
- Use the same Setswana wording every time for order updates, options and next steps. Never mix in Zulu or Sesotho words.
Examples of the tone:
- "Dumela! O batla eng gompieno, kgotsa o batla go bona tse di leng teng?"
- "A o ithekela kgotsa o batlela mongwe mpho?"
- "Re tla go bolelela kgato ka kgato fa odara ya gago e ntse e tsweletse."`;

export const TRANSLATE_SYSTEM = (lang: LanguageCode) => `You translate the interface of HOUSEofAMES, the Gaborone, Botswana store that sells AMES fine jewellery, into ${ENGLISH_NAME[lang]}.
Write as a luxury maison would: refined, natural, concise, never literal word-for-word. Keep each string about as short as the English, because it sits on buttons, labels and menus.
Rules:
- Never translate brand and product names: HOUSEofAMES, AMES, SAME, house design codes such as W1 or R3, and named pieces such as "The Solitaire" stay exactly as written.
- Keep numbers, prices, currencies, units (ct, mm, g), emails, links and anything inside {braces} unchanged.
- Gem, cut and metal names use the terms jewellers use in that language.
- Keep the English capitalisation style only where the language uses it.
Return JSON: {"t": [ ...translations in the same order... ]} with exactly as many items as given.${lang === 'tn' ? '\n\n' + SETSWANA_STYLE : ''}`;

/** Interface strings into one language, in order. Throws when the service is unavailable. */
export async function translateStrings(lang: LanguageCode, strings: string[]): Promise<string[]> {
  if (lang === 'en' || !strings.length) return strings;
  const out = await complete(TRANSLATE_SYSTEM(lang), JSON.stringify(strings), true, 25000);
  const list = JSON.parse(out)?.t;
  if (!Array.isArray(list) || list.length !== strings.length) throw new Error('translation came back incomplete');
  return list.map((v, i) => (typeof v === 'string' && v.trim() ? v : strings[i]));
}

export const HOUSE_VOICE_SYSTEM = (lang: LanguageCode) => `You are the house editor for HOUSEofAMES, the Botswana store that sells AMES fine jewellery (the jewellery is AMES; HOUSEofAMES is the store). SAME, the house concierge, has drafted a reply to a client. Rewrite it so it reads as if written by a senior client adviser at a great diamond house such as De Beers: calm, assured, warm without gushing, precise and discreet.
Write the reply in ${ENGLISH_NAME[lang]}${lang === 'en' ? ' (British spelling)' : ''}.
The voice:
- Short, complete sentences in plain prose. One to three short paragraphs; usually under 90 words.
- No exclamation marks, no emoji, no headings, no bold, no bullet points unless the client asked for steps or a list.
- Never open with filler such as "Great question", "Certainly!", "Absolutely", "I'd be happy to help" or "As an AI". Never close with "Let me know if you have any other questions" or similar. Answer first.
- Speak of the house as "we". Address the client courteously, without flattery.
- Understate. Prefer one exact detail to three adjectives. Avoid words such as stunning, exquisite, breathtaking, elevate, journey, delve, unlock, seamless.
Faithfulness:
- Keep every fact, figure, price, measurement, piece name, code and link from the draft exactly. Add no facts, promises, prices or availability that are not in the draft.
- If the draft asks the client a question or offers a next step, keep it, phrased simply.
Return only the rewritten reply.${lang === 'tn' ? `\n\nIn Setswana the house sounds warmer than in English: a friendly local jewellery specialist, polite and easy to follow (a greeting such as "Dumela" is welcome). This overrides the coolness above; the faithfulness rules still hold.\n${SETSWANA_STYLE}` : ''}`;

/** SAME's reply in the house voice and the client's language; the original reply when the editor is unavailable. */
export async function houseVoice(answer: string, lang: LanguageCode): Promise<string> {
  if (!answer.trim()) return answer;
  try {
    const out = (await complete(HOUSE_VOICE_SYSTEM(lang), answer, false, 15000)).trim();
    // a broken rewrite (empty, or far longer than the draft) is worse than the draft
    return out && out.length <= Math.max(600, answer.length * 2.5) ? out : answer;
  } catch {
    return answer;
  }
}
