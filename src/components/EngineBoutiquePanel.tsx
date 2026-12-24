"use client";

import { DIAL_FACES } from '../lib/dial-faces';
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
import { DesignDetail, designTile } from './CustomDesigns';
import { WishHeart, WishlistNews, WishlistView, useWishlist, useWishlistPriceWatch } from './Wishlist';
import ShareLook from './ShareLook';
import { DropHint } from './HouseMoments';
import EngravingField from './EngravingField';
import { ENGRAVABLE, withEngraving, type Engraving } from '../lib/engraving';
import { readChoice, readPieceChoice, wishLink, type WishItem } from '../lib/wishlist';
import AccessoryFeed, { FromPrice, WornPicture } from './AccessoryFeed';
import { useSendHearts } from './useHearts';
import { STORIES } from '../lib/accessory-story';
import { TASTE_KEY, readTaste } from '../lib/taste';
import { ACCESSORY_SHELVES, CUSTOM_DESIGNS, WEARERS, designsFor, designsForWearer, designsInCategory, type CustomDesign, type Wearer } from '../lib/custom-designs';
import CollectionView from './CollectionView';
import CollectionCard from './CollectionCard';
import CreationCarousel, { type Creation } from './CreationCarousel';
import { creationCatalogue, creationEntry, creationLink, readCreation, readSaved, removeCollection, saveCollection, type CreationData, type SavedCollection } from '../lib/creation';
import { activeCollections } from '../lib/collections';
import type { CollectionEntry } from '../lib/collection-logic';

import { showCustomerJewelry, hasUnfinishedJewelryImages, AMES_STUDIO_PIECES, studioCameraPreset } from '../lib/customer-jewelry-display';
/** AMES pieces and converter-made jeweller listings use the studio diamond viewer. */
const studioPiece = (piece: { assetId: string; listing?: { studio?: boolean } }) => AMES_STUDIO_PIECES.has(piece.assetId) || !!piece.listing?.studio;
import { BOUTIQUE_CATEGORIES, categoryKey, boutiqueCategories, boutiqueByCategory, boutiqueGroups, boutiquePrice, type BoutiqueCategory, type BoutiquePiece } from '../lib/ames-boutique-content';

// A finger on a tile (or a pointer over it) starts the piece's 3D model downloading before it is opened.
const warmed = new Set<string>();
function warmModel(url?: string) { if (!url || warmed.has(url)) return; warmed.add(url); fetch(url).catch(() => warmed.delete(url)); }

function PieceTile({ piece, single, onOpen }: { piece: BoutiquePiece; single: boolean; onOpen: () => void }) {
  const {t}=useAtelierLanguage();
  const price = boutiquePrice(piece.price);
  return (
    <div className="relative" style={{ width: '100%', maxWidth: single ? 480 : undefined, justifySelf: single ? 'center' : undefined, alignSelf: 'start', gridColumn: single ? '1 / -1' : undefined, gridRow: single ? '1 / -1' : undefined }}>
    <button type="button" onClick={onOpen} onPointerDown={() => warmModel(piece.interactiveGlb)} onPointerEnter={() => warmModel(piece.interactiveGlb)} data-boutique-tile={piece.assetId} aria-label={`Open ${piece.name}`}
      className="ames-piece-tile text-center flex flex-col min-h-0 w-full">
      <div className="ames-piece-image w-full flex items-center justify-center overflow-hidden">
        <img src={piece.thumbnail || piece.heroImage}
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
    <span className="absolute right-2 top-2 z-10"><WishHeart size="tile" whole kind="piece" code={piece.assetId} name={piece.name} image={piece.thumbnail || piece.heroImage || piece.poster} setting={piece.category ?? ''} /></span>
    </div>
  );
}

