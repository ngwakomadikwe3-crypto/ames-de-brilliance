// House of AMES is private: only invited guests can open it. An invite is a signed link (/invite?t=...) that names the
// guest and when it lapses; opening it sets the guest's pass cookie (the same signed token) and lets them in. Signed
// with SESSION_SECRET (Web Crypto, so the middleware can check it at the edge). Raise SITE_INVITE_VERSION in Vercel to
// cancel every invite and pass at once. Staff signed in to the dashboard are always let in.
export const PASS_COOKIE = 'ames_pass';
const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const version = () => process.env.SITE_INVITE_VERSION || '1';
async function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('Invites need SESSION_SECRET to be configured.');
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export type Invite = { n: string; e: number; v: string };
export async function createSiteInvite(name: string, days = 90): Promise<string> {
  const invite: Invite = { n: name.trim().slice(0, 80) || 'Guest', e: Date.now() + Math.max(1, Math.min(365, days)) * 86400000, v: version() };
  const payload = b64url(enc.encode(JSON.stringify(invite)));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await key(), enc.encode(`site-invite.${payload}`)));
  return `${payload}.${b64url(sig)}`;
}
export async function readSiteInvite(token: string | undefined | null): Promise<Invite | null> {
  try {
    if (!token || token.length > 600) return null;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const ok = await crypto.subtle.verify('HMAC', await key(), unb64url(sig), enc.encode(`site-invite.${payload}`));
    if (!ok) return null;
    const invite = JSON.parse(new TextDecoder().decode(unb64url(payload))) as Invite;
    if (typeof invite.e !== 'number' || invite.e < Date.now() || invite.v !== version()) return null;
    return invite;
  } catch { return null; }
}
/** Paths open without a pass: the private page, the invite link, staff sign-in, scheduled jobs (they check their own
 * secret), and the files the private page itself needs. */
export function isOpenPath(pathname: string): boolean {
  return pathname === '/private' || pathname === '/invite' || pathname === '/api/site-access' || pathname.startsWith('/login') || pathname.startsWith('/api/auth/')
    || pathname.startsWith('/api/cron/') || pathname.startsWith('/api/intelligence/generate') || pathname.startsWith('/api/jeweller-worker')
    || pathname.startsWith('/_next/') || pathname === '/favicon.ico' || pathname === '/favicon.svg' || pathname === '/robots.txt'
    || /^\/(ames-silk-bg\.webp|satin-[a-z]+\.webp|fonts\/)/.test(pathname);
}
