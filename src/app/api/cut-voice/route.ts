import { NextRequest, NextResponse } from 'next/server';
import { CUT_STORY, CUT_VOICES, DIAMOND_CUTS, type DiamondCut } from '@/lib/diamond-cuts';
import { chatFailure, consumeQuota, requireVisitor } from '@/lib/chat-security';
import { houseVoices } from '@/lib/house-voices';

export const runtime = 'nodejs';
/** A diamond cut described by one of four studio voices (the Chat's floating diamond). Off until both are set in Vercel:
 *    ELEVENLABS_API_KEY
 *    AMES_CUT_VOICES       four ElevenLabs voice IDs from its voice library, comma separated, in the order
 *                          Warm, Bright, Deep, Calm. Library voices only: never a voice made to sound like a real person.
 *  Each cut and voice is the same recording every time, so it is kept by the CDN for a year: ten cuts in four
 *  voices are made once (about 16,000 characters in all), not once per customer. */
const voices = () => {
  const house = houseVoices();   // the colleagues' own voices, when they are on, read the cuts too
  if (house) return house;
  const ids = (process.env.AMES_CUT_VOICES ?? '').split(',').map(s => s.trim()).filter(Boolean);
  return process.env.ELEVENLABS_API_KEY && ids.length === CUT_VOICES.length ? { ids, names: CUT_VOICES.map(v => v.label), key: process.env.ELEVENLABS_API_KEY } : null;
};

/** GET ?ready=1 → whether the studio voices are on. GET ?cut=Oval&voice=1 → the audio, in the second voice. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, v = voices();
  if (q.has('ready')) return NextResponse.json({ ready: !!v, voices: v?.names ?? [] }, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
  const cut = DIAMOND_CUTS.find(c => c === q.get('cut')) as DiamondCut | undefined, i = Number(q.get('voice'));
  if (!v || !cut || !Number.isInteger(i) || i < 0 || i >= v.ids.length) return NextResponse.json({ error: 'Not available.' }, { status: 404 });
  try {
    await consumeQuota(`cut-voice:${requireVisitor(req)}`, 20);
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(v.ids[i])}?output_format=mp3_44100_128`, {
      method: 'POST', signal: AbortSignal.timeout(25_000), headers: { 'xi-api-key': v.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: CUT_STORY[cut], model_id: 'eleven_multilingual_v2', voice_settings: { stability: .6, similarity_boost: .8 } }),
    });
    if (!res.ok || !res.body) return NextResponse.json({ error: 'The voice is resting. Please try again.' }, { status: 502 });
    return new NextResponse(res.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable' } });
  } catch (error) { return chatFailure(error); }
}
