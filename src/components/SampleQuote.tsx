'use client';
import {useAtelierLanguage} from './AtelierLanguage';
import { useState, type FormEvent } from 'react';
import { depositLine, depositOn, type DepositEstimate } from '../lib/deposit';

export default function SampleQuote({ stone, setting, cut, metal, caseShape, configuration, heading, subject, price }: {configuration?:string;stone: string; setting: string; cut: string; metal: string; caseShape?: string; heading?: string;
  /** the price shown for this configuration, when there is one: the deposit is a share of it */ price?: DepositEstimate | null;
  /** what the request is for, in words (default: the stone and setting, e.g. "Emerald ring") */ subject?: string}) {
  const what = subject ?? `${stone} ${setting}`;
  const {t}=useAtelierLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const [reserve, setReserve] = useState(false);
  const [reserved, setReserved] = useState<{ line: string; howToPay: string | null } | null>(null);
  const estimate = depositOn(price);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const data = new FormData(event.currentTarget);
    data.set('type', 'Made-to-order jewellery');
    data.set('shape', setting);
    data.set('color', stone);
    data.set('configuration',configuration||[metal,caseShape,cut].filter(Boolean).join(' · '));
    if (subject) data.set('title', subject);
    if (reserve && estimate) { data.set('depositAmount', String(estimate.amount)); data.set('depositCurrency', estimate.currency); }
    data.set('metal',metal);
    data.set('notes', [configuration,subject ?? stone + ' ' + setting, 'Metal: ' + metal, caseShape && 'Case shape: ' + caseShape, cut && (setting==='necklace'?'Drop cut: ':'Centre cut: ') + cut, 'Please confirm supplier availability, total price, currency and lead time.', data.get('preferences')].filter(Boolean).join('\n'));
    try {
      const response = await fetch('/api/manufacturing-enquiries', {method:'POST', body:data});
      const result = await response.json();
      if (!response.ok || !result.id) throw Error();
      setReference(result.id); if (result.deposit) setReserved(result.deposit);
    } catch { setError('Your request could not be confirmed. Please try again.'); }
    finally { setBusy(false); }
  }
  return <details className={heading ? 'border-t border-white/15 text-sm' : 'mt-3 border-t border-white/15 text-sm'}>
    {/* with a heading (the configuration's price line), the line and the request are one row */}
    <summary className="cursor-pointer py-3">{heading ? <><span aria-live="polite">{heading}</span><span className="opacity-80"> · {t('Request a made-to-order quote')}</span></> : t('Request a made-to-order quote')}</summary>
    {reference ? (reserved
      ? <div role="status" className="grid gap-2 py-2" data-deposit-reserved>
          <p>Your {what} is reserved: reference <span className="font-mono">{reference}</span>.</p>
          <p>{t('Deposit to secure it')}: {reserved.line}. {t('It counts towards the price.')}</p>
          {reserved.howToPay ? <><p>{t('How to pay')}:</p><p className="whitespace-pre-line rounded-lg bg-[#10372f] p-3">{reserved.howToPay}</p><p>{t('Use your reference')} {reference} {t('as the payment reference. We have emailed you these details.')}</p></>
            : <p>{t('AMES will email you how to pay within one working day.')}</p>}
        </div>
      : <p role="status">Request {reference} received for your {what}.</p>) :
      <form onSubmit={submit} className="grid gap-3 py-2">
        <p>This {what} is a design sample. AMES will request supplier pricing and a lead time for your approval.</p>
        {([['name','Name','text'],['contact','Email','email'],['country','Delivery country','text'],['preferences','Size, metal or budget (optional)','text']] as const).map(([name,label,type]) =>
          <label key={name}>{label}<input className="mt-1 block min-h-11 w-full rounded-lg bg-[#10372f] px-3" name={name} type={type} required={name !== 'preferences'} maxLength={name === 'preferences' ? 500 : 150}/></label>)}
        <label className="rounded-lg p-3" style={{ border: '1px solid rgba(255,255,255,0.25)' }} data-deposit-option>
          <input type="checkbox" name="deposit" checked={reserve} onChange={e => setReserve(e.target.checked)} /> {t('Reserve it now with a deposit')} · <span data-deposit-line>{depositLine(estimate)}</span>
          <span className="mt-1 block text-xs text-white/80">{t('You get your reference and how to pay straight away. The deposit counts towards the price; AMES confirms the final price and lead time before your piece is made.')}</span>
        </label>
        <label><input required type="checkbox" name="consent" /> AMES may contact me about this quote.</label>
        <button disabled={busy} className="ames-pill min-h-11 rounded-full" data-quote-submit>{busy ? 'Sending…' : reserve ? t('Reserve with a deposit') : 'Request quote'}</button>
        {error && <p role="alert">{error}</p>}
      </form>}
  </details>;
}
