import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { PASS_COOKIE, createSiteInvite } from '@/lib/site-invite';

// The House's access code: anyone who knows one of the codes in SITE_ACCESS_CODES (comma-separated, set in Vercel)
// gets the same 90-day pass an invite link gives. Slow on purpose, so codes cannot be guessed quickly.
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({})) as { code?: unknown };
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const codes = (process.env.SITE_ACCESS_CODES ?? '').split(',').map(c => c.trim()).filter(c => c.length >= 6);
  await new Promise(r => setTimeout(r, 600));
  if (!code || !codes.some(c => same(c.toLowerCase(), code.toLowerCase()))) return NextResponse.json({ error: 'That code is not right.' }, { status: 401 });
  const token = await createSiteInvite('Access code', 90);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PASS_COOKIE, token, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 90 * 86400 });
  return res;
}
