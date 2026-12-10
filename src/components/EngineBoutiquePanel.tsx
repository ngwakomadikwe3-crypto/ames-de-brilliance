"use client";

import {FollowJeweller} from './JewellerFavourites';
import { useEffect, useRef, useState } from 'react';
import {useCollectionStyles} from './CollectionStyles';
import ConfigurationPrice from './ConfigurationPrice';
import SampleQuote from './SampleQuote';
import {DiamondControls,designSummary,useDiamondDesign} from './DiamondDesign';
import {useAtelierLanguage} from './AtelierLanguage';
import FittingHand from './FittingHand';
import SizeGuide from './SizeGuide';
import {SizeChoices,useSizes} from './SizeChoices';
import MakeItYours from './MakeItYours';
import ModelViewer from './ModelViewer';
import PieceDetails from './PieceDetails';

import housePieces from '../lib/boutique-house-pieces.json';
import PurchaseActions from './PurchaseActions';
import { SavePiece } from './PieceAccountActions';
import { loadPublishedBoutiqueContent, originLabel, stockLabel } from '@/lib/catalogue-content';
import WatchMovement from './WatchMovement';
import EngineJewelryViewer from './EngineJewelryViewer';
import { DesignDetail, DesignTile } from './CustomDesigns';
import { CUSTOM_DESIGNS, designsInCategory, type CustomDesign } from '../lib/custom-designs';
import CollectionView from './CollectionView';
import CollectionCard from './CollectionCard';
import CreationCarousel, { type Creation } from './CreationCarousel';
import { creationCatalogue, creationEntry, creationLink, readCreation } from '../lib/creation';
import { activeCollections } from '../lib/collections';
import type { CollectionEntry } from '../lib/collection-logic';

import { showCustomerJewelry, hasUnfinishedJewelryImages, AMES_STUDIO_PIECES, studioCameraPreset } from '../lib/customer-jewelry-display';
/** AMES pieces and converter-made jeweller listings use the studio diamond viewer. */
const studioPiece = (piece: { assetId: string; listing?: { studio?: boolean } }) => AMES_STUDIO_PIECES.has(piece.assetId) || !!piece.listing?.studio;
import { BOUTIQUE_CATEGORIES, boutiqueCategories, boutiqueByCategory, boutiqueGroups, boutiquePrice, type BoutiqueCategory, type BoutiquePiece } from '../lib/ames-boutique-content';

// A finger on a tile (or a pointer over it) starts the piece's 3D model downloading before it is opened.
const warmed = new Set<string>();
function warmModel(url?: string) { if (!url || warmed.has(url)) return; warmed.add(url); fetch(url).catch(() => warmed.delete(url)); }

function PieceTile({ piece, single, onOpen }: { piece: BoutiquePiece; single: boolean; onOpen: () => void }) {
  const {t}=useAtelierLanguage();
  const price = boutiquePrice(piece.price);
  return (
    <button type="button" onClick={onOpen} onPointerDown={() => warmModel(piece.interactiveGlb)} onPointerEnter={() => warmModel(piece.interactiveGlb)} data-boutique-tile={piece.assetId} aria-label={`Open ${piece.name}`}
      className="ames-piece-tile text-center flex flex-col min-h-0" style={{ width: '100%', maxWidth: single ? 480 : undefined, justifySelf: single ? 'center' : undefined, alignSelf: 'start', gridColumn: single ? '1 / -1' : undefined, gridRow: single ? '1 / -1' : undefined }}>
      <div className="ames-piece-image w-full flex items-center justify-center overflow-hidden">
        <img src={['demo-pave-solitaire','ames-pear-drop-earrings','ames-tennis-bracelet'].includes(piece.assetId)
          ? '/ames-engine/'+piece.assetId+'/web/'+(piece.assetId==='ames-tennis-bracelet'?'poster-tile.webp':'poster-v2.webp') : piece.thumbnail || piece.heroImage}
          alt={piece.name} className="h-full w-full object-contain" style={{objectFit:'contain',objectViewBox:'inset(0)',objectPosition:'center bottom'}} />
        <style>{`.ames-piece-tile .ames-piece-image,.ames-piece-tile .ames-object-display{background:transparent!important;box-shadow:none!important;border:none!important}.ames-piece-tile .ames-piece-image::before,.ames-piece-tile .ames-piece-image::after,.ames-piece-tile .ames-object-display::before,.ames-piece-tile .ames-object-display::after{content:none!important}`}</style>
      </div>
      <div className="pt-1 px-0.5 flex flex-col items-center gap-1">
        <div className="min-w-0">
          <p className="ames-piece-name" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 22, color: '#ffffff' }}>{t(piece.name)}</p>
          {piece.assetId === 'dev-test-earring-001' && <p className="text-[10px] text-white">Yellow-gold material preview</p>}
        </div>
        {piece.listing && <span className="text-[10px] text-white">Made in: {originLabel(piece.listing.madeIn.country, piece.listing.madeIn.verified)}</span>}
        {price && <span className="shrink-0" style={{ fontSize: 11, color: '#ffffff' }}>{price}</span>}
        {!price && piece.inquiryState && <span className="shrink-0" style={{ fontSize: 11, color: '#ffffff' }}>{piece.inquiryState}</span>}
      </div>
    </button>
  );
}

