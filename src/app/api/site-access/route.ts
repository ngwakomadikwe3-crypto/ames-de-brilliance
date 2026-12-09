import { NextRequest, NextResponse } from 'next/server';
import { scryptSync, timingSafeEqual } from 'node:crypto';
import { PASS_COOKIE, createSiteInvite } from '@/lib/site-invite';

// The House's access code: anyone who knows one of the codes in SITE_ACCESS_CODES (comma-separated, set in Vercel)
// gets the same 90-day pass an invite link gives. Slow on purpose, so codes cannot be guessed quickly.
// The owner's code, kept only as a slow salted hash (scrypt), never as the code itself; used when SITE_ACCESS_CODES is
// not set in Vercel. To change it, set SITE_ACCESS_CODES there (that list then takes over) or replace this hash.
const OWNER_CODE_HASH = 'fc78a2f16fc4565b52c611958dfbe8d7:312661c85b32ac5cf7b0bc19addd221b66862aef47fb8d529619aac0d9b09c6c';
function ownerCode(code: string): boolean {
  const [salt, hash] = OWNER_CODE_HASH.split(':');
  const given = scryptSync(code, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(given, Buffer.from(hash, 'hex'));
}
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({})) as { code?: unknown };
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const codes = (process.env.SITE_ACCESS_CODES ?? '').split(',').map(c => c.trim()).filter(c => c.length >= 6);
  await new Promise(r => setTimeout(r, 600));
  if (!code || !(codes.length ? codes.some(c => same(c.toLowerCase(), code.toLowerCase())) : ownerCode(code.toLowerCase()))) return NextResponse.json({ error: 'That code is not right.' }, { status: 401 });
  const token = await createSiteInvite('Access code', 90);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PASS_COOKIE, token, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 90 * 86400 });
  return res;
}
