"use client";

import { useEffect, useState } from 'react';

type Pricing={currency:string;dealerRef:string;dealerCost:number;makerRef:string;makerCost:number;markup:number};
type Request = { enquiryType?:'jewelry'|'trade'; company?:string; interest?:string; configuration?:string; makerId?:string;makerName?:string;makerCost?:{amount:number;currency:string;reference:string}; id: string; status: 'requested' | 'contacted' | 'closed'; createdAt: string; version: number; stoneId: string; ref: string; title: string; carats: number;
  setting?:string;metal?:string;deposit?:{requestedAt:string;estimate?:{amount:number;currency:string};received?:{amount:number;currency:string;reference:string;at:string}};offer?:{leadTime:string;validUntil:string;sentAt:string};acceptedAt?:string;stage?:'production'|'ready'|'delivered';supplierQuote?:Pricing;customerPrice?:{amount:number;currency:string};buyerName: string; buyerEmail: string; phone: string; message: string; note: string };
const LABEL = { requested: 'New request', contacted: 'Buyer contacted', closed: 'Closed' };
const STAGE = { production: 'In production', ready: 'Ready for collection or delivery', delivered: 'Delivered' } as const;
/** Where a made-to-order request stands, in one phrase for the row. */
const journey = (r: Request) => r.stage ? STAGE[r.stage] : r.deposit?.received ? 'Deposit paid' : r.acceptedAt ? 'Accepted · deposit due' : r.offer ? (r.offer.validUntil < new Date().toISOString().slice(0, 10) ? 'Price expired' : 'Price sent · awaiting customer') : '';
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const KIND = (r: Request) => r.enquiryType === 'trade' ? 'Stone trade enquiry' : 'Jewelry enquiry';
type Filter = 'all' | 'jewelry' | 'trade';

/** Purchase desk: HOUSEofAMES jewelry enquiries (Boutique quotes, catalogue stones), each labelled. The old stone
    trade page is gone; trade enquiries received before then still show here, with their own filter, so none is lost.
    Price, KYC and payment are agreed with the buyer directly. */