function PieceDetail({ piece, onClose, onAskSame }: { piece: BoutiquePiece; onClose: () => void; onAskSame: () => void }) {
  const collection=useCollectionStyles(piece.assetId);
  const ring = piece.assetId === 'demo-pave-solitaire';
  const customizable = ring || ['ames-iced-watch','ames-pear-drop-earrings','ames-pear-fringe-necklace','ames-tennis-bracelet'].includes(piece.assetId);
  const design = useDiamondDesign(piece.interactiveGlb, ring, piece.assetId === "ames-pear-fringe-necklace");
  const {t}=useAtelierLanguage();
  const sizes = useSizes(piece.category ?? '', ring);
  const price = boutiquePrice(piece.price);
  const options=collection.active?collection.configuration:[design.metal,design.colour||'Original stones',(ring||piece.category==='necklace')&&design.cut,piece.category==='watch'&&design.shape,piece.category==='watch'&&design.strap,piece.category==='watch'&&design.strap==='leather'&&design.leather,!collection.active&&design.colour&&design.mixed&&'Colour on feature stones, with diamonds',sizes.configuration].filter(Boolean).join(' · ');
  const hasOptions=!piece.listing&&(customizable||collection.active);
  const knownSpecs = Object.entries(piece.essentialSpecs).filter(([key, value]) => !['physicalScaleConfirmed', 'unitMeaning', 'manufacturingReady'].includes(key) && value !== null && value !== undefined && value !== 'unknown');
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain pt-20" data-boutique-detail={piece.assetId}>
      <div className="ames-jewelry-stage relative shrink-0 mx-auto w-full" style={{ maxWidth: 1040, height: 'clamp(320px, 70dvh, 980px)' }}>
        <button type="button" onClick={onClose} aria-label="Back to Boutique" className="ames-pill absolute top-3 left-5 z-10 flex items-center justify-center w-11 h-11 rounded-full">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <FittingHand category={piece.category??""} title={collection.title||piece.name} model={(collection.active?collection.src:design.src)||""}>{collection.active ? (collection.src ? <EngineJewelryViewer key={collection.src} src={collection.src} alt={collection.style} autoLoad turntableEnabled opticsProfile="mounted-gem-studio" cameraPreset={piece.category==="ring"?"three_quarter":"front"}/> : <p role="status">{collection.error?"Style preview unavailable":"Preparing your style…"}</p>) : customizable && !design.src ? <p role="status" className="p-8 text-center">{design.error ? "Colour preview unavailable. Choose Original to restore the design." : "Preparing your design…"}</p> : piece.listing || piece.assetId === 'demo-pave-solitaire' || piece.assetId === 'dev-test-candidate-ring' || AMES_STUDIO_PIECES.has(piece.assetId) ? <EngineJewelryViewer src={design.src} poster={piece.assetId === "ames-iced-watch" || design.metal !== "silver" || design.colour || design.cut !== "Original" ? undefined : piece.poster} alt={piece.name} cameraPreset={studioPiece(piece) ? studioCameraPreset(piece.category) : 'three_quarter'} zoom={piece.assetId === 'demo-pave-solitaire' || studioPiece(piece) ? 1 : 0.78} autoLoad opticsProfile={piece.assetId === 'demo-pave-solitaire' || studioPiece(piece) ? 'mounted-gem-studio' : 'soft-studio'} turntableEnabled style={{ width: '100%', height: '100%' }} /> :
          <ModelViewer key={piece.interactiveGlb} src={piece.interactiveGlb} poster={hasUnfinishedJewelryImages(piece.assetId) ? undefined : piece.poster} alt={piece.name}
            autoRotate cameraControls ar={false} jewelryPresentation metalPreview={piece.assetId === 'dev-test-earring-001' ? 'yellow-gold' : undefined} cameraOrbit={piece.category === 'ring' ? '35deg 40deg 105%' : '35deg 75deg 105%'}
            fallbackTitle={piece.name} fallbackSubtitle="3D preview unavailable" style={{ width: '100%', height: '100%' }} />}</FittingHand>
      </div>
      <div className="ames-piece-info shrink-0 px-6 pb-7 pt-3 mx-auto w-full" style={{ maxWidth: 620 }}>
        <PieceDetails title={collection.title||t(piece.name)}>
        {piece.category==='watch' && <WatchMovement/>}
        {/* The piece's choices live in one "Make it yours" sheet; the page keeps a one-line summary and the
            price/quote row. Staff review notes (approval pending, unverified scale) are not shown to customers. */}
        {hasOptions ? <MakeItYours summary={[collection.active?collection.configuration:designSummary(design,{ring,watch:piece.assetId==='ames-iced-watch',necklace:piece.assetId==='ames-pear-fringe-necklace'}),sizes.configuration].filter(Boolean).join(' · ')}>
          {collection.controls}
          {customizable && !collection.active && <DiamondControls design={design} necklace={piece.assetId === "ames-pear-fringe-necklace"} ring={ring} watch={piece.assetId === "ames-iced-watch"}/>}
          <SizeChoices sizes={sizes}/>
          {["ring","bracelet","watch"].includes(piece.category) && <SizeGuide category={piece.category} model={collection.active?collection.src:design.src} wrist={piece.category !== "ring"}/>}
        </MakeItYours> : ["ring","bracelet","watch"].includes(piece.category) && <SizeGuide category={piece.category} model={collection.active?collection.src:design.src} wrist={piece.category !== "ring"}/>}
        {piece.assetId === 'dev-test-earring-001' && <p className="mt-2 text-xs text-white">Yellow-gold material preview · finish unverified</p>}
          {hasOptions && <ConfigurationPrice key={piece.assetId+options} piece={piece.assetId} setting={piece.category} options={options}>{line => <SampleQuote key={options} heading={line} configuration={options} subject={collection.title||undefined} stone={piece.name} setting={piece.category} cut={collection.active?'':design.cut} metal={collection.active?collection.metal:design.metal}/>}</ConfigurationPrice>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3" style={{ fontSize: 11, color: '#ffffff' }}>
          {/* Measurements only once the physical scale is confirmed. */}
          {piece.essentialSpecs.physicalScaleConfirmed !== false && knownSpecs.map(([key, value]) => <span key={key}>{key.replace(/([A-Z])/g, ' $1')}: {String(value)}</span>)}
        </div>
        {piece.listing && <div className="mt-3 space-y-2 text-xs text-white"><p>By {piece.listing.storefrontUrl ? <a href={piece.listing.storefrontUrl} className="underline">{piece.listing.businessName}</a> : piece.listing.businessName}</p><p>{piece.listing.description}</p><p>Made in: {originLabel(piece.listing.madeIn.country, piece.listing.madeIn.verified)}</p>{piece.listing.gemstones.map((g, i) => <p key={i}>{g.name} origin: {originLabel(g.origin, g.verified)}</p>)}<a href={`/jewellery/${piece.listing.id}`} className="underline">Full listing</a></div>}
        {!hasOptions && price && <p style={{ marginTop: 12, fontSize: 14, color: '#ffffff' }}>{price}</p>}
        {!price && piece.inquiryState && <p style={{ marginTop: 12, fontSize: 12, color: '#ffffff' }}>{piece.inquiryState}</p>}
        {piece.listing && stockLabel(piece.listing.stock) && <p data-stock style={{ marginTop: 4, fontSize: 12, color: piece.listing.stock === 0 ? '#f3c9c0' : '#ffffff' }}>{stockLabel(piece.listing.stock)}</p>}
        {piece.availabilityState && <p style={{ marginTop: 4, fontSize: 11, color: '#ffffff' }}>{piece.availabilityState}</p>}
        <div className="mt-4 space-y-3">{piece.listing?.price && piece.listing.stock !== 0 && <PurchaseActions assetId={piece.assetId} />}{piece.listing&&<FollowJeweller target={'listing:'+piece.listing.id}/>}</div>
        {/* Save, comments and SAME together in one row instead of scattered links and pills. */}
        <div className="mt-5 flex flex-wrap items-center gap-2" data-piece-actions><SavePiece assetId={piece.assetId} /><button type="button" onClick={onAskSame} className="ames-pill inline-flex items-center min-h-11 rounded-full px-5 text-[12px]">Ask SAME</button></div>
        </PieceDetails>
      </div>
    </div>
  );
}

