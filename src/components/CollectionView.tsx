'use client';
// A collection, laid out like every piece in the app: the set as one live 3D still life (stills when 3D cannot run),
// its name with the details folded away, and "Make it yours" for the whole set. In the sheet the customer chooses
// the metal, stones and accent colour for every piece at once, which design fills each place (or leaves a place
// out), and each piece's own choices. The price and quote row is the app's: the package price (pieces minus the
// house's set discount, from two pieces up) and one made-to-order request for the set as configured.
import { TRY_ON_ENABLED } from '@/lib/try-on';
import { canRun3D } from '../lib/webgl-support';
import { useDeviceLevel } from '../lib/device-level';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import PieceDetails from './PieceDetails';
import MakeItYours from './MakeItYours';
import HouseStonesNote from './HouseStonesNote';
import { HouseChoices } from './HouseChoices';
import { wornUrl } from '../lib/ar/jewel-dress';
import { designModel } from '../lib/design-live';
import { NAME_MAX, gemOfChoice, type CreationData } from '../lib/creation';
import CollectionScene, { wheelIsForThePage, type CaseRemote, type Handed } from './CollectionScene';
import HouseWordmark from './HouseWordmark';
import { chooseCaseColour, useCaseColour } from './CasePreference';
import { CASE_COLOUR_NAMES, CASE_COLOURS, SILK_CASE } from '../lib/boutique-stands';
import { useSilk } from './SilkPreference';
import SampleQuote from './SampleQuote';
import { DesignThumb } from './CustomDesigns';
import { useAtelierLanguage } from './AtelierLanguage';
import { CUSTOM_DESIGNS, designConfiguration, type CustomDesign } from '../lib/custom-designs';
import { SET_PLACES, applyShared, bundlePrice, packageRequest, pickedCodes, resolveSet, setOverride, sharedOptions, startingPicks,
  type Choice, type CollectionEntry, type Money, type Picks } from '../lib/collection-logic';

const FullSetTryOn = dynamic(() => import('./FullSetTryOn'), { ssr: false });

const PLACE_LABEL: Record<string, string> = { necklace: 'Necklace', earrings: 'Earrings', ring: 'Ring', bracelet: 'Bracelet', watch: 'Watch', accessory: 'Accessory' };
const SAME = '__set', MIXED = '__mixed', NONE = '__none';
const MIXED_LABEL: Record<string, string> = { metal: 'Mixed metals', stones: 'Mixed stones', accent: 'Mixed accents' };
// plain names for the choices every piece shares (Dec 2026 audit: "Stones" beside "Accent stones" read as the same thing)
const SHARED_LABEL: Record<string, string> = { metal: 'Metal', stones: 'Diamonds', accent: 'Colour stones' };
const SHARED_HINT: Record<string, string> = { stones: 'Natural diamonds, or moissanite: the same sparkle for less.', accent: 'A coloured stone among the small stones, or None to keep them white.' };
const PLACE_ONE: Record<string, string> = { necklace: 'necklace', earrings: 'earrings', ring: 'ring', bracelet: 'bracelet', watch: 'watch', accessory: 'accessory' };
const PLACE_ADD: Record<string, string> = { necklace: 'Add a necklace', earrings: 'Add earrings', ring: 'Add a ring', bracelet: 'Add a bracelet', watch: 'Add a watch', accessory: 'Add an accessory' };
const METAL_SHORT = (m: string) => m.replace(/^925 silver.*/, 'Silver').replace(/^18k /, '').replace(/^./, c => c.toUpperCase());
const bubble = { background: '#ffffff', color: '#0c3b2e' };

const money = (currency: string | null, amount: number | null) =>
  currency && amount !== null ? new Intl.NumberFormat('en-BW', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount) : '';

const noop = () => () => {};

