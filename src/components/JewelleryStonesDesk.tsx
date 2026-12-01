'use client';
// Staff desk: post the gemstones the house has available to make jewellery with. Each post is a lot (a kind of stone,
// its colour, shapes, size range, how many and what it suits). Visible lots with stones left appear on the Gemstones
// tab under "Available to set in your jewellery" and as a choice in Make it yours; hidden or sold-out lots stay here.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { GALLERY_STONE_NAMES } from '../lib/gem-gallery-list';
import { STONE_SHAPES, STONE_USES, SIZE_UNITS, lotLabel, type JewelleryStone } from '../lib/jewellery-stones';
import { refreshJewelleryStones } from './useJewelleryStones';

const field = 'mt-1 w-full rounded-xl border border-white/20 bg-[#061d19] px-3 py-2.5 text-base text-white';
const button = 'min-h-11 rounded-full border border-white/25 px-4 text-sm disabled:opacity-40';
const solid = { background: '#ffffff', color: '#0c3b2e' };

type Draft = { id?: string; gemstone: string; name: string; colour: string; shapes: string[]; sizeFrom: string; sizeTo: string; unit: string; quantity: string; uses: string[]; origin: string; note: string; visible: boolean };
const EMPTY: Draft = { gemstone: '', name: '', colour: '', shapes: [], sizeFrom: '', sizeTo: '', unit: 'ct', quantity: '', uses: ['Centre stone'], origin: '', note: '', visible: true };
const toDraft = (s: JewelleryStone): Draft => ({ id: s.id, gemstone: s.gemstone, name: s.name, colour: s.colour, shapes: s.shapes, sizeFrom: s.sizeFrom == null ? '' : String(s.sizeFrom),
  sizeTo: s.sizeTo == null ? '' : String(s.sizeTo), unit: s.unit, quantity: s.quantity == null ? '' : String(s.quantity), uses: s.uses, origin: s.origin, note: s.note, visible: s.visible });
const numberOrNull = (v: string) => (v.trim() === '' ? null : Number(v));

