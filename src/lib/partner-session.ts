// A partner (a jeweller's trader or a model) signs in with the code they were given and their phone number, and carries a
// signed pass from then on. The pass opens their own records only. Signed apart from staff sessions and guest invites, so
// one can never stand in for another (audit of 23 Dec 2026: these routes used to trust whatever code or id was sent).
export const PARTNER_COOKIE = 'ames_partner';
const DAYS = 14;
export type Partner = { k: 'trader' | 'model'; c: string; i: string; e: number };
const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('Partner sign-in needs SESSION_SECRET to be configured.');
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export async function createPartner(k: Partner['k'], code: string, id: string): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ k, c: code, i: id, e: Date.now() + DAYS * 86400000 } satisfies Partner)));
  return `${payload}.${b64url(new Uint8Array(await crypto.subtle.sign('HMAC', await key(), enc.encode(`partner.${payload}`))))}`;
}
export async function readPartner(token: string | undefined | null): Promise<Partner | null> {
  try {
    const [payload, sig, more] = (token ?? '').split('.');
    if (!payload || !sig || more !== undefined || token!.length > 600) return null;
    if (!await crypto.subtle.verify('HMAC', await key(), unb64url(sig), enc.encode(`partner.${payload}`))) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64url(payload))) as Partner;
    return (p.k === 'trader' || p.k === 'model') && typeof p.e === 'number' && p.e > Date.now() ? p : null;
  } catch { return null; }
}
export const partnerCookie = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge: DAYS * 86400 };

/** Who may call a route: 'open' to every invited guest, 'staff' only, or a partner for what is their own. */
export function routeAccess(pathname: string, method: string, query: URLSearchParams, partner: Partner | null): 'open' | 'staff' | 'partner' {
  const mine = (yes: boolean) => yes ? 'partner' as const : 'staff' as const, p = pathname.replace(/\/+$/, '');
  const part = p.split('/').map(s => { try { return decodeURIComponent(s); } catch { return s; } });
  if (p === '/api/trader/login' || p === '/api/models/login' || p.startsWith('/api/trader/public/') || p.startsWith('/api/model/public/')) return 'open';
  if (p === '/api/trader/profile') return mine(partner?.k === 'trader');
  if (p === '/api/model/profile') return mine(partner?.k === 'model');
  if (p.startsWith('/api/trader/')) return mine(partner?.k === 'trader' && part[3] === partner.c);
  if (p === '/api/models') return mine(partner?.k === 'model' && method === 'GET' && query.get('report') === partner.i);
  if (p === '/api/models/disable' || p === '/api/models/enable') return 'staff';
  if (p.startsWith('/api/models/')) return mine(partner?.k === 'model' && part[3] === partner.c);
  if (p === '/api/ai/parse-stock' || p === '/api/stones/photos') return mine(partner?.k === 'trader');
  if (p === '/api/reports/weekly') return mine(partner?.k === 'trader' && method === 'GET' && query.get('trader_id') === partner.i);
  if (p === '/api/stones') return mine(partner?.k === 'model' && method === 'GET');
  if (p === '/api/videos/upload') return mine(partner?.k === 'model');
  if (p === '/api/intelligence/orders') return method === 'POST' ? 'open' : 'staff';   // a customer places one; only staff read them
  if (/^\/(dashboard|reports|api\/(site-invites|requests|traders|ai|reports|stones))(\/|$)/.test(p)) return 'staff';
  return 'open';
}