/** catalogue: the designs the set can hold. A customer's own creation passes the Boutique pieces with the designs. */
export default function CollectionView({ entry, onClose, catalogue = CUSTOM_DESIGNS, onShare, onSave }: { entry: CollectionEntry; onClose?: () => void; catalogue?: CustomDesign[];
  /** a customer's own creation: share it as it stands now (pieces swapped in, stone chosen, its name and each piece's choices) */
  onShare?: (c: CreationData) => Promise<string>;
  /** a customer's own creation: keep it in My collections (returns the name it was saved under) */
  onSave?: (c: CreationData) => string }) {
  const { t } = useAtelierLanguage();
  const [picks, setPicks] = useState<Picks>(() => startingPicks(entry, catalogue));
  const designs = useMemo(() => pickedCodes(picks).map(code => catalogue.find(d => d.code === code)).filter((d): d is CustomDesign => !!d), [picks, catalogue]);
  const [state, setState] = useState<{ shared: Choice; overrides: Record<string, Choice> }>(() => ({ shared: { ...(entry.defaults ?? {}) }, overrides: { ...(entry.overrides ?? {}) } }));
  const [name, setName] = useState(entry.id === 'my-creation' && entry.name !== 'My creation' ? entry.name : '');
  const own = entry.id === 'my-creation';
  const [saveNote, setSaveNote] = useState('');
  const [sheet, setSheet] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [discount, setDiscount] = useState<number | null>(null), [staff, setStaff] = useState(false);
  const [prices, setPrices] = useState<Record<string, Money | null>>({});
  const [sceneFailed, setSceneFailed] = useState('');
  const webgl = useSyncExternalStore(noop, canRun3D, () => null);   // null until the browser has answered
  const [trySet, setTrySet] = useState(false);
  const [unclasped, setUnclasped] = useState(false);   // the set on its stands, or laid open in the tray (Dec 2026)
  const [live3d, setLive3d] = useState(false);           // the photograph, or the live scene ("Turn in 3D")
  // a set with no house photograph (the visitor's own, or one they changed) is photographed in the browser, light-traced
  const [traced, setTraced] = useState(false), [developed, setDeveloped] = useState<number | null>(null);
  // a drag, pinch or scroll on the photograph opens the live case, which takes the movement over once it has loaded
  const [sceneReady, setSceneReady] = useState(false), [handled, setHandled] = useState(false);
  const remote: CaseRemote = useRef(null), handed = useRef<Handed | null>(null);
  const [closer, setCloser] = useState<string | null>(null);   // the piece the visitor is looking closer at
  // the set exactly as it was photographed: the house's own picks and choices
  const [houseLook] = useState(() => {
    const d0 = pickedCodes(startingPicks(entry, catalogue)).map(code => catalogue.find(d => d.code === code)).filter((d): d is CustomDesign => !!d);
    return lookOf(d0, resolveSet(d0, { ...(entry.defaults ?? {}) }, { ...(entry.overrides ?? {}) }));
  });
  const caseChosen = useCaseColour(), silkNow = useSilk(), caseShown = caseChosen ?? SILK_CASE[silkNow] ?? 'Ruby';
  const [shareNote, setShareNote] = useState('');

  const shared = useMemo(() => sharedOptions(catalogue.filter(d => (SET_PLACES as readonly string[]).includes(d.category))), [catalogue]);
  const resolved = useMemo(() => resolveSet(designs, state.shared, state.overrides), [designs, state]);
  const configs = useMemo(() => Object.fromEntries(resolved.map(p => [p.code, designConfiguration(designs.find(d => d.code === p.code)!, p.choice)])), [resolved, designs]);

  // The jewellery is laid out in 3D; an accessory (the AMES watch roll, ten times a ring's size) is in the set, its
  // price and its quote, and shows in the strip of pieces, but not in the still life or the try-on.
  const worn = designs.filter(d => d.category !== 'accessory');
  // 3D when every piece has its model and the device runs WebGL; otherwise the stills
  const missing = worn.filter(d => !d.glb).map(d => d.code);
  const level = useDeviceLevel();   // what this phone is supported for (docs/supported-phones.md)
  const why = !worn.length ? 'Add a piece of jewellery to see your collection on the silk' : missing.length ? `3D models still to come: ${missing.join(', ')}` : webgl === false ? '3D is not available on this device' : level === 'photos' ? 'Shown in pictures on this phone' : sceneFailed;
  const view3d: 'pending' | 'on' | 'off' = why ? 'off' : webgl === null ? 'pending' : 'on';
  // The house's collections are photographed (scripts/blender/collection_photo.py, Dec 2026): the photograph leads, in the
  // case colour and the way (on stands or unclasped) the visitor chose; "Turn in 3D" opens the live scene. A set the
  // visitor has changed is shown live, as it now is. It also serves a device that cannot run 3D.
  const photo = !own && PHOTOGRAPHED.has(entry.id) && lookOf(designs, resolved) === houseLook && !trySet
    ? `/collections/photos/${entry.id}-${unclasped ? 'open' : 'stands'}-${caseShown.toLowerCase()}.webp?v=2` : null;   // v=2: the lid plain, the wordmark set over it
  const showPhoto = !!photo && (!live3d || view3d !== 'on');
  const staged = (showPhoto || view3d === 'on') && !trySet && worn.length > 0;
  // the house's set discount (owner setting, default 10 %)
  useEffect(() => {
    fetch('/api/collections/settings', { cache: 'no-store' }).then(r => r.json()).then(b => { setDiscount(b.discount); setStaff(!!b.staff); }).catch(() => setDiscount(10));
  }, []);
  // each piece's published price for its current configuration
  useEffect(() => {
    const abort = new AbortController();
    for (const p of resolved) {
      const qs = new URLSearchParams({ piece: p.code, setting: p.design.category, options: configs[p.code] });
      fetch('/api/configuration-price?' + qs, { signal: abort.signal, cache: 'no-store' }).then(r => r.json())
        .then(b => setPrices(v => ({ ...v, [p.code + '|' + configs[p.code]]: b.price ?? null }))).catch(() => {});
    }
    return () => abort.abort();
  }, [resolved, configs]);
  // tapping a piece opens the sheet at that piece
  useEffect(() => {
    if (!sheet || !focus) return;
    const id = requestAnimationFrame(() => {
      const row = document.querySelector<HTMLDetailsElement>(`[data-make-it-yours-sheet] [data-set-place="${focus}"]`);
      if (row) { row.open = true; row.scrollIntoView({ block: 'start' }); }
      setFocus(null);
    });
    return () => cancelAnimationFrame(id);
  }, [sheet, focus]);

  const price = bundlePrice(resolved.map(p => prices[p.code + '|' + configs[p.code]] ?? null), discount ?? 10);
  const request = packageRequest(entry.id === 'my-creation' && name.trim() ? { ...entry, name: name.trim() } : entry, resolved.map(p => ({ code: p.code, name: p.design.name, configuration: configs[p.code] })), price);
  const scenePieces = worn.filter(d => d.glb).map(d => {
    const r = resolved.find(p => p.code === d.code)!;
    // the piece as configured: its own variant model (a ring's cut, claws, pavé shoulders) where one was built
    return { code: d.code, category: d.category, glb: designModel(d, r.choice) ?? d.glb!, metal: r.choice.metal, accent: r.choice.accent ?? 'None', included: true, allStones: !!d.poster };
  });
  // the customer's own collection as it stands now: pieces, stone, metal, name, and each piece's own choices
  const current = (): CreationData => {
    const codes = pickedCodes(picks), choices = Object.fromEntries(Object.entries(state.overrides).filter(([code]) => codes.includes(code)));
    // a house collection is kept under its own name ("The AMES Suite, my version") unless the customer names it
    const called = name.trim() || (own ? '' : `${entry.name}, my version`);
    return { picks: codes, gem: gemOfChoice(state.shared.accent), ...(state.shared.metal ? { metal: state.shared.metal } : {}), ...(called ? { name: called } : {}), ...(Object.keys(choices).length ? { choices } : {}) };
  };
  const canTry = TRY_ON_ENABLED && worn.length > 0 && worn.every(d => d.glb);
  const customised = designs.length !== entry.pieces.length || designs.some(d => !entry.pieces.includes(d.code))
    || JSON.stringify(state.shared) !== JSON.stringify({ ...(entry.defaults ?? {}) }) || JSON.stringify(state.overrides) !== JSON.stringify({ ...(entry.overrides ?? {}) });
  const startOver = () => { setPicks(startingPicks(entry, catalogue)); setState({ shared: { ...(entry.defaults ?? {}) }, overrides: { ...(entry.overrides ?? {}) } }); };

  // the value a whole-set row shows: the choice every piece shares, or "Mixed" when pieces differ
  const setValue = (key: string) => {
    const values = [...new Set(resolved.filter(p => p.design.options.some(o => o.key === key)).map(p => p.choice[key]))];
    return values.length === 1 ? values[0] : values.length ? MIXED : (state.shared[key] ?? shared.find(o => o.key === key)!.choices[0]);
  };
  const summary = [
    ...shared.map(o => { const v = setValue(o.key); return v === MIXED ? MIXED_LABEL[o.key] : o.key === 'accent' && v !== 'None' ? `${v} accents` : v; }).filter(v => v !== 'None'),
    `${designs.length} ${t(designs.length === 1 ? 'piece' : 'pieces')}`,
  ].filter((v, i, all) => all.indexOf(v) === i).map(v => t(v)).join(' · ');
  const priceLine = !designs.length ? t('Choose at least one piece')
    : price.complete ? (price.discountPercent ? `${t('Collection price')} ${money(price.currency, price.total)} · ${t('you save')} ${money(price.currency, price.discount)}` : `${t('Price')} ${money(price.currency, price.total)}`)
    : price.discountPercent ? `${designs.length} ${t('pieces')} · ${price.discountPercent}% ${t('off together')}` : t('Add a second piece: two or more cost less together');

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pt-20" data-collection={entry.id}>
      <div className="ames-jewelry-stage relative mx-auto w-full shrink-0 px-4" style={{ maxWidth: 1040, height: 'clamp(320px, 70dvh, 980px)' }} data-try-on-host data-collection-stage>
        {onClose && <button type="button" onClick={onClose} aria-label="Back to Boutique" className="ames-pill absolute left-5 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M15 18l-6-6 6-6" /></svg></button>}
        {/* the photograph stays over the live case until that has loaded, so the stage is never empty */}
        {(showPhoto || (!!photo && view3d === 'on' && !sceneReady)) && <div className={showPhoto ? 'h-full' : 'absolute inset-x-4 inset-y-0 z-[4]'}>
          <CollectionPhoto src={photo!} spots={photo!.replace(/-[a-z]+\.webp(\?.*)?$/, '.json')} alt={t(`${entry.name}, photographed in its case`)} onFocus={setCloser} onMissing={() => { setLive3d(true); setSceneReady(true); }}
            remote={remote} handed={handed} onTurn={view3d === 'on' ? () => { if (!live3d) { setSceneReady(false); setLive3d(true); } } : undefined} />
        </div>}
        {showPhoto ? null
          : view3d === 'on'
          ? (trySet ? <div className="h-full" aria-hidden /> /* one scene at a time: the still life rests while the set is tried on */
            : <CollectionScene pieces={scenePieces} unclasped={unclasped} remote={remote} handed={handed} onReady={() => setSceneReady(true)} onHandled={() => setHandled(true)} onFocus={setCloser} onFallback={w => setSceneFailed(w || 'The 3D set could not load')}
                photograph={traced && !photo} onDeveloping={f => { setDeveloped(f); if (f === null) setTraced(false); }} />)
          : <div className="grid h-full grid-cols-2 gap-2" data-collection-stills>
              {worn.map(d => <div key={d.code} className="relative"><DesignThumb design={d} eager sizes="(min-width: 760px) 400px, 50vw" /></div>)}
            </div>}
        {staged && closer && <p className="pointer-events-none absolute bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-medium text-white sm:bottom-auto sm:top-4" style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)' }} data-closer-name>
          {t(catalogue.find(d => d.code === closer)?.name ?? '')}</p>}
        {staged && !closer && !(handled && !showPhoto) && <CollectionCover title={own ? (name.trim() || t('My collection')) : t(entry.name)}
          dek={t(entry.dek ?? (own ? 'Chosen by you, piece by piece. Precious because it is yours.' : entry.description))} credits={worn.map(d => t(d.name))} />}
        {staged && <CaseSwatches />}
        {staged && <button type="button" onClick={() => { setHandled(false); setUnclasped(u => !u); }} aria-pressed={unclasped}
          className="absolute right-[128px] top-[58px] z-10 min-h-9 rounded-full px-4 text-xs font-medium shadow-lg sm:right-6 sm:top-[60px] sm:min-h-10" style={bubble} data-unclasp-toggle>
          {unclasped ? t('Show on stands') : t('Unclasp')}</button>}
        {staged && photo && view3d === 'on' && <button type="button" onClick={() => { setSceneReady(false); setHandled(false); handed.current = live3d ? null : { yaw: 0, pitch: 0, zoom: 1 }; setLive3d(!live3d); }} aria-pressed={live3d}
          className="absolute right-6 top-[58px] z-10 min-h-9 rounded-full px-4 text-xs font-medium shadow-lg sm:top-[108px] sm:min-h-10" style={bubble} data-turn-3d>
          {live3d ? t('Photograph') : t('Turn in 3D')}</button>}
        {staged && !photo && view3d === 'on' && level === 'full' && <button type="button" onClick={() => setTraced(v => !v)} aria-pressed={traced}
          className="absolute right-6 top-[58px] z-10 min-h-9 rounded-full px-4 text-xs font-medium shadow-lg sm:top-[108px] sm:min-h-10" style={bubble} data-photograph-set>
          {traced ? t('Turn in 3D') : t('Photograph')}</button>}
        {staged && <div className="absolute bottom-6 right-6 z-10 flex gap-2 sm:bottom-auto sm:top-[156px]" data-case-zoom>
          {([['Zoom out', 1 / 1.35, 'M6 12h12'], ['Zoom in', 1.35, 'M6 12h12M12 6v12']] as const).map(([label, f, d]) =>
            <button key={label} type="button" aria-label={t(label)} onClick={() => { if (traced) setTraced(false); remote.current?.zoom(f); }} className="flex h-11 w-11 items-center justify-center rounded-full shadow-lg" style={bubble}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={d} /></svg></button>)}
        </div>}
        {staged && live3d && !sceneReady && photo && <p role="status" className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium text-white" style={{ background: 'rgba(0,0,0,0.45)' }} data-opening-3d>{t('Opening the case in 3D…')}</p>}
        {staged && traced && !photo && developed !== null && developed < 1 && <p role="status" className="pointer-events-none absolute bottom-16 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium text-white" style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)' }} data-developing>
          {developed === 0 ? t('Setting the lights…') : `${t('Developing the photograph')} ${Math.round(developed * 100)}%`}</p>}
        {canTry && view3d !== 'pending' && <button type="button" onClick={() => setTrySet(true)} className="absolute bottom-3 left-1/2 z-10 min-h-11 -translate-x-1/2 rounded-full px-6 text-sm font-medium shadow-lg" style={bubble} data-try-on-button>{t('Try on the set')}</button>}
      </div>
      {why && <p className="mx-auto mt-1 px-6 text-center text-[10px]" style={{ color: '#ffffff', maxWidth: 820 }} data-hero-fallback>{t(why)}</p>}

      <div className="ames-piece-info mx-auto w-full shrink-0 px-6 pb-8 pt-4" style={{ maxWidth: 720 }}>
        <PieceDetails
          eyebrow={<p style={{ fontSize: 11, color: '#ffffff', letterSpacing: '0.08em' }}>{t('Collection')} · {t('Made to order')}{customised && !own ? ` · ${t('changed by you')}` : ''}</p>}
          title={entry.id === 'my-creation' ? (name.trim() || t('My collection')) : t(entry.name)}
          always={<>
            {/* Make it yours first, under the name, so a phone shows it above the category bar (Dec 2026 audit); the set's pieces follow */}
            <MakeItYours summary={summary} open={sheet} onOpenChange={setSheet}>
              {/* 1 the pieces, by their pictures (Dec 2026 audit: swapping a design by its name alone was guesswork) */}
              <section className="pt-1" aria-label={t('Your pieces')} data-set-places>
                <p className="text-sm text-white">1 · {t('Your pieces')}</p>
                <p className="text-[11px] text-white/80">{t('Tap a piece to swap the design, take it out, or choose its size.')}</p>
                {SET_PLACES.filter(place => catalogue.some(d => d.category === place)).map(place => {   // a place shows when there is something to put there
                  const code = picks[place], options = catalogue.filter(d => d.category === place);
                  const piece = resolved.find(p => p.code === code), chosen = options.find(d => d.code === code);
                  return <details key={place} className="border-b border-white/15 text-sm" data-set-place={place}>
                    <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3">
                      <span className="block h-11 w-11 shrink-0 rounded-lg" style={{ background: 'rgba(0,0,0,0.2)' }}>{chosen && <DesignThumb design={chosen} metal={piece?.choice.metal} sizes="44px" />}</span>
                      <span className="min-w-0 flex-1"><span className="block text-[11px] text-white/75">{t(PLACE_LABEL[place])}</span>
                        <span className="block truncate">{chosen ? t(chosen.name) : `+ ${t(PLACE_ADD[place])}`}</span></span>
                      <span aria-hidden>⌄</span>
                    </summary>
                    <div className="pb-3">
                      <div role="group" aria-label={t(PLACE_LABEL[place])} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" data-set-options>
                        {[...options.map(d => [d.code, d.name] as const), [NONE, 'None'] as const].map(([id, label]) => {
                          const on = (code ?? NONE) === id, d = options.find(x => x.code === id);
                          return <button key={id} type="button" aria-pressed={on} aria-label={id === NONE ? `${t('No')} ${t(PLACE_ONE[place])}` : t(label)}
                            className="flex w-[84px] shrink-0 flex-col items-center rounded-xl p-1 text-center" style={{ border: on ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.2)', background: on ? 'rgba(255,255,255,0.1)' : 'transparent' }}
                            onClick={() => setPicks(p => ({ ...p, [place]: id === NONE ? null : id }))} data-set-option={id}>
                            <span className="flex h-16 w-full items-center justify-center">{d ? <DesignThumb design={d} metal={state.shared.metal} sizes="80px" /> : <span className="text-[22px] text-white/70" aria-hidden>∅</span>}</span>
                            <span className="mt-1 line-clamp-2 text-[10px] leading-tight">{id === NONE ? t('None') : t(label)}</span>
                          </button>;
                        })}
                      </div>
                      {piece && piece.design.options.some(o => !shared.some(sh => sh.key === o.key)) && <div className="mt-2 pl-3" style={{ borderLeft: '1px solid rgba(255,255,255,0.18)' }} data-piece-choices={piece.code}>
                        <p className="pt-1 text-[11px] text-white/80">{t('Size and details')}</p>
                        {piece.design.options.filter(o => !shared.some(sh => sh.key === o.key)).map(o =>
                          <HouseChoices key={o.key} label={o.label} value={piece.choice[o.key]} choices={Object.fromEntries(o.choices.map(c => [c, c]))}
                            onChange={v => setState(s => ({ ...s, overrides: setOverride(s.overrides, piece.code, o.key, v) }))} />)}
                      </div>}
                      {/* the metal or stones of this one piece, apart from the rest: rarely wanted, so folded away */}
                      {piece && piece.design.options.some(o => shared.some(sh => sh.key === o.key)) && <details className="mt-1 pl-3 text-[13px]" data-piece-own>
                        <summary className="min-h-10 cursor-pointer list-none py-2 text-[12px] underline">{t('A different metal or stone for this piece only')}</summary>
                        {piece.design.options.filter(o => shared.some(sh => sh.key === o.key)).map(o => {
                          const value = piece.overridden.includes(o.key) ? piece.choice[o.key] : SAME;
                          return <HouseChoices key={o.key} label={SHARED_LABEL[o.key] ?? o.label} value={value}
                            choices={{ [SAME]: `${t('Match the collection')} (${t(piece.choice[o.key])})`, ...Object.fromEntries(o.choices.map(c => [c, c])) }}
                            onChange={v => setState(s => ({ ...s, overrides: setOverride(s.overrides, piece.code, o.key, v === SAME ? undefined : v) }))} />;
                        })}
                      </details>}
                      {piece && piece.unavailable.length > 0 && <p className="pb-2 text-[11px]">{t('This piece is not made in your choice of')} {piece.unavailable.map(k => t((SHARED_LABEL[k] ?? k).toLowerCase())).join(', ')}; {t('it keeps its own')}.</p>}
                    </div>
                  </details>;
                })}
              </section>
              {/* 2 one metal and one choice of stones for every piece */}
              <section className="mt-5" aria-label={t('Metal and stones')} data-set-choices>
                <p className="text-sm text-white">2 · {t('Metal and stones')}</p>
                <p className="text-[11px] text-white/80">{t('Chosen once for every piece, so they match.')}</p>
                {shared.map(o => {
                  const value = setValue(o.key);
                  return <div key={o.key} data-set-choice={o.key}>
                    <HouseChoices label={SHARED_LABEL[o.key] ?? o.label} value={value}
                      choices={{ ...(value === MIXED ? { [MIXED]: 'Different on some pieces' } : {}), ...Object.fromEntries(o.choices.map(c => [c, c])) }}
                      onChange={v => { if (v !== MIXED) setState(s => applyShared(s.shared, s.overrides, o.key, v)); }} />
                    {SHARED_HINT[o.key] && <p className="-mt-1 pb-2 text-[11px] text-white/70">{t(SHARED_HINT[o.key])}</p>}
                  </div>;
                })}
              </section>
              <HouseStonesNote />
              {customised && <button type="button" className="ames-pill mt-4 min-h-10 rounded-full px-4 text-[12px]" onClick={startOver} data-set-start-over>{own ? t('Undo my changes') : `${t('Start again from')} ${t(entry.name)}`}</button>}
            </MakeItYours>
            {/* the pieces in the set, floating; tap one to make it yours */}
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="list" aria-label={t('Pieces in this collection')} data-set-strip>
              {designs.map(d => (
                <button key={d.code} type="button" role="listitem" onClick={() => { setFocus(d.category); setSheet(true); }}
                  className="flex w-[22%] min-w-[72px] shrink-0 flex-col items-center text-center" aria-label={`${t(d.name)}: ${t('make it yours')}`} data-set-piece={d.code}>
                  <span className="block h-20 w-full"><DesignThumb design={d} metal={resolved.find(p => p.code === d.code)?.choice.metal} sizes="96px" /></span>
                  <span className="mt-1 text-[11px] leading-tight text-white">{t(d.name)}</span>
                  <span className="text-[10px] leading-tight text-white/75" data-piece-metal>{t((c => c?.metal ? METAL_SHORT(c.metal) : c?.leather ?? c?.colour ?? '')(resolved.find(p => p.code === d.code)?.choice))}</span>
                </button>
              ))}
            </div>
            {(onShare || onSave) && <div className="mt-3" data-creation-own>
              <label className="block text-[11px] text-white/80" htmlFor="ames-collection-name">{own ? t('Name your collection') : t('Keep this collection: give it a name')}</label>
              <input id="ames-collection-name" value={name} maxLength={NAME_MAX} onChange={e => { setName(e.target.value); setSaveNote(''); }} placeholder={own ? t('My collection') : `${t(entry.name)}, ${t('my version')}`}
                className="mt-1 min-h-11 w-full rounded-full bg-black/25 px-4 text-sm text-white placeholder:text-white/50" style={{ border: '1px solid rgba(255,255,255,0.3)' }} data-collection-name />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {onSave && <button type="button" disabled={!designs.length} className="min-h-10 rounded-full px-4 text-[13px] font-medium disabled:opacity-40" style={bubble} data-collection-save
                  onClick={() => { const saved = onSave(current()); setSaveNote(`${t('Saved to My collections as')} “${saved}”`); }}>{t('Save to My collections')}</button>}
                {onShare && <button type="button" className="min-h-10 rounded-full px-4 text-[13px]" style={{ border: '1px solid rgba(255,255,255,0.4)', color: '#ffffff' }} data-creation-share
                  onClick={async () => { const r = await onShare(current()); setShareNote(r === 'copied' ? t('Link copied: send it to anyone') : r === 'shared' ? t('Shared') : r); }}>{t('Share')}</button>}
                <span className="text-[11px] text-white/80" role="status" aria-live="polite">{saveNote || shareNote}</span>
              </div>
            </div>}
            {designs.length > 0
              ? <div className="mt-3" data-package-price><SampleQuote key={request} heading={priceLine} configuration={request.slice(0, 2000)} stone={entry.name}
                  setting={(resolved.find(p => p.design.category === 'necklace') ?? resolved[0]).design.category} cut="" metal={setValue('metal') === MIXED ? 'Mixed' : setValue('metal')} subject={entry.id === 'my-creation' ? (name.trim() ? `${name.trim()} · ${t('own collection')}` : t('Own collection')) : `${t(entry.name).replace(/^The /, "")} ${t("set")}`} /></div>
              : <p className="mt-3 border-t border-white/15 py-3 text-sm text-white" data-package-price>{t('Choose at least one piece to ask for your price.')}</p>}
          </>}>
          <p className="mt-3 text-sm" style={{ color: '#ffffff' }}>{t(entry.description)}</p>
          <p className="mt-2 text-xs" style={{ color: '#ffffff' }}>
            {price.complete
              ? (price.discountPercent ? `${t('Bought separately')} ${money(price.currency, price.subtotal)}. ${t('Together')} ${money(price.currency, price.total)} (${price.discountPercent}% ${t('off')}).` : t('Add a second piece: two or more cost less together.'))
              : `${price.discountPercent ? `${price.discountPercent}% ${t('off the pieces together')}. ` : `${t('Two or more pieces cost less together.')} `}${t('Each piece is made to order for you. Ask for your price and we send it to you.')}`}
          </p>
          {TRY_ON_ENABLED && <p className="mt-2 text-xs" style={{ color: '#ffffff' }}>{t('Try on the set: earrings and necklace on your 3D portrait, the watch or bracelet on your 3D hand, together.')}</p>}
          {staff && <StaffDiscount value={discount ?? 10} onSaved={setDiscount} />}
        </PieceDetails>
      </div>

      {trySet && <FullSetTryOn title={entry.name} onClose={() => setTrySet(false)}
        pieces={worn.map(d => ({ code: d.code, name: d.name, category: d.category,
          // worn as chosen: the set's metal and stone (every stone of a Boutique piece, the accents of a design)
          glb: wornUrl(scenePieces.find(p => p.code === d.code)?.glb ?? d.glb!, { metal: scenePieces.find(p => p.code === d.code)?.metal, stone: scenePieces.find(p => p.code === d.code)?.accent, all: !!d.poster }), detachable: d.convertible?.parts.detachable, wearLabels: d.convertible?.stateLabels }))} />}
    </div>
  );
}