export default function JewelleryStonesDesk() {
  const [stones, setStones] = useState<JewelleryStone[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'signin' | 'error'>('loading');
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [error, setError] = useState('');

  const reload = useCallback(async () => {
    const r = await fetch('/api/jewellery-stones?all=1', { cache: 'no-store' });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) { setState('error'); setError(b.error ?? 'The gemstone posts could not be loaded.'); return; }
    if (!b.staff) { setState('signin'); return; }
    setStones(b.stones); setState('ready');
  }, []);
  useEffect(() => { let live = true; fetch('/api/jewellery-stones?all=1', { cache: 'no-store' }).then(async r => {
    const b = await r.json().catch(() => ({})); if (!live) return;
    if (!r.ok) { setState('error'); setError(b.error ?? 'The gemstone posts could not be loaded.'); } else if (!b.staff) setState('signin'); else { setStones(b.stones); setState('ready'); }
  }).catch(() => { if (live) setState('error'); }); return () => { live = false; }; }, []);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(d => ({ ...d, [key]: value }));
  const toggle = (key: 'shapes' | 'uses', value: string) => setDraft(d => ({ ...d, [key]: d[key].includes(value) ? d[key].filter(v => v !== value) : [...d[key], value] }));
  const pickGemstone = (id: string) => setDraft(d => ({ ...d, gemstone: id, name: d.name || GALLERY_STONE_NAMES.find(g => g.id === id)?.name || '' }));

  async function send(body: unknown, method = 'POST', query = '') {
    setBusy(true); setError(''); setNotice('');
    try {
      const r = await fetch('/api/jewellery-stones' + query, { method, headers: { 'Content-Type': 'application/json' }, body: method === 'DELETE' ? undefined : JSON.stringify(body) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(b.error ?? 'Not saved.');
      await reload(); refreshJewelleryStones(); return b;
    } catch (e) { setError(e instanceof Error ? e.message : 'Not saved.'); return null; }
    finally { setBusy(false); }
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    const b = await send({ ...draft, sizeFrom: numberOrNull(draft.sizeFrom), sizeTo: numberOrNull(draft.sizeTo), quantity: numberOrNull(draft.quantity) });
    if (b) { setNotice(draft.id ? 'Post updated.' : draft.visible ? 'Posted: customers can now choose this stone.' : 'Saved, hidden from customers.'); setDraft(EMPTY); }
  }

  if (state === 'loading') return <p className="text-sm text-white">Loading…</p>;
  if (state === 'signin') return <p className="text-sm text-white">Sign in as HOUSEofAMES staff to post gemstones. <Link href="/dashboard" className="underline">Staff dashboard</Link></p>;
  if (state === 'error') return <p role="alert" className="text-sm text-white">{error || 'The gemstone posts could not be loaded.'}</p>;

  return <div className="space-y-8 text-white" data-jewellery-stones-desk>
    <p className="text-sm">Post the gemstones the house has available to make jewellery with. Customers see each visible lot with stones left on the Gemstones tab, under “Available to set in your jewellery”, and can choose it when they make a piece theirs. The lot they choose goes into their made-to-order request.</p>

    <form onSubmit={save} className="space-y-4 rounded-2xl border border-white/15 p-4" data-stone-form>
      <h2 className="text-lg">{draft.id ? 'Edit this gemstone' : 'Post a gemstone'}</h2>
      <label className="block text-sm">Gemstone (as in the gallery)
        <select value={draft.gemstone} onChange={e => pickGemstone(e.target.value)} className={field} name="gemstone">
          <option value="">Not in the gallery (e.g. moissanite)</option>
          {GALLERY_STONE_NAMES.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select></label>
      <label className="block text-sm">Name customers see<input required maxLength={80} value={draft.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Colombian emerald" className={field} name="name" /></label>
      <label className="block text-sm">Colour<input maxLength={60} value={draft.colour} onChange={e => set('colour', e.target.value)} placeholder="e.g. vivid green" className={field} name="colour" /></label>
      <fieldset className="text-sm"><legend>Shapes on hand</legend>
        <div className="mt-1 flex flex-wrap gap-2">{STONE_SHAPES.map(s => <button key={s} type="button" aria-pressed={draft.shapes.includes(s)} onClick={() => toggle('shapes', s)} className="ames-pill min-h-10 rounded-full px-3 text-[12px]">{s}</button>)}</div>
      </fieldset>
      <div className="grid grid-cols-3 gap-3">
        <label className="block text-sm">Smallest<input type="number" min={0} step="0.01" inputMode="decimal" value={draft.sizeFrom} onChange={e => set('sizeFrom', e.target.value)} className={field} name="sizeFrom" /></label>
        <label className="block text-sm">Largest<input type="number" min={0} step="0.01" inputMode="decimal" value={draft.sizeTo} onChange={e => set('sizeTo', e.target.value)} className={field} name="sizeTo" /></label>
        <label className="block text-sm">Unit<select value={draft.unit} onChange={e => set('unit', e.target.value)} className={field} name="unit">{SIZE_UNITS.map(u => <option key={u} value={u}>{u === 'ct' ? 'carats' : 'mm'}</option>)}</select></label>
      </div>
      <label className="block text-sm">How many available<input type="number" min={0} step={1} inputMode="numeric" value={draft.quantity} onChange={e => set('quantity', e.target.value)} placeholder="Leave blank if not stated" className={field} name="quantity" /></label>
      <fieldset className="text-sm"><legend>Suits</legend>
        <div className="mt-1 flex flex-wrap gap-2">{STONE_USES.map(u => <button key={u} type="button" aria-pressed={draft.uses.includes(u)} onClick={() => toggle('uses', u)} className="ames-pill min-h-10 rounded-full px-3 text-[12px]">{u}</button>)}</div>
      </fieldset>
      <label className="block text-sm">Origin (optional)<input maxLength={80} value={draft.origin} onChange={e => set('origin', e.target.value)} placeholder="e.g. Colombia" className={field} name="origin" /></label>
      <label className="block text-sm">Note for customers (optional)<textarea maxLength={300} rows={2} value={draft.note} onChange={e => set('note', e.target.value)} placeholder="e.g. Matched pairs available for earrings" className={field} name="note" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.visible} onChange={e => set('visible', e.target.checked)} /> Show to customers</label>
      {error && <p role="alert" className="text-sm">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      <div className="flex flex-wrap gap-3">
        <button disabled={busy || !draft.name.trim() || !draft.shapes.length || !draft.uses.length} className="min-h-11 rounded-full px-5 text-sm font-medium shadow-lg disabled:opacity-40" style={solid}>{busy ? 'Saving…' : draft.id ? 'Save changes' : 'Post gemstone'}</button>
        {draft.id && <button type="button" className={button} onClick={() => setDraft(EMPTY)}>Cancel</button>}
      </div>
    </form>

    <section className="space-y-3" aria-label="Posted gemstones" data-stone-posts>
      <h2 className="text-lg">Posted gemstones · {stones.length}</h2>
      {!stones.length && <p className="text-sm">Nothing posted yet.</p>}
      {stones.map(s => {
        const shown = s.visible && (s.quantity === null || s.quantity > 0);
        return <article key={s.id} className="rounded-2xl border border-white/15 p-3 text-sm" data-stone-post={s.id}>
          <p>{lotLabel(s)}</p>
          <p className="text-xs text-white/75">{[s.uses.join(', '), s.origin && `Origin: ${s.origin}`, shown ? 'Shown to customers' : s.visible ? 'Hidden: none left' : 'Hidden', `Updated ${s.updatedAt.slice(0, 10)}`].filter(Boolean).join(' · ')}</p>
          {s.note && <p className="text-xs">{s.note}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy} onClick={() => { setDraft(toDraft(s)); setNotice(''); scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
            <button type="button" className={button} disabled={busy} onClick={() => send({ ...s, visible: !s.visible }).then(b => b && setNotice(s.visible ? 'Hidden from customers.' : 'Shown to customers.'))}>{s.visible ? 'Hide' : 'Show'}</button>
            <button type="button" className={button} disabled={busy} onClick={() => { if (confirm(`Remove ${s.name}? This cannot be undone.`)) send(null, 'DELETE', `?id=${s.id}`).then(b => b && setNotice('Removed.')); }}>Remove</button>
          </div>
        </article>;
      })}
    </section>
    <Link href="/dashboard" className="inline-block text-sm underline">Staff dashboard</Link>
  </div>;
}