function PieceDetail({ piece, onClose, onAskSame, initialChoice }: { piece: BoutiquePiece; onClose: () => void; onAskSame: () => void;
  /** the choices it opens with: a wishlist version, a shared link, or SAME's suggestion in the chat */ initialChoice?: Record<string, string> }) {
  const collection=useCollectionStyles(piece.assetId);
  const ring = piece.assetId === 'demo-pave-solitaire';
  const customizable = ring || ['ames-iced-watch','ames-pear-drop-earrings','ames-pear-fringe-necklace','ames-tennis-bracelet'].includes(piece.assetId);
  const design = useDiamondDesign(piece.interactiveGlb, ring, piece.assetId === "ames-pear-fringe-necklace", initialChoice);
  const {t}=useAtelierLanguage();
  const sizes = useSizes(piece.category ?? '', ring, initialChoice);
  const metalName = ({ silver: '925 silver', gold: '18k yellow gold', 'rose-gold': '18k rose gold', 'white-gold': '18k white gold', palladium: 'Platinum' } as Record<string, string>)[design.metal] ?? '';
  const price = boutiquePrice(piece.price);
  const options=collection.active?collection.configuration:[design.metal,design.colour||'Original stones',(ring||piece.category==='necklace')&&design.cut,piece.category==='watch'&&design.shape,piece.category==='watch'&&design.strap,piece.category==='watch'&&design.strap==='leather'&&design.leather,piece.category==='watch'&&design.dial&&'Numerals: '+DIAL_FACES[design.dial],!collection.active&&design.colour&&design.mixed&&'Colour on feature stones, with diamonds',sizes.configuration].filter(Boolean).join(' · ');
  const hasOptions=!piece.listing&&(customizable||collection.active);
  // the choices behind this version, so the wishlist and a shared link reopen it exactly as customised
  const choice:Record<string,string>=hasOptions&&!collection.active?{metal:design.metal,cut:design.cut,colour:design.colour,mixed:design.mixed,shape:design.shape,strap:design.strap,leather:design.leather,dial:design.dial??'',
    ...Object.fromEntries(Object.entries(sizes.chosen).map(([k,v])=>['size:'+k,v]))}:{};
  const stage = useRef<HTMLDivElement>(null);
  const [engraving, setEngraving] = useState<Engraving | null>(null);   // the Boutique ring and watch can be engraved too
  const knownSpecs = Object.entries(piece.essentialSpecs).filter(([key, value]) => !['physicalScaleConfirmed', 'unitMeaning', 'manufacturingReady'].includes(key) && value !== null && value !== undefined && value !== 'unknown');
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain pt-20" data-boutique-detail={piece.assetId}>
      <span hidden data-ring-photo />{/* keeps the 3D picture readable, for Share this look */}
      <div ref={stage} className="ames-jewelry-stage relative shrink-0 mx-auto w-full" style={{ maxWidth: 1040, height: 'clamp(320px, 70dvh, 980px)' }}>
        <button type="button" onClick={onClose} aria-label="Back to Boutique" className="ames-pill absolute top-3 left-5 z-10 flex items-center justify-center w-11 h-11 rounded-full">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <FittingHand category={piece.category??""} title={collection.title||piece.name} model={(collection.active?collection.src:design.src)||""}>{collection.active ? (collection.src ? <EngineJewelryViewer fit key={collection.src} src={collection.src} alt={collection.style} autoLoad turntableEnabled opticsProfile="mounted-gem-studio" cameraPreset={piece.category==="ring"?"three_quarter":"front"}/> : <p role="status">{collection.error?"Style preview unavailable":"Preparing your style…"}</p>) : customizable && !design.src ? <p role="status" className="p-8 text-center">{design.error ? "Colour preview unavailable. Choose Original to restore the design." : "Preparing your design…"}</p> : piece.listing || piece.assetId === 'demo-pave-solitaire' || piece.assetId === 'dev-test-candidate-ring' || AMES_STUDIO_PIECES.has(piece.assetId) ? <EngineJewelryViewer fit dial={piece.category==='watch'?design.dial:undefined} src={design.src} poster={piece.assetId === "ames-iced-watch" || design.metal !== "silver" || design.colour || design.cut !== "Original" ? undefined : piece.poster} alt={piece.name} cameraPreset={studioPiece(piece) ? studioCameraPreset(piece.category) : 'three_quarter'} zoom={piece.assetId === 'demo-pave-solitaire' || studioPiece(piece) ? 1 : 0.78} autoLoad opticsProfile={piece.assetId === 'demo-pave-solitaire' || studioPiece(piece) ? 'mounted-gem-studio' : 'soft-studio'} turntableEnabled style={{ width: '100%', height: '100%' }} /> :
          <ModelViewer key={piece.interactiveGlb} src={piece.interactiveGlb} poster={hasUnfinishedJewelryImages(piece.assetId) ? undefined : piece.poster} alt={piece.name}
            autoRotate cameraControls ar={false} jewelryPresentation metalPreview={piece.assetId === 'dev-test-earring-001' ? 'yellow-gold' : undefined} cameraOrbit={piece.category === 'ring' ? '35deg 40deg 105%' : '35deg 75deg 105%'}
            fallbackTitle={piece.name} fallbackSubtitle="3D preview unavailable" style={{ width: '100%', height: '100%' }} />}</FittingHand>
      </div>
      <div className="ames-piece-info shrink-0 px-6 pb-7 pt-3 mx-auto w-full" style={{ maxWidth: 620 }}>
        <PieceDetails title={collection.title||t(piece.name)} primary={hasOptions ? <MakeItYours summary={[collection.active?collection.configuration:designSummary(design,{ring,watch:piece.assetId==='ames-iced-watch',necklace:piece.assetId==='ames-pear-fringe-necklace'}),sizes.configuration].filter(Boolean).join(' · ')}>
          {collection.controls}
          {customizable && !collection.active && <DiamondControls design={design} necklace={piece.assetId === "ames-pear-fringe-necklace"} ring={ring} watch={piece.assetId === "ames-iced-watch"}/>}
          <SizeChoices sizes={sizes}/>
          {ENGRAVABLE.has(piece.category ?? '') && <EngravingField category={piece.category!} value={engraving} onChange={setEngraving} metal={design.metal} />}
          {["ring","bracelet","watch"].includes(piece.category) && <SizeGuide category={piece.category} model={collection.active?collection.src:design.src} wrist={piece.category !== "ring"}/>}
        </MakeItYours> : undefined} action={<WishHeart kind="piece" code={piece.assetId} name={collection.title||piece.name} image={piece.thumbnail || piece.heroImage || piece.poster} setting={piece.category ?? ''} options={hasOptions ? options : ''} choice={Object.keys(choice).length ? choice : undefined} />}>
        {piece.category==='watch' && <WatchMovement/>}
        {STORIES[piece.assetId] && <p className="mt-4 text-white" data-piece-price><FromPrice code={piece.assetId} metal={metalName} className="text-[17px]" /><span className="mt-0.5 block text-[13px]">{t('A guide. AMES confirms your price before you pay anything.')}</span></p>}
        {/* The piece's choices live in one "Make it yours" sheet; the page keeps a one-line summary and the
            price/quote row. Staff review notes (approval pending, unverified scale) are not shown to customers. */}
        {!hasOptions && ["ring","bracelet","watch"].includes(piece.category) && <SizeGuide category={piece.category} model={collection.active?collection.src:design.src} wrist={piece.category !== "ring"}/>}
        {piece.assetId === 'dev-test-earring-001' && <p className="mt-2 text-xs text-white">Yellow-gold material preview · finish unverified</p>}
          {hasOptions && <ConfigurationPrice key={piece.assetId+options} piece={piece.assetId} setting={piece.category} options={options}>{line => <SampleQuote key={options + (engraving?.text ?? '')} heading={line} configuration={withEngraving(options, engraving, piece.category ?? '')} subject={collection.title||undefined} stone={piece.name} setting={piece.category} cut={collection.active?'':design.cut} metal={collection.active?collection.metal:design.metal}/>}</ConfigurationPrice>}
        {STORIES[piece.assetId] && <figure className="mx-auto mt-6" style={{ maxWidth: 480 }}><WornPicture design={{ code: piece.assetId, category: piece.category ?? '' }} metal={metalName} />
          <figcaption className="mt-2 text-center text-[13px] text-white">{t(STORIES[piece.assetId].hook)} {t('Shown at its true size.')}</figcaption></figure>}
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
        <div className="mt-5 flex flex-wrap items-center gap-2" data-piece-actions><ShareLook stage={stage} name={collection.title||t(piece.name)} configuration={hasOptions ? options : ''} link={() => wishLink(location.origin, { kind: 'piece', code: piece.assetId })} /><DropHint name={collection.title||t(piece.name)} configuration={hasOptions ? options : ''} link={() => wishLink(location.origin, { kind: 'piece', code: piece.assetId })} /><SavePiece assetId={piece.assetId} /><button type="button" onClick={onAskSame} className="ames-pill inline-flex items-center min-h-11 rounded-full px-5 text-[12px]">Ask SAME</button></div>
        </PieceDetails>
      </div>
    </div>
  );
}