function StaffDiscount({ value, onSaved }: { value: number; onSaved: (v: number) => void }) {
  const [v, setV] = useState(String(value)), [status, setStatus] = useState('');
  return (
    <form className="mt-3 flex flex-wrap items-end gap-2 text-xs" style={{ color: '#ffffff' }} onSubmit={async e => {
      e.preventDefault();
      try { const r = await fetch('/api/collections/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ discount: Number(v) }) });
        const b = await r.json(); if (!r.ok) throw Error(b.error ?? 'Not saved'); onSaved(b.discount); setStatus('Saved for every collection'); }
      catch (err) { setStatus(err instanceof Error ? err.message : 'Not saved'); }
    }}>
      <label>Staff · set discount (%) <input type="number" min={1} max={50} step={0.5} value={v} onChange={e => setV(e.target.value)} className="ml-1 w-20 rounded bg-black/30 px-2 py-1" /></label>
      <button className="ames-pill rounded-full px-3 py-1">Save</button><span role="status">{status}</span>
    </form>
  );
}

/** The collection as a magazine page (Dec 2026, "a chosen collection precious to the heart"): the title
 *  set large over the still life, the dek in italics and the pieces credited by number, as a jewellery spread credits
 *  them, over a fine print grain so the scene reads as a photograph. It never takes a tap: the 3D below stays live. */
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E")`;
function CollectionCover({ title, dek, credits }: { title: string; dek: string; credits: string[] }) {
  const { t } = useAtelierLanguage();
  return (
    <div className="pointer-events-none absolute inset-x-4 inset-y-0 z-[5] overflow-hidden" aria-hidden data-collection-cover>
      <div className="absolute inset-0" style={{ backgroundImage: GRAIN, opacity: 0.07, mixBlendMode: 'overlay' }} />
      {/* phone: the type sits low under the set; wide screens: in the empty upper left, never over a piece */}
      <div className="absolute inset-x-0 bottom-0 h-2/5 sm:hidden" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.42), transparent)' }} />
      <div className="absolute inset-0 hidden sm:block" style={{ background: 'radial-gradient(ellipse 55% 50% at 0% 22%, rgba(0,0,0,0.3), transparent 70%), linear-gradient(to top, rgba(0,0,0,0.28), transparent 30%)' }} />
      {/* the house mark is the lid's own lining (boutique-stands), as in a photograph of a real case */}
      <div className="absolute bottom-6 left-5 right-5 text-white sm:bottom-auto sm:left-8 sm:right-auto sm:top-24" style={{ maxWidth: '30rem' }}>
        <p style={{ fontSize: 10, letterSpacing: '0.3em', opacity: 0.85 }}>{t('THE COLLECTION')}</p>
        <h2 className="mt-2 sm:max-w-[11ch]" style={{ fontSize: 'clamp(30px, 3.6vw, 40px)', lineHeight: 0.98, fontWeight: 300, letterSpacing: '-0.035em', textShadow: '0 2px 24px rgba(0,0,0,0.35)' }}>{title}</h2>
        <span className="mt-4 hidden h-px w-12 bg-white/60 sm:block" />
        <p className="mt-3" style={{ fontSize: 'clamp(13px, 1.4vw, 15px)', lineHeight: 1.5, fontStyle: 'italic', maxWidth: '28ch', opacity: 0.95 }}>{dek}</p>
      </div>
      <ol className="absolute bottom-8 right-8 hidden space-y-1 text-right text-white sm:block" style={{ fontSize: 11, letterSpacing: '0.04em' }}>
        {credits.map((c, i) => <li key={c + i}><span style={{ opacity: 0.7, marginRight: 10, fontVariantNumeric: 'tabular-nums' }}>{String(i + 1).padStart(2, '0')}</span>{c}</li>)}
      </ol>
    </div>
  );
}

