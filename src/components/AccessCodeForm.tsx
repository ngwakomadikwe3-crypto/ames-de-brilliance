'use client';
import { useState } from 'react';

/** The private door's access code: one field and a button; a right code lets the visitor straight in. */
export default function AccessCodeForm() {
  const [code, setCode] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function enter(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const res = await fetch('/api/site-access', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
    if (res.ok) { window.location.href = '/'; return; }
    const data = await res.json().catch(() => ({}));
    setBusy(false); setError(data.error || 'That code is not right.');
  }
  return (
    <form onSubmit={enter} className="flex w-full max-w-xs flex-col gap-3">
      <label className="text-sm" htmlFor="access-code">Access code</label>
      <input id="access-code" className="rounded-full bg-black/30 px-5 py-3 text-center text-white" value={code} onChange={e => setCode(e.target.value)} autoComplete="current-password" type="password" />
      <button className="rounded-full bg-white px-6 py-3 text-sm text-[#0c3b2e]" disabled={busy || !code.trim()}>{busy ? 'Opening…' : 'Enter'}</button>
      {error && <p role="alert" className="text-sm">{error}</p>}
    </form>
  );
}
