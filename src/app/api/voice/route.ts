import { NextRequest, NextResponse } from 'next/server';
import { designByCode } from '@/lib/custom-designs';
import { pieceStory } from '@/lib/piece-story';
import { chatFailure, consumeQuota, requireVisitor } from '@/lib/chat-security';
import { houseVoices } from '@/lib/house-voices';

export const runtime = 'nodejs';
/** A piece described in the owner's own voice. Off until all three are set in Vercel:
 *    OWNER_VOICE_CONSENT=yes      he has agreed, in writing, to his voice being recreated for this
 *    OWNER_VOICE_ID               the voice made from his own recording, in the House's ElevenLabs account
 *    ELEVENLABS_API_KEY
 *  Never falls back to another voice: a stranger's voice must not be taken for his. */
const voice = () => process.env.OWNER_VOICE_CONSENT === 'yes' && process.env.OWNER_VOICE_ID && process.env.ELEVENLABS_API_KEY
  ? { id: process.env.OWNER_VOICE_ID, key: process.env.ELEVENLABS_API_KEY } : null;

/** GET ?ready=1 → which voices are on. GET ?design=R1&metal=...: the audio, for that design's own choices only, in the
 *  owner's voice, or with &voice=<n> in the n-th colleague's. The same piece in the same voice is the same recording,
 *  so a colleague's is kept by the CDN for a year: each is made once, not once per customer. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, owner = voice(), house = houseVoices();
  if (q.has('ready')) return NextResponse.json({ ready: !!owner, voices: house?.names ?? [] }, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
  const design = designByCode(q.get('design') ?? ''), n = q.has('voice') ? Number(q.get('voice')) : -1;
  const v = n >= 0 ? (house && Number.isInteger(n) && n < house.ids.length ? { id: house.ids[n], key: house.key } : null) : owner;
  if (!v || !design) return NextResponse.json({ error: 'Not available.' }, { status: 404 });
  const choice = Object.fromEntries([...q].filter(([k]) => k !== 'design' && k !== 'voice'));
  try {
    await consumeQuota(`voice:${requireVisitor(req)}`, 8);
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(v.id)}?output_format=mp3_44100_128`, {
      method: 'POST', signal: AbortSignal.timeout(25_000), headers: { 'xi-api-key': v.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: pieceStory(design, choice), model_id: 'eleven_multilingual_v2', voice_settings: { stability: .55, similarity_boost: .85 } }),
    });
    if (!res.ok || !res.body) return NextResponse.json({ error: 'The voice is resting. Please try again.' }, { status: 502 });
    // the same piece says the same words: kept by the visitor's browser for a week
    return new NextResponse(res.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': n >= 0 ? 'public, max-age=31536000, s-maxage=31536000, immutable' : 'private, max-age=604800' } });
  } catch (error) { return chatFailure(error); }
}