/** The case's colour, chosen by the visitor (Dec 2026): a row of lacquer swatches at the top right of the stage. The
 *  case follows the silk until one is chosen; tapping the chosen one again hands it back to the silk. */
function CaseSwatches() {
  const { t } = useAtelierLanguage();
  const chosen = useCaseColour(), silk = useSilk(), shown = chosen ?? SILK_CASE[silk] ?? 'Ruby';
  return (
    <div className="absolute right-6 top-3 z-10 flex items-center gap-1.5 rounded-full px-2.5 py-1.5" role="radiogroup" aria-label={t('Case colour')}
      style={{ background: 'rgba(0,0,0,0.28)', backdropFilter: 'blur(8px)' }} data-case-colours>
      {CASE_COLOUR_NAMES.map(c => (
        <button key={c} type="button" role="radio" aria-checked={shown === c} aria-label={`${t('Case colour')}: ${t(c)}`} title={t(c)}
          onClick={() => chooseCaseColour(chosen === c ? null : c)} data-case-colour={c}
          className="flex h-8 w-8 items-center justify-center rounded-full" style={{ boxShadow: shown === c ? '0 0 0 2px #ffffff' : 'none' }}>
          <span className="block h-5 w-5 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.45), transparent 45%), ${CASE_COLOURS[c].swatch}`, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.35)' }} />
        </button>
      ))}
    </div>
  );
}

