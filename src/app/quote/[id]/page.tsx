'use client';
// The customer's own quote, from the link in their email: their piece, their personal price to accept, the deposit
// and how to pay, then where their piece is (in production, ready, delivered). The private key in the link is the
// access; nothing here shows supplier costs, makers or staff notes.
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

type Money = { amount: number; currency: string };
type Quote = {
  ref: string; title: string; configuration: string; createdAt: string; closed: boolean;
  price: Money | null; offer: { leadTime: string; validUntil: string; sentAt: string } | null; expired: boolean; acceptedAt: string | null;
  deposit: { due: Money | null; received: (Money & { at: string }) | null } | null; howToPay: string | null;
  stage: 'production' | 'ready' | 'delivered' | null;
};
const money = (p: Money) => new Intl.NumberFormat('en-BW', { style: 'currency', currency: p.currency }).format(p.amount);
const day = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const bubble = { background: '#ffffff', color: '#0c3b2e' };

export default function QuotePage() {
  const { id } = useParams<{ id: string }>();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const key = () => new URLSearchParams(location.search).get('k') ?? '';
  const load = useCallback(async () => {
    const r = await fetch(`/api/quote/${id}?k=${encodeURIComponent(key())}`, { cache: 'no-store' });
    const body = await r.json(); if (!r.ok) { setError(body.error); return; } setQuote(body);
  }, [id]);
  useEffect(() => { queueMicrotask(() => void load().catch(() => setError('Your quote could not be loaded. Please try again.'))); }, [load]);
  async function accept() {
    setBusy(true); setError('');
    try {
      const r = await fetch(`/api/quote/${id}?k=${encodeURIComponent(key())}`, { method: 'POST' });
      const body = await r.json(); if (!r.ok) throw Error(body.error); setQuote(body);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not accept. Please try again.'); }
    finally { setBusy(false); }
  }

  // the journey, step by step: done, now (the customer's turn or the house's), or later
  const q = quote;
  const steps = q ? [
    { label: 'Request received', done: true, detail: day(q.createdAt) },
    { label: 'Your personal price', done: !!q.acceptedAt, now: !!q.price && !q.acceptedAt, detail: q.price ? `${money(q.price)} · ${q.offer!.leadTime}` : 'AMES is pricing your piece. You will receive it by email.' },
    { label: 'Deposit', done: !!q.deposit?.received, now: !!q.acceptedAt && !q.deposit?.received, detail: q.deposit?.received ? `${money(q.deposit.received)} received ${day(q.deposit.received.at)}` : q.deposit?.due ? `20%: ${money(q.deposit.due)}` : '20% secures your piece' },
    { label: 'In production', done: !!q.stage, detail: q.offer ? `Made in ${q.offer.leadTime}` : '' },
    { label: 'Ready', done: q.stage === 'ready' || q.stage === 'delivered', detail: 'For collection or delivery' },
    { label: 'Delivered', done: q.stage === 'delivered', detail: '' },
  ] : [];

  return (
    <main className="min-h-screen px-5 pb-16 pt-6" style={{ background: 'radial-gradient(120% 80% at 50% 0%, #0d4535, #062a21 70%)', color: '#ffffff' }} data-quote-page>
      <div className="mx-auto max-w-xl">
        {error && !q && <p role="alert" className="mt-10 text-center">{error}</p>}
        {!q && !error && <p role="status" className="mt-10 text-center text-white/80">Opening your quote…</p>}
        {q && <>
          <p className="mt-2 text-xs tracking-[0.12em] text-white/75">YOUR QUOTE · {q.ref}</p>
          <h1 className="mt-1 text-2xl" style={{ fontFamily: 'var(--font-satoshi)' }}>{q.title}</h1>
          {q.configuration && <p className="mt-1 text-sm text-white/80" data-quote-configuration>{q.configuration}</p>}

          {/* the price, and the one thing to do with it */}
          {q.price && !q.acceptedAt && !q.closed && <section className="mt-6 rounded-2xl p-5" style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.18)' }} data-quote-offer>
            <p className="text-sm text-white/80">Your personal price</p>
            <p className="mt-1 text-3xl" style={{ fontFamily: 'var(--font-satoshi)' }}>{money(q.price)}</p>
            <p className="mt-2 text-sm">Made in {q.offer!.leadTime} · {q.expired ? <strong>this price expired on {day(q.offer!.validUntil)}</strong> : <>holds until {day(q.offer!.validUntil)}</>}</p>
            {q.expired
              ? <p className="mt-4 text-sm">Reply to the email with your price and AMES will send you a new one.</p>
              : <>
                <button type="button" onClick={accept} disabled={busy} className="mt-5 min-h-12 w-full rounded-full text-sm font-medium" style={bubble} data-quote-accept>{busy ? 'Accepting…' : 'Accept my price'}</button>
                <p className="mt-3 text-xs text-white/80">Accepting asks for a 20% deposit to secure your piece; the rest is due when it is ready. To change anything first (metal, stone, size or budget), reply to the email.</p>
              </>}
          </section>}

          {/* accepted: the deposit and how to pay */}
          {q.acceptedAt && q.deposit && !q.deposit.received && <section className="mt-6 rounded-2xl p-5" style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.18)' }} data-quote-deposit>
            <p className="text-sm text-white/80">Thank you. To secure your piece</p>
            <p className="mt-1 text-2xl" style={{ fontFamily: 'var(--font-satoshi)' }}>Deposit {q.deposit.due ? money(q.deposit.due) : '20%'}</p>
            {q.howToPay ? <>
              <p className="mt-3 text-sm">How to pay</p>
              <p className="mt-1 whitespace-pre-line rounded-lg p-3 text-sm" style={{ background: 'rgba(0,0,0,0.2)' }}>{q.howToPay}</p>
              <p className="mt-2 text-sm">Use <span className="font-mono">{q.ref}</span> as the payment reference.</p>
            </> : <p className="mt-3 text-sm">AMES will email you how to pay within one working day.</p>}
            <p className="mt-3 text-xs text-white/80">You will receive a receipt as soon as it arrives.</p>
          </section>}

          {q.closed && <p className="mt-6 text-sm">This request is closed. Reply to any AMES email if you would like to pick it up again.</p>}
          {error && q && <p role="alert" className="mt-3 text-sm">{error}</p>}

          {/* where the piece is */}
          <ol className="mt-8 grid gap-0" aria-label="Where your piece is" data-quote-steps>
            {steps.map((s, i) => (
              <li key={s.label} className="relative flex gap-3 pb-5" data-step={s.label} data-state={s.done ? 'done' : s.now ? 'now' : 'later'}>
                {i < steps.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-20px)] w-px" style={{ background: s.done ? '#ffffff' : 'rgba(255,255,255,0.25)' }} aria-hidden />}
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs" aria-hidden
                  style={s.done ? bubble : { border: `1.5px solid ${s.now ? '#ffffff' : 'rgba(255,255,255,0.35)'}` }}>
                  {s.done ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : i + 1}
                </span>
                <span><span className={'block text-sm ' + (s.done || s.now ? '' : 'text-white/70')}>{s.label}{s.now ? ' · your turn' : ''}</span>
                  {s.detail && <span className="block text-xs text-white/75">{s.detail}</span>}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-white/70">Questions? Reply to any email from AMES, quoting {q.ref}.</p>
        </>}
      </div>
    </main>
  );
}