export default function EngineBoutiquePanel({ highlightAssetId, onAskSame, onAskDesign }: { highlightAssetId: string | null; onAskSame: (piece: BoutiquePiece) => void; onAskDesign?: (design: { code: string; name: string }) => void }) {
  const {t}=useAtelierLanguage();
  const [pieces, setPieces] = useState<BoutiquePiece[]>(() => (housePieces as BoutiquePiece[]).filter(piece => showCustomerJewelry(piece.assetId)));
  const [category, setCategory] = useState<BoutiqueCategory>('ring');
  const [selected, setSelected] = useState<BoutiquePiece | null>(null);
  const [design, setDesign] = useState<CustomDesign | null>(null);
  const [collection, setCollection] = useState<CollectionEntry | null>(null);
  // the customer's own collection, kept while they open it and come back to change it
  const [creation, setCreationState] = useState<Creation>({ picks: [], gem: 'Diamond' });
  // kept on this device between visits
  const setCreation = (c: Creation) => { setCreationState(c); try { localStorage.setItem('ames-creation', '?' + new URLSearchParams({ creation: c.picks.join(','), stone: c.gem, ...(c.metal ? { metal: c.metal } : {}) }).toString()); } catch {} };
  // a shared link (/app?creation=…) opens that creation; otherwise the last one on this device comes back
  useEffect(() => {
    const catalogue = creationCatalogue(housePieces as BoutiquePiece[], CUSTOM_DESIGNS);
    const shared = readCreation(location.search, catalogue);
    let saved: Creation | null = null; try { saved = readCreation(localStorage.getItem('ames-creation') ?? '', catalogue); } catch {}
    // a link straight to a category (/app?category=watch), as the house landing page uses
    const asked = new URLSearchParams(location.search).get('category');
    if (!shared && asked && BOUTIQUE_CATEGORIES.some(c => c.key === asked)) queueMicrotask(() => setCategory(asked));
    const start = shared ?? saved; if (!start) return;
    queueMicrotask(() => {
      setCreationState(start);
      if (shared && shared.picks.length) { setCategory('collections'); setCollection(creationEntry(shared.picks, catalogue, shared.gem, shared.metal)); }
    });
  }, []);
  // share: the phone's share sheet where there is one, else the link copied
  const shareCreation = async (c: Creation) => {
    const url = creationLink(location.origin, c.picks, c.gem, c.metal), text = t('My jewellery creation at the House of AMES');
    try { if (navigator.share) { await navigator.share({ title: text, text, url }); return 'shared'; } } catch (e) { if ((e as Error).name === 'AbortError') return ''; }
    try { await navigator.clipboard.writeText(url); return 'copied'; } catch { return url; }
  };
  const [catalogueError, setCatalogueError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    loadPublishedBoutiqueContent().then(listings => {
      if (active) setPieces([...(housePieces as BoutiquePiece[]), ...listings].filter(piece => showCustomerJewelry(piece.assetId)));
    }).catch(e => { if (active) setCatalogueError(e.message); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const match = pieces.find(piece => piece.assetId === highlightAssetId);
    if (match) queueMicrotask(() => { setSelected(match); if (match.category) setCategory(match.category); });
  }, [highlightAssetId, pieces]);

  const filtered = boutiqueByCategory(pieces, category);
  const groups = boutiqueGroups(filtered);
  function changeCategory(next: BoutiqueCategory) {
    setCategory(next);
    setSelected(null); setDesign(null); setCollection(null);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }

  return (
    <div data-boutique-panel className="flex-1 min-h-0 flex flex-col" style={{ background: 'transparent' }}>
      {catalogueError && !pieces.length && <p role="status" className="px-5 pt-20 text-xs text-white">{catalogueError}</p>}
      {collection ? <CollectionView key={collection.id === 'my-creation' ? collection.id + collection.pieces.join() + collection.defaults?.accent : collection.id} entry={collection} onClose={() => setCollection(null)}
        catalogue={collection.id === 'my-creation' ? creationCatalogue(pieces, CUSTOM_DESIGNS) : undefined}
        onShare={collection.id === 'my-creation' ? (picks, gem, metal) => { setCreation({ picks, gem, metal }); return shareCreation({ picks, gem, metal }); } : undefined} /> : design ? <DesignDetail key={design.code} design={design} onClose={() => setDesign(null)} onAskSame={onAskDesign ? () => onAskDesign(design) : undefined} /> : selected && showCustomerJewelry(selected.assetId) ? <PieceDetail key={selected.assetId} piece={selected} onClose={() => setSelected(null)} onAskSame={() => onAskSame(selected)} /> : <>
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain" style={{ scrollbarWidth: 'none' }} data-featured-piece={groups.length === 1 && groups[0].length === 1 || undefined} data-featured-design={category !== 'collections' && groups.length === 0 && designsInCategory(category).length === 1 || undefined} data-boutique-scroll>
          {category === 'collections' && <section data-collections className="ames-compact-collection px-4 sm:px-8 mx-auto pt-4 pb-6" style={{ maxWidth: 980 }}>
            <CreationCarousel catalogue={creationCatalogue(pieces, CUSTOM_DESIGNS)} creation={creation} onChange={setCreation} onShare={() => shareCreation(creation)}
              onCreate={() => setCollection(creationEntry(creation.picks, creationCatalogue(pieces, CUSTOM_DESIGNS), creation.gem, creation.metal))} />
            <h3 className="mb-3 mt-6 text-center" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 15, color: '#ffffff' }}>{t('Or begin with a house collection')}</h3>
            <div className="grid gap-4 sm:grid-cols-2">{activeCollections().map(c => <CollectionCard key={c.id} entry={c} onOpen={() => setCollection(c)} />)}</div>
          </section>}
          {category !== 'collections' && groups.length === 0 && designsInCategory(category).length === 0 && <div className="h-full flex items-center justify-center px-8 text-center" style={{ color: '#ffffff', fontSize: 13 }}>No pieces in this category yet.</div>}
          {groups.map((group, index) => <section key={`${category}-${index}`} data-boutique-group={index}
            className="ames-compact-collection px-4 sm:px-8 mx-auto"
            style={{ maxWidth: 760 }}>
            <div className="grid grid-cols-1 items-start gap-y-6" data-one-per-row>
            {group.map(piece => <PieceTile key={piece.assetId} piece={piece} single onOpen={() => setSelected(piece)} />)}
            </div>
          </section>)}
          {designsInCategory(category).length > 0 && <section data-custom-designs={category} className="ames-compact-collection px-4 sm:px-8 mx-auto pt-4 pb-6" style={{ maxWidth: 760 }}>
            <h3 className="mb-2 text-center" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 15, color: '#ffffff' }}>{t('Made to order')}</h3>
            <div className="grid grid-cols-1 justify-items-center items-start gap-y-6" data-one-per-row>
              {designsInCategory(category).map(d => <DesignTile key={d.code} design={d} onOpen={() => setDesign(d)} />)}
            </div>
          </section>}
        </div>
      </>}
      {/* The categories stay at hand while a piece is open: tapping one goes straight there, no back button needed. */}
      <nav className="shrink-0 flex items-center justify-start sm:justify-center gap-4 sm:gap-7 px-3 overflow-x-auto" style={{ minHeight: 52, borderTop: '1px solid rgba(238,247,244,0.12)', scrollbarWidth: 'none' }} aria-label="Boutique categories">
        {boutiqueCategories(pieces).map(item => <button key={item.key} type="button" onClick={() => changeCategory(item.key)} aria-current={category === item.key ? 'page' : undefined}
          className="shrink-0" style={{ fontFamily: "var(--font-satoshi)", lineHeight: 1.4, borderBottom: category === item.key ? '1px solid rgba(238,247,244,0.7)' : '1px solid transparent', paddingBottom: 1 }}>{t(item.label)}</button>)}
      </nav>
    </div>
  );
}