/** The house's collections that have photographs (public/collections/photos). */
const PHOTOGRAPHED = new Set(['the-house-suite', 'the-everyday-suite']);
/** What a set looks like: each worn piece, its model, metal and stones. */
function lookOf(designs: CustomDesign[], resolved: { code: string; choice: Record<string, string> }[]) {
  return designs.filter(d => d.category !== 'accessory' && d.glb).map(d => { const r = resolved.find(p => p.code === d.code);
    return r ? `${d.code}:${designModel(d, r.choice) ?? d.glb}:${r.choice.metal ?? ''}:${r.choice.accent ?? ''}` : d.code; }).join('|');
}

/** The collection's photograph, and looking closer: the piece under the mouse, or a finger moving over the photo or
 *  tapping it, fills the frame (its place in the photo measured when it was made: public/collections/photos/*.json);
 *  off every piece it eases back. Scrolling the page with a finger still works: only a sideways sweep or a tap looks. */
type Box = [number, number, number, number];
function CollectionPhoto({ src, spots, alt, onFocus, onMissing, onTurn, remote, handed }: { /** open the live case, when this device can: called at the first drag or zoom */ onTurn?: () => void; remote: CaseRemote; handed: { current: Handed | null }; src: string; spots: string; alt: string; onFocus: (code: string | null) => void; /** the photograph could not load: show the live scene */ onMissing: () => void }) {
  /** each piece's place in the photograph, and (close) the region its own sharp close-up covers, for the zoom */
  const [boxes, setBoxes] = useState<Record<string, { box: Box; close?: Box }>>({});
  const [sharp, setSharp] = useState<Record<string, boolean>>({});   // close-ups that have loaded
  const [zoom, setZoom] = useState<{ code: string; box: [number, number, number, number] } | null>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {   // the stage's size, for placing the photograph and its zoom
    const el = frame.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 })); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // on a tall phone the photograph sits a little high, clear of the title below; elsewhere centred
  const posY = size.h > size.w * 1.15 ? 0.36 : 0.5;
  useEffect(() => { let live = true; fetch(spots).then(r => (r.ok ? r.json() : {})).then(b => { if (live) setBoxes(b); }).catch(() => {}); return () => { live = false; }; }, [spots]);
  useEffect(() => { onFocus(zoom?.code ?? null); }, [zoom, onFocus]);
  const closeSrc = (code: string) => spots.replace(/\.json$/, `-close-${code}.webp`);
  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), side = Math.min(r.width, r.height);   // the square photo, contained
    const x = (e.clientX - r.left - (r.width - side) / 2) / side, y = (e.clientY - r.top - (r.height - side) * posY) / side;
    const hits = Object.entries(boxes).filter(([, v]) => x >= v.box[0] - 0.015 && x <= v.box[2] + 0.015 && y >= v.box[1] - 0.015 && y <= v.box[3] + 0.015)
      .sort((a, b) => (a[1].box[2] - a[1].box[0]) * (a[1].box[3] - a[1].box[1]) - (b[1].box[2] - b[1].box[0]) * (b[1].box[3] - b[1].box[1]));
    return hits[0] ? { code: hits[0][0], box: hits[0][1].box } : null;
  };
  // The visitor's own hand on the picture: it grows and leans with the finger at once, and (onTurn) the live case takes over.
  const [mine, setMine] = useState({ k: 1, x: 0, y: 0, lean: 0 });
  const grow = (f: number, cx?: number, cy?: number) => {
    const r = frame.current!.getBoundingClientRect(), px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top;
    setZoom(null);
    setMine(m => { const k = Math.min(3, Math.max(1, m.k * f)), q = k / m.k; return k === 1 ? { ...m, k, x: 0, y: 0 } : { ...m, k, x: px - (px - m.x) * q, y: py - (py - m.y) * q }; });
    if (onTurn) { const h = (handed.current ??= { yaw: 0, pitch: 0, zoom: 1 }); h.zoom = Math.min(3, Math.max(0.7, h.zoom * f)); onTurn(); }
  };
  const growNow = useRef(grow); useEffect(() => { growNow.current = grow; });
  useEffect(() => { const own = { turn: () => {}, zoom: (f: number) => growNow.current(f) }; remote.current = own; return () => { if (remote.current === own) remote.current = null; }; }, [remote]);
  const wholeNow = useRef(true); useEffect(() => { wholeNow.current = mine.k <= 1.01; }, [mine.k]);
  useEffect(() => {   // not a React handler: those cannot hold the page still
    const el = frame.current; if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && wheelIsForThePage(el, e.deltaY, wholeNow.current)) return;
      e.preventDefault(); growNow.current(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX, e.clientY);
    };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, []);
  const fingers = useRef(new Map<number, { x: number; y: number }>()), spread = useRef(0), began = useRef<{ x: number; y: number } | null>(null), dragged = useRef(false);
  const press = (e: React.PointerEvent<HTMLDivElement>) => {
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 1) { began.current = { x: e.clientX, y: e.clientY }; dragged.current = false; }
  };
  const drag = (e: React.PointerEvent<HTMLDivElement>): boolean => {
    const was = fingers.current.get(e.pointerId); if (!was || !began.current) return false;
    if (fingers.current.size === 2) {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...fingers.current.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (spread.current) grow(d / spread.current, (a.x + b.x) / 2, (a.y + b.y) / 2);
      spread.current = d; dragged.current = true; return true;
    }
    if (!dragged.current && Math.hypot(e.clientX - began.current.x, e.clientY - began.current.y) < 7) return true;
    if (!dragged.current) { dragged.current = true; setZoom(null); e.currentTarget.setPointerCapture(e.pointerId); }
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const dx = e.clientX - was.x, dy = e.clientY - was.y;
    if (onTurn) {
      const h = (handed.current ??= { yaw: 0, pitch: 0, zoom: 1 }); h.yaw += dx / size.w; h.pitch += dy / size.h; onTurn();
      setMine(m => ({ ...m, lean: Math.max(-16, Math.min(16, m.lean + (dx / size.w) * 60)) }));
    } else setMine(m => (m.k > 1 ? { ...m, x: Math.min(0, Math.max(size.w * (1 - m.k), m.x + dx)), y: Math.min(0, Math.max(size.h * (1 - m.k), m.y + dy)) } : m));
    return true;
  };
  const release = (e: React.PointerEvent<HTMLDivElement>) => { fingers.current.delete(e.pointerId); if (fingers.current.size < 2) spread.current = 0; if (!fingers.current.size) began.current = null; };
  const side = Math.min(size.w, size.h);
  let transform = 'translate(0px, 0px) scale(1)';
  if (zoom) {
    // as close as the picture stays sharp: the photograph alone to about 2x, a piece with its own close-up much nearer
    const near = !!boxes[zoom.code]?.close;
    const [x0, y0, x1, y1] = zoom.box, k = Math.min(near ? 4.2 : 2.2, (near ? 0.74 : 0.62) / Math.max(x1 - x0, y1 - y0, near ? 0.06 : 0.12));
    const cx = (size.w - side) / 2 + ((x0 + x1) / 2) * side, cy = (size.h - side) * posY + ((y0 + y1) / 2) * side;
    transform = `translate(${size.w / 2 - cx * k}px, ${size.h / 2 - cy * k}px) scale(${k})`;
  }
  return (
    <div ref={frame} className="relative h-full overflow-hidden" style={{ touchAction: 'pan-y' }} data-collection-photo
      onPointerDown={press} onPointerUp={release} onPointerCancel={release}
      onPointerMove={e => { if (drag(e) || mine.k > 1.01 || handed.current) return; if (e.pointerType === 'mouse') { const z = at(e); if ((z?.code ?? null) !== (zoom?.code ?? null)) setZoom(z); } }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') setZoom(null); }}
      onClick={e => { if (dragged.current || mine.k > 1.01) return; const z = at(e as unknown as React.PointerEvent<HTMLDivElement>); setZoom(zoom && (!z || z.code === zoom.code) ? null : z); }}>
      <div className="absolute inset-0" style={{ transform: `translate(${mine.x}px, ${mine.y}px) scale(${mine.k})`, transformOrigin: '0 0' }}>
      <div className="absolute inset-0" style={{ transform: `perspective(1400px) rotateY(${mine.lean}deg)`, transition: 'transform 90ms linear' }}>
      <div className="absolute inset-0" style={{ transform, transformOrigin: '0 0', transition: 'transform 520ms cubic-bezier(.2,.7,.2,1)', filter: 'drop-shadow(0 24px 40px rgba(0,0,0,0.25))' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed photograph, sized by its stage */}
        <img src={src} alt={alt} draggable={false} onError={onMissing} className="h-full w-full select-none object-contain" style={{ objectPosition: `50% ${posY * 100}%` }} />
        {/* the app's own wordmark on the lid's satin, in the app's own fonts */}
        <span className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 opacity-95" data-lid-wordmark style={{ left: size.w / 2, top: (size.h - side) * posY + side * 0.213, textIndent: '0.34em' }}>
          <HouseWordmark size={side * 0.036} tone="light" /></span>
        {/* the piece's own close-up, rendered from the same camera, laid exactly over it while it is looked at */}
        {zoom && boxes[zoom.code]?.close && (() => {
          const [c0, c1, c2, c3] = boxes[zoom.code].close!, code = zoom.code;
          return (
            // eslint-disable-next-line @next/next/no-img-element -- a fixed close-up, placed over its photograph
            <img key={code} src={closeSrc(code)} alt="" aria-hidden draggable={false} data-close-up={code}
              onLoad={() => setSharp(v => ({ ...v, [code]: true }))} onError={() => setSharp(v => ({ ...v, [code]: false }))}
              className="pointer-events-none absolute select-none"
              style={{ left: (size.w - side) / 2 + c0 * side, top: (size.h - side) * posY + c1 * side, width: (c2 - c0) * side, height: (c3 - c1) * side,
                opacity: sharp[code] ? 1 : 0, transition: 'opacity 380ms ease 200ms' }} />
          );
        })()}
      </div></div></div>
    </div>
  );
}
