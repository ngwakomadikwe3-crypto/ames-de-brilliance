// Whole-app translation: the visitor's browser sends interface text it has no translation for yet (components/
// PageTranslator), and gets it back in the chosen language. Same-origin only, small batches, a per-address limit,
// and a cache on this server instance; the browser keeps its own copy, so each string is asked for once per visitor.
import { NextRequest, NextResponse } from 'next/server';
import { checkChatOrigin, readChatJson, chatFailure, ChatError } from '@/lib/chat-security';
import { translateStrings } from '@/lib/house-language';
import { isLanguage } from '@/lib/languages';

const MAX_STRINGS = 60, MAX_LENGTH = 400, PER_MINUTE = 40;
const cache = new Map<string, string>();               // `${lang}\u0000${english}` → translation
const recent = new Map<string, { minute: number; count: number }>();

function limit(req: NextRequest) {
  const who = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const minute = Math.floor(Date.now() / 60000), seen = recent.get(who);
  if (!seen || seen.minute !== minute) { recent.set(who, { minute, count: 1 }); if (recent.size > 5000) recent.clear(); return; }
  if (++seen.count > PER_MINUTE) throw new ChatError(429, 'Please wait a minute before trying again');
}

export async function POST(req: NextRequest) {
  try {
    checkChatOrigin(req);
    const { lang, strings } = await readChatJson(req) as { lang?: unknown; strings?: unknown };
    if (!isLanguage(lang) || lang === 'en') throw new ChatError(400, 'Choose a language');
    if (!Array.isArray(strings) || !strings.length || strings.length > MAX_STRINGS
      || strings.some(s => typeof s !== 'string' || !s.trim() || s.length > MAX_LENGTH)) throw new ChatError(400, 'Nothing to translate');
    const asked = [...new Set(strings as string[])];
    const missing = asked.filter(s => !cache.has(`${lang}\u0000${s}`));
    if (missing.length) {
      limit(req);
      const done = await translateStrings(lang, missing).catch(() => null);
      if (!done) return NextResponse.json({ translations: {} , unavailable: true }, { headers: { 'Cache-Control': 'no-store' } });
      missing.forEach((s, i) => cache.set(`${lang}\u0000${s}`, done[i]));
      if (cache.size > 50000) cache.clear();
    }
    const translations = Object.fromEntries(asked.map(s => [s, cache.get(`${lang}\u0000${s}`) ?? s]));
    return NextResponse.json({ translations }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return chatFailure(error);
  }
}
