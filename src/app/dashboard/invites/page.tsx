'use client';
import { useState } from 'react';

/** Staff: invite a guest to the private House of AMES. The link lets them in until it lapses. */
export default function InvitesPage() {
  const [name, setName] = useState(''), [days, setDays] = useState(90), [link, setLink] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  async function make() {
    setBusy(true); setError(''); setLink(''); setCopied(false);
    const res = await fetch('/api/site-invites', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, days }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(data.error || 'The invite could not be made.'); return; }
    setLink(data.link);
  }
  return (
    <main className="mx-auto max-w-xl space-y-6 p-8 text-white">
      <h1 className="text-3xl">Invitations</h1>
      <p className="text-sm">House of AMES is private. Make a link for each guest and send it to them yourself; opening it lets them into the House until it lapses.</p>
      <label className="block text-sm">Guest&apos;s name<input className="mt-1 block w-full rounded-xl bg-black/30 p-3" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Lerato Moeng" /></label>
      <label className="block text-sm">Valid for<select className="mt-1 block w-full rounded-xl bg-black/30 p-3" value={days} onChange={e => setDays(Number(e.target.value))}>
        {[7, 30, 90, 180, 365].map(d => <option key={d} value={d}>{d} days</option>)}</select></label>
      <button className="rounded-full bg-white px-6 py-3 text-sm text-[#0c3b2e]" disabled={busy || !name.trim()} onClick={make}>{busy ? 'Making the link…' : 'Make invite link'}</button>
      {error && <p role="alert" className="text-sm">{error}</p>}
      {link && <div className="space-y-2 rounded-2xl border border-white/20 p-4">
        <p className="break-all text-xs">{link}</p>
        <button className="rounded-full border border-white/40 px-4 py-2 text-xs" onClick={() => { void navigator.clipboard.writeText(link); setCopied(true); }}>{copied ? 'Copied' : 'Copy link'}</button>
      </div>}
      <p className="text-xs">To cancel every invite at once, raise SITE_INVITE_VERSION in the Vercel settings.</p>
    </main>
  );
}
