'use client';
// The /trade form. Success is shown only once the enquiry is stored on the staff desk; if sending fails, everything
// the buyer typed stays in place so they can try again.
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { TRADE_INTERESTS } from '../lib/trade-enquiry';

const field = 'mt-1 block min-h-11 w-full rounded-lg border border-white/20 bg-[#10372f] px-3 text-base text-white';
type Values = { name: string; company: string; email: string; interest: string; message: string; website: string };
const EMPTY: Values = { name: '', company: '', email: '', interest: '', message: '', website: '' };

export default function TradeEnquiryForm() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [reference, setReference] = useState('');
  const set = (key: keyof Values) => (e: { target: { value: string } }) => setValues(v => ({ ...v, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setError('');
    const unsent = 'Your enquiry could not be sent. Your details are still here: please try again.';
    try {
      const response = await fetch('/api/trade-enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) }).catch(() => null);
      if (!response) throw new Error(unsent);                                     // no connection: nothing was received
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.reference) throw new Error(response.status === 400 && body.error ? body.error : unsent);
      setReference(body.reference);
    } catch (err) { setError(err instanceof Error ? err.message : unsent); }
    finally { setBusy(false); }
  }

  if (reference) return <div role="status" className="mt-6 rounded-2xl border border-white/15 p-5 text-sm text-white" data-trade-received>
    <p className="text-base">Enquiry {reference} received.</p>
    <p className="mt-2">The AMES DE BRILLIANTE team will review it and reply to {values.email}.</p>
    <button type="button" className="ames-pill mt-4 min-h-11 rounded-full px-5" onClick={() => { setValues(EMPTY); setReference(''); }}>Send another enquiry</button>
  </div>;

  return <form onSubmit={submit} className="mt-6 grid gap-4 text-sm text-white" data-trade-form noValidate={false}>
    <label>Name<input className={field} name="name" autoComplete="name" required maxLength={150} value={values.name} onChange={set('name')} /></label>
    <label>Company<input className={field} name="company" autoComplete="organization" required maxLength={150} value={values.company} onChange={set('company')} /></label>
    <label>Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={200} value={values.email} onChange={set('email')} /></label>
    <fieldset>
      <legend>Stone of interest</legend>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup">
        {TRADE_INTERESTS.map(option => <label key={option} className="ames-pill flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4" data-on={values.interest === option || undefined}>
          <input type="radio" name="interest" value={option} required checked={values.interest === option} onChange={set('interest')} className="accent-white" />{option}
        </label>)}
      </div>
    </fieldset>
    <label>Message<textarea className={field + ' py-2'} name="message" rows={5} required maxLength={2000} value={values.message} onChange={set('message')}
      placeholder="What you are looking for, in your own words" /></label>
    {/* hidden from people: a spam trap */}
    <label className="sr-only" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" name="website" value={values.website} onChange={set('website')} /></label>
    <p className="text-xs text-white/80">We use these details only to reply to your enquiry. See our <Link href="/privacy" className="underline">Privacy notice</Link>.</p>
    {error && <p role="alert" className="text-sm" data-trade-error>{error}</p>}
    <button disabled={busy} className="min-h-11 justify-self-start rounded-full px-6 text-sm font-medium shadow-lg disabled:opacity-60" style={{ background: '#ffffff', color: '#0c3b2e' }}>
      {busy ? 'Sending…' : error ? 'Try again' : 'Send trade enquiry'}
    </button>
  </form>;
}