/** My collections: the customer's named collections on this device, each reopened with every choice as it was saved. */
function MyCollections({ list, catalogue, onOpen, onRemove }: { list: SavedCollection[]; catalogue: CustomDesign[]; onOpen: (c: SavedCollection) => void; onRemove: (id: string) => void }) {
  const { t } = useAtelierLanguage();
  return (
    <section className="mt-5" aria-label={t('My collections')} data-my-collections>
      <p className="mb-3 text-center text-xs" style={{ color: '#ffffff' }}>{t('Kept on this device. Tap one to open it with every choice as you left it.')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map(c => {
          const designs = c.picks.map(code => catalogue.find(d => d.code === code)).filter((d): d is CustomDesign => !!d);
          return (
            <div key={c.id} className="flex items-center gap-3 rounded-2xl p-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', color: '#ffffff' }} data-my-collection={c.id}>
              <button type="button" onClick={() => onOpen(c)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`${t('Open')} ${c.name}`}>
                <span className="flex shrink-0 -space-x-4">{designs.slice(0, 3).map(d => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={d.code} src={d.poster ?? designTile(d.code, c.metal)} alt="" className="h-12 w-12 rounded-full object-contain" style={{ background: 'rgba(0,0,0,0.25)' }} />))}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm">{c.name}</span>
                  <span className="block truncate text-[11px] text-white/75">{designs.length} {t(designs.length === 1 ? 'piece' : 'pieces')} · {t(c.gem)}{c.metal ? ` · ${t(c.metal)}` : ''}</span>
                </span>
              </button>
              <button type="button" onClick={() => onRemove(c.id)} aria-label={`${t('Remove')} ${c.name}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: '#ffffff', color: '#0c3b2e' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function EngineBoutiquePanel({ highlightAssetId, openDesign, onAskSame, onAskDesign }: { highlightAssetId: string | null; openDesign?: { id: number; code: string; choice: Record<string, string> } | null; onAskSame: (piece: BoutiquePiece) => void; onAskDesign?: (design: { code: string; name: string }) => void }) {
  const {t}=useAtelierLanguage();
  const [pieces, setPieces] = useState<BoutiquePiece[]>(() => (housePieces as BoutiquePiece[]).filter(piece => showCustomerJewelry(piece.assetId)));
  const [category, setCategory] = useState<BoutiqueCategory>('ring');
  const [selected, setSelected] = useState<BoutiquePiece | null>(null);
  const [pieceChoice, setPieceChoice] = useState<Record<string, string> | undefined>();   // a saved version's choices
  const [design, setDesign] = useState<CustomDesign | null>(null);
  // Kids and Seniors each split in two (girls and boys, women and men): the half being browsed, per tab
  const [wearer, setWearer] = useState<Record<'kids' | 'seniors', Wearer>>({ kids: 'girls', seniors: 'women' });
  const [designChoice, setDesignChoice] = useState<Record<string, string> | undefined>();   // a design opened from a wishlist or shared link, in its choices
  const [designInitials, setDesignInitials] = useState<string | undefined>();   // from the Accessories tab
  const wishlist = useWishlist();
  useWishlistPriceWatch();
  const wishNews = wishlist.some(w => w.news);
  // open a hearted piece as it was hearted: a design in its choices, a Boutique piece by its asset id
  const openWish = (w: Pick<WishItem, 'kind' | 'code' | 'choice'>) => {
    if (w.kind === 'design') { const d = CUSTOM_DESIGNS.find(x => x.code === w.code); if (d) { setCategory(d.category); setCollection(null); setSelected(null); setDesignChoice(w.choice); setDesign(d); } return; }
    setPieceChoice(w.choice);
    const p = pieces.find(x => x.assetId === w.code); if (p) { if (p.category) setCategory(p.category); setCollection(null); setDesign(null); setSelected(p); } else setAskedPiece(w.code);
  };
  const [askedPiece, setAskedPiece] = useState<string | null>(null);   // a piece link that arrived before the catalogue
  const [collection, setCollection] = useState<CollectionEntry | null>(null);
  // the customer's own collection, kept while they open it and come back to change it
  const [creation, setCreationState] = useState<Creation>({ picks: [], gem: 'Diamond' });
  // Collections opens on one choice at a time (Dec 2026 audit): build your own, the house's, or the ones saved here
  const [collectionsTab, setCollectionsTab] = useState<'build' | 'house' | 'saved'>('build');
  // kept on this device between visits
  const setCreation = (c: Creation) => { setCreationState(c); try { localStorage.setItem('ames-creation', creationLink('', c.picks, c.gem, c.metal, c).replace(/^\/app/, '')); } catch {} };
  // My collections: the customer's named collections, kept on this device; the one open now (to save over it), and a
  // count of openings so each opening starts the collection view afresh
  const [saved, setSavedState] = useState<SavedCollection[]>([]);
  const [openSaved, setOpenSaved] = useState<string | null>(null);
  const [opened, setOpened] = useState(0);
  const keepSaved = (list: SavedCollection[]) => { setSavedState(list); try { localStorage.setItem('ames-my-collections', JSON.stringify(list)); } catch {} };
  const openCreation = (c: CreationData, savedId: string | null = null) => {
    setOpenSaved(savedId); setOpened(n => n + 1);
    setCollection(creationEntry(c.picks, creationCatalogue(pieces, CUSTOM_DESIGNS), c.gem, c.metal, c));
  };
  // a shared link (/app?creation=…) opens that creation; otherwise the last one on this device comes back
  useEffect(() => {
    const catalogue = creationCatalogue(housePieces as BoutiquePiece[], CUSTOM_DESIGNS);
    const shared = readCreation(location.search, catalogue);
    let saved: Creation | null = null; try { saved = readCreation(localStorage.getItem('ames-creation') ?? '', catalogue); } catch {}
    try { const list = readSaved(localStorage.getItem('ames-my-collections'), catalogue); if (list.length) queueMicrotask(() => setSavedState(list)); } catch {}
    // a link straight to a category (/app?category=watch), as the house landing page uses
    const asked = categoryKey(new URLSearchParams(location.search).get('category'));
    // a wishlist or shared look link: /app?design=R7&choice={…} or /app?piece=asset-id
    const q = new URLSearchParams(location.search), askedDesign = CUSTOM_DESIGNS.find(d => d.code === q.get('design'));
    if (askedDesign) queueMicrotask(() => { setCategory(askedDesign.category); setDesignChoice(readChoice(q.get('choice'), askedDesign.options)); setDesign(askedDesign); });
    if (q.get('piece')) queueMicrotask(() => { setPieceChoice(readPieceChoice(q.get('choice'))); setAskedPiece(q.get('piece')); });
    // (a stone link, /app?category=collections&creation=&stone=Tanzanite, lands in Collections with that stone chosen)
    if ((!shared || !shared.picks.length) && asked) queueMicrotask(() => setCategory(asked));
    // a stone link with no pieces keeps the pieces already chosen on this device and only sets the stone
    const start = shared && !shared.picks.length && saved ? { ...saved, gem: shared.gem } : shared ?? saved; if (!start) return;
    queueMicrotask(() => {
      setCreationState(start);
      if (shared && shared.picks.length) { setCategory('collections'); setOpened(n => n + 1); setCollection(creationEntry(shared.picks, catalogue, shared.gem, shared.metal, shared)); }
    });
  }, []);
  // share: the phone's share sheet where there is one, else the link copied
  const shareCreation = async (c: Creation) => {
    const url = creationLink(location.origin, c.picks, c.gem, c.metal, c), text = c.name ? `${c.name} · ${t('my AMES collection')}` : t('My AMES jewellery collection');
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
    const match = pieces.find(piece => piece.assetId === askedPiece);
    if (match) queueMicrotask(() => { setSelected(match); if (match.category) setCategory(match.category); setAskedPiece(null); });
  }, [askedPiece, pieces]);
  useEffect(() => {
    const match = pieces.find(piece => piece.assetId === highlightAssetId);
    if (match) queueMicrotask(() => { setSelected(match); if (match.category) setCategory(match.category); });
  }, [highlightAssetId, pieces]);

  const [menu, setMenu] = useState(false);   // (declared before the effect below that closes it)
  // a piece designed in the chat opens here with the customer's choices
  useEffect(() => {
    const d = openDesign && CUSTOM_DESIGNS.find(x => x.code === openDesign.code);
    if (d && openDesign) queueMicrotask(() => { setMenu(false); setCategory(d.audience ?? d.category); setCollection(null); setSelected(null); setDesignChoice(readChoice(JSON.stringify(openDesign.choice), d.options)); setDesign(d); });
  }, [openDesign]);
  const sorted = BOUTIQUE_CATEGORIES.some(c => c.key === category) && !['collections', 'kids', 'seniors'].includes(category);
  const shown = sorted ? designsFor(category, 'adults', 'all') : [];   // the whole range, in order; Kids and Seniors have tabs of their own
  const filtered = boutiqueByCategory(pieces, category);
  const groups = boutiqueGroups(sorted ? filtered.filter(p => !STORIES[p.assetId]) : filtered);   // the house's ready-made pieces are in the worn feed with the rest
  const menuRef = useRef<HTMLElement>(null), menuButton = useRef<HTMLButtonElement>(null);
  // a tap anywhere outside the category list closes it
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    // Escape closes it wherever the focus is, and hands the focus back to the Category button
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); menuButton.current?.focus(); } };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true); };
  }, [menu]);
  useSendHearts();
  /** A piece opens in the metal it was shown in; an accessory with the customer's initials too. */
  const openWorn = (d: CustomDesign, c: Record<string, string>) => { setDesignChoice(c); setDesignInitials(category === 'accessory' ? readTaste(localStorage.getItem(TASTE_KEY)).initials : undefined); setDesign(d); };
  function changeCategory(next: BoutiqueCategory) {
    setMenu(false);
    setCategory(next);
    setSelected(null); setDesign(null); setCollection(null);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }

  return (
    <div data-boutique-panel className="relative flex-1 min-h-0 flex flex-col" style={{ background: 'transparent' }}>
      {/* price news floats just above the categories, over the page, never in its flow (it would reflow a featured piece) */}
      {/* the piece of the week is off for now (Dec 2026, the owner); its place shows only wishlist price news */}
      {category !== 'wishlist' && !design && !selected && !collection && wishNews && <div className="pointer-events-none absolute inset-x-0 z-30" style={{ bottom: 60 }}><div className="pointer-events-auto"><WishlistNews onOpen={() => changeCategory('wishlist')} /></div></div>}
      {catalogueError && !pieces.length && <p role="status" className="px-5 pt-20 text-xs text-white">{catalogueError}</p>}
      {collection ? <CollectionView key={collection.id === 'my-creation' ? `${collection.id}-${opened}` : collection.id} entry={collection} onClose={() => setCollection(null)}
        catalogue={collection.id === 'my-creation' ? creationCatalogue(pieces, CUSTOM_DESIGNS) : undefined}
        onShare={collection.id === 'my-creation' ? c => { setCreation(c); return shareCreation(c); } : c => shareCreation(c)}
        onSave={collection.id === 'my-creation' ? c => { const r = saveCollection(saved, { ...c, id: openSaved ?? undefined }); keepSaved(r.list); setOpenSaved(r.saved.id); setCreation(c); return r.saved.name; }
          // a house collection, changed or not, is kept as the customer's own; the collection being built stays as it was
          : c => { const r = saveCollection(saved, { ...c, id: openSaved ?? undefined }); keepSaved(r.list); setOpenSaved(r.saved.id); return r.saved.name; }} /> : design ? <DesignDetail key={design.code + JSON.stringify(designChoice)} design={design} initialChoice={designChoice} initials={designInitials} onClose={() => { setDesign(null); setDesignChoice(undefined); setDesignInitials(undefined); }} onAskSame={onAskDesign ? () => onAskDesign(design) : undefined} /> : selected && showCustomerJewelry(selected.assetId) ? <PieceDetail key={selected.assetId + JSON.stringify(pieceChoice ?? {})} piece={selected} initialChoice={pieceChoice} onClose={() => { setSelected(null); setPieceChoice(undefined); }} onAskSame={() => onAskSame(selected)} /> : <>
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain" style={{ scrollbarWidth: 'none' }} data-featured-piece={groups.length === 1 && groups[0].length === 1 || undefined} data-boutique-scroll>
          {category === 'wishlist' && <WishlistView onOpen={openWish} />}
          {category === 'collections' && <section data-collections className="ames-compact-collection px-4 sm:px-8 mx-auto pb-6" style={{ maxWidth: 980, paddingTop: 96 }}>
            <div className="flex justify-center">
              <div className="inline-flex gap-1" role="tablist" aria-label={t('Collections')} data-collections-tabs>
                {([['build', t('Build your own')], ['house', t('AMES collections')], ...(saved.length ? [['saved', `${t('Saved')} (${saved.length})`]] : [])] as [typeof collectionsTab, string][]).map(([key, label]) =>
                  <button key={key} type="button" role="tab" aria-selected={collectionsTab === key} onClick={() => setCollectionsTab(key)} data-collections-tab={key}
                    className="min-h-10 rounded-full px-4 text-[14px]" style={collectionsTab === key ? { background: '#ffffff', color: '#0c3b2e' } : { color: '#ffffff' }}>{label}</button>)}
              </div>
            </div>
            {collectionsTab === 'build' && <CreationCarousel catalogue={creationCatalogue(pieces, CUSTOM_DESIGNS)} creation={creation} onChange={setCreation} onShare={() => shareCreation(creation)}
              onCreate={() => openCreation(creation)} onBrowse={() => setCollectionsTab('house')} />}
            {collectionsTab === 'house' && <div className="mt-5 grid gap-4 sm:grid-cols-2">{activeCollections().map(c => <CollectionCard key={c.id} entry={c} onOpen={() => { setOpenSaved(null); setCollection(c); }} />)}</div>}
            {(collectionsTab === 'saved' && saved.length > 0) && <MyCollections list={saved} catalogue={creationCatalogue(pieces, CUSTOM_DESIGNS)} onOpen={c => openCreation(c, c.id)}
              onRemove={id => { const next = removeCollection(saved, id); keepSaved(next); if (!next.length) setCollectionsTab('build'); }} />}
          </section>}
          {category !== 'collections' && category !== 'wishlist' && groups.length === 0 && (sorted ? shown : designsInCategory(category)).length === 0 && <div data-none-yet className="flex items-center justify-center px-8 py-16 text-center" style={{ color: '#ffffff', fontSize: 14 }}>No pieces in this category yet.</div>}
          {groups.map((group, index) => <section key={`${category}-${index}`} data-boutique-group={index}
            className="ames-compact-collection px-4 sm:px-8 mx-auto"
            style={{ maxWidth: 760 }}>
            <div className="grid grid-cols-1 items-start gap-y-6" data-one-per-row>
            {group.map(piece => <PieceTile key={piece.assetId} piece={piece} single onOpen={() => { setPieceChoice(undefined); setSelected(piece); }} />)}
            </div>
          </section>)}
          {(category === 'kids' || category === 'seniors') && <section data-custom-designs={category} data-wearer={wearer[category]} className="ames-compact-collection px-4 sm:px-8 mx-auto pt-4 pb-6" style={{ maxWidth: 760 }}>
            <div role="radiogroup" aria-label={t(category === 'kids' ? 'Girls or boys' : 'Women or men')} className="mx-auto mb-5 flex w-max rounded-full p-1" style={{ border: '1px solid rgba(255,255,255,0.35)' }}>
              {WEARERS[category].map(w => { const on = wearer[category] === w.key;
                return <button key={w.key} type="button" role="radio" aria-checked={on} data-wearer-option={w.key} onClick={() => setWearer(cur => ({ ...cur, [category]: w.key }))}
                  className="rounded-full px-5 py-1.5" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 14, minWidth: 96, background: on ? '#ffffff' : 'transparent', color: on ? '#0c3b2e' : '#ffffff' }}>{t(w.label)}</button>; })}
            </div>
            {/* shelved as its own shoppers shop: by the child's age, or by what the piece is for (SHELVES) */}
            <AccessoryFeed key={wearer[category]} section={wearer[category]} designs={designsForWearer(wearer[category]).flatMap(x => x.designs)} shelves={designsForWearer(wearer[category])} onOpen={openWorn} />
          </section>}
          {shown.length > 0 && <section data-custom-designs={category} className="ames-compact-collection px-4 sm:px-8 mx-auto pt-4 pb-6" style={{ maxWidth: 760 }}>
            <AccessoryFeed key={category} section={category} designs={shown} ready={filtered.filter(p => STORIES[p.assetId])} onOpen={openWorn} onOpenReady={(p, tone) => { setPieceChoice(tone ? { metal: tone } : undefined); setSelected(p); }}
              shelves={category === 'accessory' ? ACCESSORY_SHELVES.map(x => ({ ...x, designs: x.codes.flatMap(c => shown.filter(d => d.code === c)) })) : undefined} />
          </section>}
        </div>
      </>}
      {/* The categories stay at hand while a piece is open, in one Category button that opens a list (Dec 2026: the row of
          ten was too many); the wishlist keeps its own heart beside it. Escape or a tap outside closes the list. */}
      <nav ref={menuRef} className="relative shrink-0 flex items-center justify-center gap-3 px-3" style={{ minHeight: 60, borderTop: '1px solid rgba(238,247,244,0.12)' }} aria-label="Boutique categories"
>
        <button ref={menuButton} type="button" data-category-menu aria-expanded={menu} aria-controls="boutique-category-list" onClick={() => setMenu(m => !m)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full pl-5 pr-4 shadow-lg" style={{ background: '#ffffff', color: '#0c3b2e', fontFamily: 'var(--font-satoshi)' }}>
          <span className="text-[10px] uppercase tracking-[0.16em] opacity-70">{t('Category')}</span>
          <span className="text-[15px] font-medium" data-category-current>{category === 'wishlist' ? t('Wishlist') : t(BOUTIQUE_CATEGORIES.find(c => c.key === category)?.label ?? 'Rings')}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ transform: menu ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }}><path d="M6 15l6-6 6 6" /></svg>
        </button>
        {/* the wishlist, with its count and a dot while a price change is unseen */}
        <button type="button" onClick={() => changeCategory('wishlist')} aria-current={category === 'wishlist' ? 'page' : undefined} data-wishlist-tab
          aria-label={`${t('Wishlist')}${wishlist.length ? `, ${wishlist.length}` : ''}${wishNews ? `, ${t('new prices')}` : ''}`}
          className="relative flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full px-3 shadow-lg" style={{ background: '#ffffff', color: '#0c3b2e', fontFamily: 'var(--font-satoshi)' }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill={wishlist.length ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.3C1.5 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 3 1.3-1.9 2.9-3 4.9-3 3.5 0 5.6 3.5 4.4 6.7-1.8 4.7-9.3 9.3-9.3 9.3z" /></svg>
          {wishlist.length > 0 && <span className="text-[13px] font-medium">{wishlist.length}</span>}
          {wishNews && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full" style={{ background: '#0c3b2e', boxShadow: '0 0 0 2px #ffffff' }} />}
        </button>
        <div id="boutique-category-list" hidden={!menu} data-category-list className="absolute bottom-full left-1/2 z-40 mb-2 w-[min(320px,calc(100%-2rem))] -translate-x-1/2 rounded-2xl p-2 shadow-2xl backdrop-blur-md"
          style={{ background: 'color-mix(in srgb, var(--silk-surface, #0b2f26) 94%, transparent)', border: '1px solid rgba(255,255,255,0.28)', color: '#ffffff', maxHeight: 'min(70dvh, 520px)', overflowY: 'auto', overscrollBehavior: 'contain' }}>
          {boutiqueCategories(pieces).map(item => <button key={item.key} type="button" onClick={() => changeCategory(item.key)} aria-current={category === item.key ? 'page' : undefined}
            className="flex min-h-11 w-full items-center rounded-xl px-4 text-left text-[15px]" style={{ fontFamily: 'var(--font-satoshi)', ...(category === item.key ? { background: '#ffffff', color: '#0c3b2e' } : {}) }}>{t(item.label)}</button>)}
        </div>
      </nav>
    </div>
  );
}
