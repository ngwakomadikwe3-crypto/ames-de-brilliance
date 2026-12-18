'use client';
import {useAtelierLanguage} from './AtelierLanguage';
import { useState, type FormEvent } from 'react';

export default function SampleQuote({ stone, setting, cut, metal, caseShape, configuration, heading, subject, photo }: {configuration?:string;stone: string; setting: string; cut: string; metal: string; caseShape?: string; heading?: string;
  /** what the request is for, in words (default: the stone and setting, e.g. "Emerald ring") */ subject?: string;
  /** a reference picture the customer sent (a piece from the internet): uploaded privately with the request */ photo?: File | null}) {
  const what = subject ?? `${stone} ${setting}`;
  const {t}=useAtelierLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');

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
    data.set('title', what);   // the piece as the customer named it: "Pavé solitaire ring", "Tennis bracelet"
    data.set('metal',metal);
    data.set('notes', [configuration,subject ?? stone + ' ' + setting, metal && 'Metal: ' + metal, caseShape && 'Case shape: ' + caseShape, cut && (setting==='necklace'?'Drop cut: ':'Centre cut: ') + cut, 'Please confirm supplier availability, total price, currency and lead time.', data.get('preferences')].filter(Boolean).join('\n'));
    try {
      if (photo) {   // the picture goes up first, into the house's private files; the request carries its reference
        const upload = new FormData(); upload.set('photo', photo);
        const sent = await fetch('/api/chat-photo', {method:'POST', body:upload});
        const kept = await sent.json().catch(() => ({}));
        if (!sent.ok || !kept.photo) { setError(kept.error || 'Your picture could not be sent. Please try again.'); return; }
        data.set('photo', kept.photo);
      }
      const response = await fetch('/api/manufacturing-enquiries', {method:'POST', body:data});
      const result = await response.json();
      if (!response.ok || !result.id) throw Error();
      setReference(result.id);
    } catch { setError('Your request could not be confirmed. Please try again.'); }
    finally { setBusy(false); }
  }
  return <details className={heading ? 'border-t border-white/15 text-sm' : 'mt-3 border-t border-white/15 text-sm'} data-sample-quote>
    {/* with a heading (the configuration's price line), the line and the request are one row */}
    <summary className="cursor-pointer py-3">{heading ? <><span aria-live="polite">{heading}</span><span className="opacity-80"> · {t('Request a made-to-order quote')}</span></> : t('Request a made-to-order quote')}</summary>
    {reference ? <div role="status" className="grid gap-2 py-2" data-quote-sent>
        <p>Request {reference} received for your {what}.</p>
        <p>{t('AMES will email you your personal price, with the lead time and a link to accept it. Nothing to pay until you accept.')}</p>
      </div> :
      <form onSubmit={submit} className="grid gap-3 py-2">
        <p>{t('Send us your')} {what}: {t('AMES prices it for you personally and emails you the price and lead time to accept. Nothing to pay until you do.')}</p>
        {([['name','Name','text'],['contact','Email','email'],['country','Delivery country','text'],['preferences',setting==='accessory'?'Notes or budget (optional)':'Size, metal or budget (optional)','text']] as const).map(([name,label,type]) =>
          <label key={name}>{label}<input className="mt-1 block min-h-11 w-full rounded-lg bg-[#10372f] px-3" name={name} type={type} required={name !== 'preferences'} maxLength={name === 'preferences' ? 500 : 150}/></label>)}
        <label><input required type="checkbox" name="consent" /> AMES may contact me about this quote.</label>
        <button disabled={busy} className="ames-pill min-h-11 rounded-full" data-quote-submit>{busy ? 'Sending…' : t('Request my price')}</button>
        {error && <p role="alert">{error}</p>}
      </form>}
  </details>;
}