export default function StoneRequests() {
  const [makers,setMakers]=useState<{id:string;name:string}[]>([]);
  const [filter,setFilter]=useState<Filter>('all');
  const [rows, setRows] = useState<Request[]>([]), [error, setError] = useState(''), [loading, setLoading] = useState(true), [notes, setNotes] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive=true;
    async function refresh(){
      try{
        const response=await fetch('/api/catalogue-requests?staff=1',{cache:'no-store'});
        const body=await response.json();
        if(!response.ok)throw Error(body.error||'Requests unavailable');
        if(alive){setRows(body.requests);setMakers(body.makers||[])}
      }catch(e){if(alive)setError(e instanceof Error?e.message:'Requests unavailable')}
      finally{if(alive)setLoading(false)}
    }
    void refresh();
    const timer=setInterval(refresh,30000);
    return ()=>{alive=false;clearInterval(timer)};
  }, []);
  async function change(r: Request, status: Request['status'], pricing?:Pricing,makerId?:string,depositReceived?:{amount:number;currency:string;reference:string},offer?:{leadTime:string;validUntil:string},stage?:Request['stage']) {
    setError('');
    try {
      const response = await fetch(`/api/catalogue-requests/${r.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: r.version, status, pricing, makerId, depositReceived, offer, stage, note: notes[r.id] || '' }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Update failed');
      setRows(list => list.map(x => x.id === r.id ? body : x));
    } catch (e) { setError(e instanceof Error ? e.message : 'Update failed'); }
  }
  return <section className="mb-10 space-y-3" data-stone-requests>
    <h2 className="text-lg">Requests and enquiries</h2>
    <p className="text-xs text-white">Jewelry enquiries (Boutique quotes and catalogue stones). Agree the price, complete KYC and arrange payment with the buyer directly, then record the outcome here.</p>
    {rows.some(r=>r.enquiryType==='trade') && <div className="flex flex-wrap gap-2" role="group" aria-label="Show" data-enquiry-filter>{([['all','All'],['jewelry','Jewelry enquiries'],['trade','Stone trade enquiries']] as const).map(([k,l])=>
      <button key={k} type="button" aria-pressed={filter===k} onClick={()=>setFilter(k)} className="ames-pill rounded-full border border-white/25 px-3 py-1.5 text-xs">{l} · {rows.filter(r=>k==='all'||(k==='trade')===(r.enquiryType==='trade')).length}</button>)}</div>}
    {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
    {loading ? <p role="status" className="text-sm">Loading requests…</p> : !rows.length ? <p className="text-sm text-white">No requests yet.</p> :
      <ul className="space-y-3">{rows.filter(r=>filter==='all'||(filter==='trade')===(r.enquiryType==='trade')).map(r => <li key={r.id} className="space-y-2 rounded-2xl border border-white/15 p-4 text-sm" data-enquiry-kind={r.enquiryType==='trade'?'trade':'jewelry'}>
        <p className="text-[11px] uppercase tracking-[0.12em] text-white/80" data-enquiry-label>{KIND(r)}</p>
        <div className="flex flex-wrap justify-between gap-2"><span><span className="font-mono">{r.ref}</span> · {r.title}{r.carats>0?' · '+r.carats+' ct':''}</span><span className="text-xs text-white">{LABEL[r.status]}{journey(r) ? ' · ' + journey(r) : ''} · {r.createdAt.slice(0, 10)}</span></div>
        <p>{r.buyerName} · <a className="underline" href={`mailto:${r.buyerEmail}?subject=${encodeURIComponent(r.enquiryType==='trade'?`Your trade enquiry ${r.ref}`:`Your request for ${r.ref}`)}`}>{r.buyerEmail}</a>{r.phone ? <> · <a className="underline" href={`https://wa.me/${r.phone.replace(/[^\d]/g, '')}`} target="_blank" rel="noreferrer">{r.phone}</a></> : null}</p>
        {r.enquiryType==='trade' && <p data-trade-details>Company: {r.company} · Interest: {r.interest}</p>}
        {r.configuration && <p className="text-white" data-configuration>Configuration: {r.configuration}</p>}
        {r.message && <p className="whitespace-pre-line text-white">“{r.message}”</p>}
        {r.enquiryType!=='trade' && <p>{r.setting||'Loose stone'} {r.metal}</p>}
        {r.enquiryType!=='trade' && r.setting && r.setting!=='loose' && !r.customerPrice && r.status!=='closed' && <label>Manufacturer <select value={r.makerId||''} disabled={!!r.makerCost} onChange={e=>void change(r,r.status,undefined,e.target.value)}><option value="" disabled>Assign a verified studio</option>{makers.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
        {r.makerId && <p>{r.makerCost ? r.makerName+' quoted '+r.makerCost.currency+' '+r.makerCost.amount+' · '+r.makerCost.reference : 'Awaiting quote from '+r.makerName}</p>}
        {r.customerPrice&&<p data-offer-state>Customer price · {r.customerPrice.currency} {r.customerPrice.amount.toFixed(2)}{r.offer ? ` · ${r.offer.leadTime} · valid until ${r.offer.validUntil} · sent ${r.offer.sentAt.slice(0, 10)}` : ''}{r.acceptedAt ? ` · accepted ${r.acceptedAt.slice(0, 10)}` : ''}</p>}
        {r.deposit && (r.deposit.received
          ? <p data-deposit-state="received">Deposit received · {r.deposit.received.currency} {r.deposit.received.amount.toFixed(2)} · {r.deposit.received.reference} · {r.deposit.received.at.slice(0, 10)} · receipt emailed</p>
          : <div className="rounded-lg p-3" style={{ border: '1px solid rgba(255,255,255,0.35)' }} data-deposit-state="due">
              <p>Accepted · deposit due {r.deposit.estimate ? `${r.deposit.estimate.currency} ${r.deposit.estimate.amount.toFixed(2)} (20%)` : '(20%)'} · awaiting payment</p>
              <form className="mt-2 grid gap-2 sm:grid-cols-4" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget);
                void change(r, r.status, undefined, undefined, { amount: Number(f.get('amount')), currency: String(f.get('currency')), reference: String(f.get('reference')) }); }}>
                <label>Amount received <input required name="amount" type="number" min=".01" step=".01" defaultValue={r.deposit.estimate?.amount} className="mt-1 block min-h-11 w-full rounded-lg bg-[#10372f] px-3" /></label>
                <label>Currency <select name="currency" defaultValue={r.deposit.estimate?.currency ?? 'BWP'} className="mt-1 block min-h-11 w-full rounded-lg bg-[#10372f] px-3">{['BWP','USD','ZAR','EUR','GBP'].map(c => <option key={c}>{c}</option>)}</select></label>
                <label>Payment reference <input required name="reference" maxLength={120} className="mt-1 block min-h-11 w-full rounded-lg bg-[#10372f] px-3" /></label>
                <button className="ames-pill min-h-11 self-end rounded-full" data-deposit-record>Deposit received · email receipt</button>
              </form>
            </div>)}
        {r.deposit?.received && r.stage !== 'delivered' && r.status !== 'closed' && <div className="flex flex-wrap items-center gap-2" data-stage-actions>
          <span className="text-xs">Tell the customer:</span>
          {(Object.keys(STAGE) as (keyof typeof STAGE)[]).filter(k => k !== r.stage && !(r.stage === 'ready' && k === 'production')).map(k =>
            <button key={k} type="button" className="ames-pill rounded-full border border-white/25 px-3 py-1.5 text-xs" data-stage={k} onClick={() => void change(r, r.status, undefined, undefined, undefined, undefined, k)}>{STAGE[k]}</button>)}
        </div>}
        {r.enquiryType!=='trade'&&r.status!=='closed'&&!r.acceptedAt&&(!r.makerId||r.makerCost)&&<details><summary className="cursor-pointer py-2">{r.offer?'Revise the price':'Supplier quotes and the customer’s price'}</summary>
          <form className="grid gap-3 py-3 sm:grid-cols-2" onSubmit={e=>{
            e.preventDefault();const f=new FormData(e.currentTarget);
            void change(r,r.status,{currency:String(f.get('currency')),dealerRef:String(f.get('dealerRef')),makerRef:String(f.get('makerRef')||''),dealerCost:Number(f.get('dealerCost')),makerCost:Number(f.get('makerCost')||0),markup:Number(f.get('markup'))},undefined,undefined,
              {leadTime:String(f.get('leadTime')),validUntil:String(f.get('validUntil'))});
          }}>
          <p className="sm:col-span-2">Enter confirmed costs in one currency. Markup applies to their combined cost.</p>
          <label>Currency<select name="currency" defaultValue={r.makerCost?.currency||r.supplierQuote?.currency||'BWP'} className="field-input">{['BWP','USD','ZAR','EUR','GBP'].map(c=><option key={c}>{c}</option>)}</select></label>
          {([['dealerRef','Dealer and quote reference'],['dealerCost','Confirmed stone cost'],...(r.setting&&r.setting!=='loose'?[['makerRef','Manufacturer and quote reference'],['makerCost','Confirmed manufacturing cost']]:[]),['markup','HOUSEofAMES markup (%)']]).map(([key,label])=><label key={key}>{label}<input className="field-input" name={key} required type={key.endsWith('Ref')?'text':'number'} min={key==='markup'?0:0.01} step=".01" readOnly={!!r.makerCost && key.startsWith('maker')} defaultValue={(key==='makerCost'?r.makerCost?.amount:key==='makerRef'?r.makerCost?.reference:undefined)??r.supplierQuote?.[key as keyof Pricing]}/></label>)}
          <><label>Lead time (the customer reads this)<input className="field-input" name="leadTime" required maxLength={80} defaultValue={r.offer?.leadTime??'3–4 weeks'}/></label>
          <label>Price valid until<input className="field-input" name="validUntil" type="date" required min={inDays(0)} defaultValue={r.offer?.validUntil??inDays(14)}/></label></>
          <button className="ames-pill min-h-11" data-send-price>Send the customer their price</button></form></details>}
        {r.note && <p className="text-xs">Note: {r.note}</p>}
        <label className="block text-xs">Note for the record<input value={notes[r.id] || ''} onChange={e => setNotes(n => ({ ...n, [r.id]: e.target.value }))} maxLength={600} className="mt-1 w-full rounded-xl border border-white/20 bg-[#061d19] px-3 py-2 text-sm" /></label>
        <div className="flex flex-wrap gap-2">{r.status !== 'contacted' && <button className="ames-pill rounded-full border border-white/25 px-3 py-1.5 text-xs" onClick={() => change(r, 'contacted')}>Mark buyer contacted</button>}{r.status !== 'closed' && <button className="ames-pill rounded-full border border-white/25 px-3 py-1.5 text-xs" onClick={() => change(r, 'closed')}>Close</button>}{r.status === 'closed' && <button className="ames-pill rounded-full border border-white/25 px-3 py-1.5 text-xs" onClick={() => change(r, 'requested')}>Reopen</button>}</div>
      </li>)}</ul>}
  </section>;
}
