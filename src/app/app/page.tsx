"use client";

import { LanguageSetting, readLanguage } from '@/components/AtelierLanguage';
import { sameContext } from '@/lib/same-context';
import {backgrounds,chooseBackground,useSilk,type Background} from '@/components/SilkPreference';
import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import { quizWaiting, subscribeQuiz } from "../../lib/stone-quiz";
import { subscribeCustomerPreferences, readCustomerDisplayName, hapticTap } from '../../lib/customer-preferences';
import { customerAnswer } from '../../lib/same-answer';
import dynamic from "next/dynamic";
import HouseWordmark from "../../components/HouseWordmark";
import EngineBoutiquePanel from "../../components/EngineBoutiquePanel";
import EngineMediaPanel from "../../components/EngineMediaPanel";
import ChatDesignCard, { ChatDesignStage } from '../../components/ChatDesignCard';
import { customiseFromChat, customisationLine, type ChatCustomisation } from '../../lib/chat-customise';
import { bespokeRingFromChat, bespokeLine, type BespokeRing } from '../../lib/bespoke-ring';
import PageCurl, { usePageCurl, curlPageStyle } from '../../components/PageCurl';
import EngineCataloguePanel from "../../components/EngineCataloguePanel";
import PullToRefresh from "../../components/PullToRefresh";
import type { MediaRecord } from "../../lib/ames-media-content";
import type { BoutiquePiece } from "../../lib/ames-boutique-content";
import { assetSelectionMessage, parseAssetSelection, validatedAssetSelection, DEFAULT_CHAT_ASSET_ID } from '../../lib/chat-asset-selection';
import { parseViewerIntent } from '../../lib/chat-viewer-actions';
const ChatVisualStage = dynamic(() => import("../../components/ChatVisualStage"), { ssr: false });
const VideoIntro = dynamic(() => import("../../components/VideoIntro"), { ssr: false });

/* ═══════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════ */

/* ═══════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════ */

/** Today's five stone questions are waiting: a small dot on the Gemstones tab until they are answered. */
function QuizDot() {
  const waiting = useSyncExternalStore(subscribeQuiz, quizWaiting, () => false);
  return waiting ? <span data-quiz-dot aria-label="five new stone questions today" className="ml-1 inline-block h-1.5 w-1.5 rounded-full align-super" style={{ background: '#ffffff' }} /> : null;
}
const PANEL_LABELS = ["Boutique", "Chat", "Videos", "Gemstones"] as const;

export default function AppPage() {
  const displayName = useSyncExternalStore(subscribeCustomerPreferences, readCustomerDisplayName, () => '');
  // Shoppers land straight in the Boutique; SAME, Videos and Gemstones are a page-turn away.
  const { activePage: activePanel, turn, turnTo, cornerGesture } = usePageCurl(0, PANEL_LABELS.length);
  const [highlightStone, setHighlightStone] = useState<string | null>(null);
  const [chatPrefill, setChatPrefill] = useState("");
  const [chatDraft, setChatDraft] = useState("");
  const [chatAssetId, setChatAssetId] = useState<string | null>(null);
  const background=useSilk();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Each page reloads its own content when pulled down; the other pages keep their state.
  const [refreshTokens, setRefreshTokens] = useState([0, 0, 0, 0]);
  const magazineRef = useRef<HTMLDivElement>(null);
  // Tapping the wordmark always lands on a clean chat, whatever page the
  // reader is on and whatever was already in the thread.
  const startFreshChat = useCallback(() => {
    hapticTap();
    setChatAssetId(null);
    setChatPrefill("");
    setChatDraft("");
    setRefreshTokens((t) => { const n = [...t]; n[1] += 1; return n; });
    turnTo(1);
  }, [turnTo]);

  const refreshActivePage = useCallback(() => {
    hapticTap();
    setRefreshTokens(tokens => tokens.map((token, index) => index === activePanel ? token + 1 : token));
  }, [activePanel]);

  // Only the page being read starts up on arrival; the others (with SAME's 3D stage, the films and the gemstone
  // catalogue) start the first time they are opened, then stay ready.
  const [visited, setVisited] = useState<boolean[]>(() => PANEL_LABELS.map((_, i) => i === 0));
  if (!visited[activePanel] || (turn && !visited[turn.to])) setVisited(v => v.map((seen, i) => seen || i === activePanel || i === turn?.to));
  // Once the Boutique is showing, fetch the 3D engine and the studio light in the background, so the first piece
  // a visitor opens is quicker.
  useEffect(() => {
    const warm = () => { import('ames-engine').catch(() => {}); fetch('/ames-engine/environments/jewellery-tent-v3.hdr').catch(() => {}); };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(warm, { timeout: 4000 }); else setTimeout(warm, 2500);
  }, []);

  const [introDone, setIntroDone] = useState(true);
  const mediaOpened = useRef(false);
  useEffect(() => { if (mediaOpened.current) return; mediaOpened.current = true; if (new URLSearchParams(location.search).has("catalogue")) turnTo(3); else if (new URLSearchParams(location.search).has("media")) turnTo(2); }, [turnTo]);

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !sessionStorage.getItem("ames_intro_seen")) queueMicrotask(() => setIntroDone(false));
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || drawerOpen) return;
      if (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable="true"],model-viewer,[data-ames-engine-host],button,a')) return;
      if (e.key === "ArrowRight") { e.preventDefault(); turnTo(activePanel + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); turnTo(activePanel - 1); }
    }
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, [activePanel, drawerOpen, turnTo]);

  function handleSeePiece(stoneId: string) {
    setHighlightStone(stoneId);
    turnTo(0);
    setTimeout(() => setHighlightStone(null), 3000);
  }

  function handleAskMedia(record: MediaRecord) {
    setChatAssetId(record.assetId);
    setChatDraft(`Tell me about ${record.name} (AMES asset ${record.assetId})`);
    turnTo(1);
  }

  function handleAskBoutique(piece: BoutiquePiece) {
    setChatAssetId(piece.assetId);
    setChatDraft(`Tell me about ${piece.name} (AMES asset ${piece.assetId})`);
    turnTo(1);
  }

  /** A piece designed in the chat: the Boutique opens it with the customer's choices. */
  const [openDesign, setOpenDesign] = useState<{ id: number; code: string; choice: Record<string, string> } | null>(null);
  function handleOpenDesign(custom: ChatCustomisation) {
    setOpenDesign({ id: Date.now(), code: custom.code, choice: custom.choice });
    turnTo(0);
  }

  /** A made-to-order design (the Watch Roll and the rest): SAME answers about it in Chat. It is not a stocked asset. */
  function handleAskDesign(design: { code: string; name: string }) {
    setChatAssetId(null);
    setChatDraft(`Tell me about ${design.name}, the made-to-order design (${design.code})`);
    turnTo(1);
  }

  const NAV_ITEMS = [
    { label: "My workspace", href: "/workspace" },
    { label: "Profile & settings", href: "/app/account" },
    { label: "My cart", href: "/cart" },
    { label: "Purchases & invoices", href: "/app/billing" },
  ];

  return (
    <div data-ames-app data-silk={background.toLowerCase()} className="ames-app-shell">
      {/* one page heading for screen readers: the app's own titles are the pages (Boutique, Chat, Videos, Gemstones) */}
      <h1 className="sr-only">HOUSEofAMES: Boutique, Chat, Videos and Gemstones</h1>
      <style>{`
        :root { background: #061d19; }
        footer { display: none !important; }
        body { overflow: hidden; }
      `}</style>

      {/* Video intro overlay — plays once per session */}
      {!introDone && <VideoIntro onDone={() => setIntroDone(true)} />}

      {/* Minimal transparent top bar */}
      <div data-app-bar className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 h-11" style={{ background: 'rgba(3,24,21,0.46)', borderBottom: '1px solid rgba(238,247,244,0.1)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }}>
        <button onClick={() => { hapticTap(); setDrawerOpen(!drawerOpen); }} className="flex flex-col justify-center items-center w-9 h-9 gap-[5px] shrink-0 z-60" aria-label="Menu" aria-expanded={drawerOpen}>
          <span className="block w-5 h-[1.5px] rounded-full" style={{ background: '#ffffff', transition: 'all 0.3s' }} />
          <span className="block w-4 h-[1.5px] rounded-full" style={{ background: '#ffffff', transition: 'all 0.3s' }} />
          <span className="block w-5 h-[1.5px] rounded-full" style={{ background: '#ffffff', transition: 'all 0.3s' }} />
        </button>
        <button type="button" onClick={startFreshChat} aria-label="HOUSEofAMES — new chat"
          className="absolute left-[3.25rem] select-none" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
          <HouseWordmark size={14} tone={background === "White" ? "ink" : "light"} />
        </button>
        {/* Platinum glyph */}
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 20, height: 20 }} aria-hidden="true">
          <defs>
            <linearGradient id="app-pg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E8E6E1" />
              <stop offset="50%" stopColor="#C8C6C1" />
              <stop offset="100%" stopColor="#A6A6AB" />
            </linearGradient>
          </defs>
          <path d="M12 2L22 9L12 22L2 9L12 2Z" stroke="url(#app-pg)" strokeWidth="1.8" strokeLinejoin="round" fill="none" />
        </svg>
      </div>

      {/* Navigation drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[70]" onClick={() => setDrawerOpen(false)}>
          <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
          <div data-app-menu className="absolute top-14 left-4 right-auto w-64 rounded-2xl overflow-hidden" style={{ background: 'rgba(3,25,22,0.92)', border: '1px solid rgba(238,247,244,0.14)', backdropFilter: 'blur(18px)' }} onClick={e => e.stopPropagation()}>
            <div className="px-5 pt-5 pb-4" style={{ borderBottom: '1px solid rgba(238,247,244,0.12)' }}>
              <HouseWordmark size={14} tone={background === "White" ? "ink" : "light"} />
              <div className="mt-2 break-words text-sm text-white" data-customer-name>{displayName || 'Guest profile'}</div>
            </div>
            <label className="flex items-center justify-between gap-3 px-5 pt-3 text-sm">Silk background
              <select value={background} onChange={e=>chooseBackground(e.target.value as Background)} className="min-h-10 rounded px-2">
                {backgrounds.map(value=><option key={value}>{value}</option>)}
              </select>
            </label>
            <LanguageSetting drawer />
            <div className="py-2">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.label}
                  onClick={() => {
                    setDrawerOpen(false);
                    window.location.href = item.href!;
                  }}
                  className="w-full text-left px-5 py-3 text-[13px] transition-colors"
                  style={{ color: '#ffffff', fontWeight: 400 }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {/* About the house, and the discreet way through to the stone-trade company */}
            <details className="ames-about px-5 pb-3 pt-3" style={{ borderTop: '1px solid rgba(238,247,244,0.12)' }} data-app-about>
              <summary className="flex cursor-pointer list-none items-center justify-between text-[11px] tracking-[0.08em] text-white/70">About<span aria-hidden className="ames-about-chev">▾</span></summary>
              <p className="mt-2 text-[12px] leading-5 text-white">HOUSEofAMES helps clients explore gemstones, turn jewellery in live 3D and enquire about custom pieces.</p>
            </details>
          </div>
        </div>
      )}

      <nav className="ames-page-index" aria-label="Magazine pages">
        {PANEL_LABELS.map((label, i) => <button key={label} type="button" data-page-tab={i}
          onClick={() => { hapticTap(); turnTo(i); }} aria-current={activePanel === i ? 'page' : undefined}
          aria-controls={`ames-page-${i}`} aria-label={label}>
          <span className="ames-page-number" aria-hidden="true">0{i + 1}</span>{label}{i === 3 && <QuizDot />}
        </button>)}
      </nav>
      <span className="sr-only" role="status">{PANEL_LABELS[activePanel]}, page {activePanel + 1} of {PANEL_LABELS.length}</span>
      <div ref={magazineRef} className="ames-magazine" data-turning={turn ? true : undefined}>
        <section id="ames-page-0" data-panel="0" aria-label="Boutique" hidden={activePanel !== 0 && turn?.from !== 0} aria-hidden={activePanel !== 0} data-curl-source={turn?.from === 0} style={curlPageStyle(turn, 0)} inert={activePanel !== 0} className="ames-magazine-page flex-col">
          <EngineBoutiquePanel key={`boutique-${refreshTokens[0]}`} highlightAssetId={highlightStone} openDesign={openDesign} onAskSame={handleAskBoutique} onAskDesign={handleAskDesign} />
        </section>
        <section id="ames-page-1" data-panel="1" aria-label="Chat" hidden={activePanel !== 1 && turn?.from !== 1} aria-hidden={activePanel !== 1} data-curl-source={turn?.from === 1} style={curlPageStyle(turn, 1)} inert={activePanel !== 1} className="ames-magazine-page flex-col">
          {visited[1] && <ChatPanel onOpenDesign={handleOpenDesign} key={`chat-${refreshTokens[1]}`} stageActive={activePanel === 1} assetId={chatAssetId} prefill={chatPrefill} onPrefillConsumed={() => setChatPrefill("")} draft={chatDraft} onDraftConsumed={() => setChatDraft("")} refreshToken={refreshTokens[1]} />}
        </section>
        <section id="ames-page-2" data-panel="2" aria-label="Videos" hidden={activePanel !== 2 && turn?.from !== 2} aria-hidden={activePanel !== 2} data-curl-source={turn?.from === 2} style={curlPageStyle(turn, 2)} inert={activePanel !== 2} className="ames-magazine-page">
          {visited[2] && <EngineMediaPanel key={`media-${refreshTokens[2]}`} active={activePanel === 2} onBuy={handleSeePiece} onAskSame={handleAskMedia} />}
        </section>
        <section id="ames-page-3" data-panel="3" aria-label="Gemstones" hidden={activePanel !== 3 && turn?.from !== 3} aria-hidden={activePanel !== 3} data-curl-source={turn?.from === 3} style={curlPageStyle(turn, 3)} inert={activePanel !== 3} className="ames-magazine-page">
          {visited[3] && <EngineCataloguePanel onAskSame={(stoneId, question) => { setChatAssetId(stoneId); setChatDraft(question); turnTo(1); }} key={`catalogue-${refreshTokens[3]}`} />}
        </section>
      </div>
      <PullToRefresh rootRef={magazineRef} disabled={!!turn || drawerOpen || !introDone} onRefresh={refreshActivePage} />
      <PageCurl turn={turn} />
      {/* Folded-corner page controls */}
      {(turn?.from ?? activePanel) > 0 && (
        <button {...cornerGesture(-1)} className="ames-curl-corner ames-curl-corner-left" aria-label="Turn to previous page" title="Drag inward or tap to turn back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#dceee8" strokeWidth="1.5"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
      )}
      {(turn?.from ?? activePanel) < PANEL_LABELS.length - 1 && (
        <button {...cornerGesture(1)} className="ames-curl-corner" aria-label="Turn to next page" title="Drag inward or tap to turn forward">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#dceee8" strokeWidth="1.5"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   CHAT PANEL
   ═══════════════════════════════════════════ */

interface ChatHistory {
  id: string; title: string; created_at: string; updated_at: string;
}

interface ChatMessage {
  id: string; chat_id: string; role: "user" | "assistant"; text: string; thinking: string; created_at: string;
  /** a piece the customer is designing in the chat, shown as a card (kept on this device, not in the conversation store) */
  custom?: ChatCustomisation;
  /** ...or a ring beyond the house's own, written as an order for the house's order kit */
  bespoke?: BespokeRing;
  /** ...or a picture of any piece, to be made to order (kept on this device until the customer asks for a price) */
  photo?: { file: File; url: string; text: string };
}



function ChatPanel({ stageActive, assetId, prefill, onPrefillConsumed, draft, onDraftConsumed, refreshToken = 0, onOpenDesign }: { onOpenDesign: (c: ChatCustomisation) => void; stageActive: boolean; assetId: string | null; prefill: string; onPrefillConsumed: () => void; draft: string; onDraftConsumed: () => void; refreshToken?: number }) {
  const [chats, setChats] = useState<ChatHistory[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [mode, setMode] = useState<"instant" | "expert">("instant");
  const [deepThink, setDeepThink] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const sessionReady = useRef<Promise<void> | null>(null);
  const sending = useRef(false);
  const [sendError, setSendError] = useState("");
  const [stageCommand, setStageCommand] = useState<{ id: number; value: unknown } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(assetId ?? DEFAULT_CHAT_ASSET_ID);
  // until a piece is chosen (by the customer, a link or the chat) the stage shows the floating diamond (FloatingDiamond.tsx)
  const [pieceChosen, setPieceChosen] = useState(!!assetId);
  const selectionVersion = useRef(0);
  const [stageRefresh, setStageRefresh] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [attachments, setAttachments] = useState<{ id: string; name: string; url: string; file: File }[]>([]);
  const designing = useRef<ChatCustomisation | null>(null);   // the piece being designed, so "make it platinum" changes it
  const bespokeRing = useRef<BespokeRing | null>(null);   // a ring beyond the house's ten, so "six claws instead" changes it
  const [designShown, setDesignShown] = useState<ChatCustomisation | null>(null);   // ...and shown on the stage, live
  const [shownIsClosest, setShownIsClosest] = useState(false);   // a bespoke ring: the stage shows the closest house ring

  function addAttachments(list: FileList | null) {
    if (!list?.length) return;
    const picked = Array.from(list)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 4)
      .map((f) => ({ id: `${f.name}-${f.size}-${f.lastModified}`, name: f.name, url: URL.createObjectURL(f), file: f }));
    setAttachments((prev) => {
      const seen = new Set(prev.map((a) => a.id));
      return [...prev, ...picked.filter((a) => !seen.has(a.id))].slice(0, 4);
    });
    hapticTap();
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => {
      const gone = prev.find((a) => a.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      return prev.filter((a) => a.id !== id);
    });
  }

  // Object URLs are per-mount; release them when the composer goes away.
  useEffect(() => () => { setAttachments((prev) => { prev.forEach((a) => URL.revokeObjectURL(a.url)); return []; }); }, []);


  useEffect(() => {
    selectionVersion.current += 1;
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setStageCommand(null);
        setSelectedAssetId(assetId ?? DEFAULT_CHAT_ASSET_ID); setPieceChosen(!!assetId);
      }
    });
    return () => { active = false; };
  }, [assetId]);

  function selectStageAsset(nextAssetId: string | null) {
    selectionVersion.current += 1;
    setStageCommand(null);
    setSelectedAssetId(nextAssetId); setPieceChosen(true);
  }

  const chatStarted = messages.length > 0;
  const hasAmesReply = messages.some(m => m.role === "assistant");

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages, typing]);

  const prepareSession = useCallback(() => {
    if (!sessionReady.current) {
      sessionReady.current = fetch("/api/chats").then(async response => {
        if (!response.ok) throw new Error("Chat is temporarily unavailable. Please try again shortly.");
        setChats(await response.json());
      }).catch(error => { sessionReady.current = null; throw error; });
    }
    return sessionReady.current;
  }, []);
  useEffect(() => { prepareSession().catch(error => setSendError(error.message)); }, [prepareSession]);

  // Pull-to-refresh: reload the conversation list, the open conversation and the 3D stage,
  // while keeping the visitor's draft, selected piece and page.
  const refreshedToken = useRef(refreshToken);
  useEffect(() => {
    if (refreshToken === refreshedToken.current) return;
    refreshedToken.current = refreshToken;
    queueMicrotask(() => {
      setSendError('');
      setStageRefresh(value => value + 1);
      sessionReady.current = null;
      prepareSession().catch(error => setSendError(error.message));
      if (activeChatId) fetch(`/api/chats/${activeChatId}/messages`).then(res => res.ok ? res.json() : null).then(list => { if (Array.isArray(list)) setMessages(list); }).catch(() => {});
    });
  }, [refreshToken, prepareSession, activeChatId]);

  useEffect(() => {
    if (!prefill) return;
    handleSend(prefill);
    onPrefillConsumed();
  }, [prefill]);

  const stoneDraft=useRef<{question:string;id:string}|null>(null);
  useEffect(() => {
    if (!draft) return;
    stoneDraft.current=assetId?.startsWith('stone-')?{question:draft,id:assetId}:null;
    queueMicrotask(() => setInput(draft));
    onDraftConsumed();
  }, [draft]);

  async function loadChat(id: string) {
    setActiveChatId(id);
    setChatLoading(true);
    try {
      const res = await fetch(`/api/chats/${id}/messages`);
      if (res.ok) setMessages(await res.json());
    } catch {}
    setChatLoading(false);
  }

  async function ensureChat(): Promise<string> {
    if (activeChatId) return activeChatId;
    await prepareSession();
    const res = await fetch("/api/chats", { method: "POST" });
    if (!res.ok) throw new Error((await res.json()).error || "Could not start a private conversation");
    const chat: ChatHistory = await res.json();
    setChats(p => [chat, ...p]);
    setActiveChatId(chat.id);
    return chat.id;
  }

  async function handleSend(text?: string) {
    const rawMsg = (text || input).trim();
    // A picture of any piece (from the internet, or their own) becomes a made-to-order card at once, one per picture;
    // the picture stays on this device until the customer asks for a price.
    if (attachments.length && !text) {
      const stamp = Date.now(), pictures = attachments;
      setAttachments([]); setInput(''); setSendError('');
      setMessages(previous => [...previous,
        ...(rawMsg ? [{ id: `local-user-${stamp}`, chat_id: activeChatId ?? 'local', role: 'user' as const, text: rawMsg, thinking: '', created_at: new Date(stamp).toISOString() }] : []),
        ...pictures.map((a, i) => ({ id: `local-photo-${stamp}-${i}`, chat_id: activeChatId ?? 'local', role: 'assistant' as const, text: '', thinking: '', created_at: new Date(stamp + 1 + i).toISOString(),
          photo: { file: a.file, url: a.url, text: rawMsg } })),
      ]);
      hapticTap();
      return;
    }
    // While SAME is still answering, a design change ("make it platinum") still shows at once; anything else waits.
    const busy = sending.current;
    if (!rawMsg || (busy && !customiseFromChat(rawMsg, designing.current) && !bespokeRingFromChat(rawMsg, bespokeRing.current))) return;
    const query = deepThink ? `Consider this carefully and give a concise answer: ${rawMsg}` : rawMsg;
    if (query.length > 4000) { setSendError('Please shorten your message before sending.'); return; }

    // Designing a piece in words is local too: the card appears at once, whether or not SAME is reachable.
    // a ring beyond the house's ten (a marquise on a knife-edge band, six claws, an opal...) is a bespoke order
    const asked = customiseFromChat(rawMsg, designing.current);
    const ring = (!asked || asked.category === 'ring') && !(asked && /^(K|S)\d/.test(asked.code)) ? bespokeRingFromChat(rawMsg, bespokeRing.current) : null;
    const bespoke = ring && (ring.beyond.length || ring.notes.length) ? ring : null;
    bespokeRing.current = ring ?? (asked ? null : bespokeRing.current);
    const custom = bespoke ? bespoke.closest : asked;
    const shownLocally = !!custom;
    if (custom) {
      designing.current = custom; setDesignShown(custom); setShownIsClosest(!!bespoke);
      const stamp = Date.now();
      setInput(''); setSendError('');
      setMessages(previous => [...previous,
        { id: `local-user-${stamp}`, chat_id: activeChatId ?? 'local', role: 'user', text: rawMsg, thinking: '', created_at: new Date(stamp).toISOString() },
        { id: `local-design-${stamp}`, chat_id: activeChatId ?? 'local', role: 'assistant', text: '', thinking: '', created_at: new Date(stamp + 1).toISOString(), custom, ...(bespoke ? { bespoke } : {}) },
      ]);
    }
    // Visual intent is local and independent of Appwrite/Dify availability.
    const intent = parseAssetSelection(rawMsg, selectedAssetId);
    const catalogueId=stoneDraft.current?.question===rawMsg?stoneDraft.current.id:null;
    // a piece described in words is a design, not a request to see a stone ("rose gold… a ruby" is not a rose-coloured ruby)
    const clarification = catalogueId || custom ? null : assetSelectionMessage(intent);
    if (clarification) {
      const stamp = Date.now();
      setInput('');
      setSendError('');
      setMessages(previous => [...previous,
        { id: `local-user-${stamp}`, chat_id: activeChatId ?? 'local', role: 'user', text: rawMsg, thinking: '', created_at: new Date(stamp).toISOString() },
        { id: `local-assistant-${stamp}`, chat_id: activeChatId ?? 'local', role: 'assistant', text: clarification, thinking: '', created_at: new Date(stamp + 1).toISOString() },
      ]);
      return;
    }
    // asking to see a stone or the house ring (and not designing a piece) brings the stone stage back
    if (!custom && (catalogueId || intent.kind === 'select' || intent.kind === 'ring')) setDesignShown(null);
    const requestedAssetId = catalogueId ?? (intent.kind === 'select' || intent.kind === 'ring' ? intent.assetId : selectedAssetId);
    if (catalogueId || intent.kind === 'select' || intent.kind === 'ring') selectStageAsset(requestedAssetId);
    const localViewerAction = parseViewerIntent(rawMsg);
    if (localViewerAction) setStageCommand({ id: Date.now(), value: localViewerAction });
    const requestSelectionVersion = selectionVersion.current;
    // the design is on screen; SAME hears about it once the earlier answer is in (one conversation, one question at a time)
    if (busy) return;

    sending.current = true; setTyping(true); setSendError('');
    let stored = false;
    try {
      const chatId = await ensureChat();
      const userRes = await fetch(`/api/chats/${chatId}/messages`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'user', text: rawMsg }),
      });
      const userMsg = await userRes.json();
      if (!userRes.ok) throw new Error(userMsg.error || 'Could not save your message');
      stored = true; setInput(''); if (!shownLocally) setMessages(previous => [...previous, userMsg]);
      const response = await fetch('/api/ames', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, chatId, assetId: requestedAssetId, lang: readLanguage(), context: (() => { try { return [bespokeRing.current && (bespokeRing.current.beyond.length || bespokeRing.current.notes.length) ? `Designing now in this chat: ${bespokeLine(bespokeRing.current)} (closest house ring: ${bespokeRing.current.closest.name})` : designing.current ? `Designing now in this chat: ${customisationLine(designing.current)}` : '', sameContext(localStorage.getItem('ames-wishlist'), localStorage.getItem('ames-my-collections'))].filter(Boolean).join('. '); } catch { return ''; } })() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'SAME is temporarily unavailable');
      // A delayed response may answer in text, but cannot restore an older stage or camera action.
      if (selectionVersion.current === requestSelectionVersion) {
        const remoteSelection = validatedAssetSelection(data.asset_selection);
        if (remoteSelection) selectStageAsset(remoteSelection.assetId);
        if (data.viewer_action !== undefined) setStageCommand({ id: Date.now(), value: data.viewer_action });
      }
      if (data.message) setMessages(previous => [...previous, data.message]);
    } catch (error) {
      // a piece designed in the chat is already on screen: SAME's answer is a bonus, not the result
      if (!shownLocally) { setSendError(error instanceof Error ? error.message : 'Please try again shortly'); if (!stored) setInput(rawMsg); }
    } finally {
      sending.current = false; setTyping(false);
      fetch('/api/chats').then(r => r.ok ? r.json() : []).then(setChats).catch(() => {});
    }
  }

  return (
    <div data-chat-panel className="flex flex-col" style={{ height: '100dvh', overflow: 'hidden', background: 'transparent', position: 'relative' }}>

      {sendError && <p role="alert" className="absolute top-20 left-4 right-4 z-30 rounded-lg bg-[#082820] p-3 text-sm text-white">{sendError}</p>}

      {chatStarted ? (
        /* === CHAT MODE === */
        <div className="relative flex-1 flex flex-col min-h-0" style={{ paddingTop: 88 }}>
          {/* The answer mode floats over the stage's top-left corner, just below the page tabs (Dec 2026: as a header
              row it sat under the tabs, where it could not be seen or tapped); the stage's ••• menu has the top right. */}
          <div className="absolute left-4 z-20 flex items-center" style={{ top: 92 }}>
            <div className="flex gap-1.5" role="group" aria-label="Answer mode">
              <button onClick={() => setMode("instant")} aria-pressed={mode === "instant"} className="ames-pill px-3 min-h-8 rounded-full text-[11px]">Instant</button>
              <button onClick={() => setMode("expert")} aria-pressed={mode === "expert"} className="ames-pill px-3 min-h-8 rounded-full text-[11px]">Expert</button>
            </div>
          </div>

          {designShown ? <ChatDesignStage custom={designShown} closest={shownIsClosest} />
            : <ChatVisualStage key={`${selectedAssetId ?? 'default'}-${stageRefresh}`} command={stageCommand} assetId={pieceChosen ? selectedAssetId : null} active={stageActive} compact />}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
            <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
              {messages.map((m) => (
                <div key={m.id} className="space-y-2">
                  <div className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    {m.role === "assistant" && (
                      <div style={{ width: 24, height: 24, flexShrink: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 8, marginTop: 2, background: '#F5F4F2', border: '1px solid rgba(23,23,23,0.08)' }}>
                        <svg viewBox="0 0 24 24" fill="none" style={{ width: 12, height: 12 }}><path d="M12 2L22 9L12 22L2 9L12 2Z" stroke="#A6A6AB" strokeWidth="1.5" fill="none" /></svg>
                      </div>
                    )}
                    {m.custom || m.photo ? <ChatDesignCard custom={m.custom} bespoke={m.bespoke} photo={m.photo} onOpen={onOpenDesign}
                      onChange={c => { designing.current = c; setDesignShown(c); setShownIsClosest(false); }} /> :
                    <div data-chat-message={m.role} data-no-translate className="max-w-[85%]" style={{ padding: '10px 14px', fontSize: 14, lineHeight: 1.45, fontWeight: 400, ...(m.role === 'user' ? { background: 'rgba(236,246,242,0.92)', color: '#08231e', borderRadius: '18px 18px 4px 18px' } : { background: 'rgba(4,31,27,0.58)', border: '1px solid rgba(235,247,243,0.14)', color: '#ffffff', borderRadius: '18px 18px 18px 4px' }) }}>
                      {m.role === 'assistant' ? customerAnswer(m.text) : m.text}
                    </div>}
                  </div>
                </div>
              ))}
              {typing && (
                <div className="flex justify-start">
                  <div style={{ width: 24, height: 24, flexShrink: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 8, marginTop: 2, background: '#F5F4F2', border: '1px solid rgba(23,23,23,0.08)' }}>
                    <svg viewBox="0 0 24 24" fill="none" style={{ width: 12, height: 12 }}><path d="M12 2L22 9L12 22L2 9L12 2Z" stroke="#A6A6AB" strokeWidth="1.5" fill="none" /></svg>
                  </div>
                  <div style={{ background: '#FCFCFB', borderRadius: '16px 16px 16px 4px', padding: '10px 14px', display: 'flex', gap: 4, border: '1px solid rgba(23,23,23,0.08)' }}>
                    <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "#A6A6AB", animationDelay: "0ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "#A6A6AB", animationDelay: "150ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "#A6A6AB", animationDelay: "300ms" }} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Composer — floating Claude-style card */}
          <div className="shrink-0 px-4 pb-4 pt-2" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
            <div className="mx-auto" style={{ maxWidth: 680 }}>
              {hasAmesReply && (
                <div className="text-center mb-2">
                  <a href="https://wa.me/26772839152" target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: '#A6A6AB', textDecoration: 'none', fontWeight: 400 }}>Talk to a human on WhatsApp</a>
                </div>
              )}
              {attachments.length > 0 && (
                <div className="flex gap-2 mb-2 px-1 overflow-x-auto">
                  {attachments.map((a) => (
                    <div key={a.id} className="relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={a.url} alt={a.name} style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 12, border: '1px solid rgba(235,247,243,0.22)' }} />
                      <button type="button" aria-label={`Remove ${a.name}`} onClick={() => removeAttachment(a.id)}
                        style={{ position: 'absolute', top: -5, right: -5, width: 19, height: 19, borderRadius: '50%', background: 'rgba(3,24,21,0.95)', border: '1px solid rgba(235,247,243,0.35)', color: '#fff', fontSize: 11, lineHeight: '17px', cursor: 'pointer', padding: 0 }}>&times;</button>
                    </div>
                  ))}
                </div>
              )}
              <div data-chat-surface style={{ background: 'rgba(3,24,21,0.62)', border: '1px solid rgba(235,247,243,0.14)', borderRadius: 24, boxShadow: '0 8px 30px rgba(0,0,0,0.18)', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
                <button type="button" aria-label="Attach a photo" onClick={() => fileRef.current?.click()} className="ames-pill" style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#dceee8" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><path d="M12 8v8M8 12h8" /></svg>
                </button>
                <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }}
                  onChange={(e) => { addAttachments(e.target.files); e.target.value = ''; }} />
                <input aria-label="Message SAME" maxLength={4000} ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); handleSend(); } }} placeholder="Ask SAME anything…" data-chat-input className="flex-1 min-w-0 bg-transparent outline-none border-none" style={{ fontSize: 16, fontWeight: 500, color: '#ffffff', lineHeight: 1.4, letterSpacing: '.01em' }} />
                <button aria-label="Send message" onClick={() => handleSend()} disabled={(!input.trim() && !attachments.length) || typing} className="ames-pill" aria-pressed={input.trim() || attachments.length ? true : undefined} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#eef5f2" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* === EMPTY STATE — Claude-mobile minimalism === */
        /* The fixed top bar and page tabs cover the first 84px, so centre the piece in the visible area below them. */
        <div data-chat-empty-stage className="flex-1 flex flex-col items-center justify-center px-6" style={{ background: 'transparent', paddingTop: 84 }}>

          <ChatVisualStage key={`${selectedAssetId ?? 'default'}-${stageRefresh}`} command={stageCommand} assetId={pieceChosen ? selectedAssetId : null} active={stageActive} />
        </div>
      )}

      {/* Floating bottom input card — Claude style */}
      {!chatStarted && (
        // held at the bottom of the screen, always in reach: on a short screen the diamond's cut and voice choices used to
        // push it out of sight (owner, 22 Dec 2026: "there is no button to chat")
        <div className="shrink-0 px-4 pb-4" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))', position: 'sticky', bottom: 0, zIndex: 5 }} data-chat-composer>
          <div className="mx-auto" style={{ maxWidth: 360 }}>
            {/* Floating card */}
            {attachments.length > 0 && (
                <div className="flex gap-2 mb-2 px-1 overflow-x-auto">
                  {attachments.map((a) => (
                    <div key={a.id} className="relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={a.url} alt={a.name} style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 12, border: '1px solid rgba(235,247,243,0.22)' }} />
                      <button type="button" aria-label={`Remove ${a.name}`} onClick={() => removeAttachment(a.id)}
                        style={{ position: 'absolute', top: -5, right: -5, width: 19, height: 19, borderRadius: '50%', background: 'rgba(3,24,21,0.95)', border: '1px solid rgba(235,247,243,0.35)', color: '#fff', fontSize: 11, lineHeight: '17px', cursor: 'pointer', padding: 0 }}>&times;</button>
                    </div>
                  ))}
                </div>
              )}
              <div data-chat-surface style={{ background: 'rgba(3,24,21,0.62)', border: '1px solid rgba(235,247,243,0.14)', borderRadius: 24, boxShadow: '0 8px 30px rgba(0,0,0,0.18)', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <button type="button" aria-label="Attach a photo" onClick={() => fileRef.current?.click()} className="ames-pill" style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#dceee8" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><path d="M12 8v8M8 12h8" /></svg>
              </button>
              <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }}
                onChange={(e) => { addAttachments(e.target.files); e.target.value = ''; }} />
              <input aria-label="Message SAME" maxLength={4000} ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); handleSend(); } }} placeholder="Ask SAME anything…" data-chat-input className="flex-1 min-w-0 bg-transparent outline-none border-none" style={{ fontSize: 16, fontWeight: 500, color: '#ffffff', lineHeight: 1.4, letterSpacing: '.01em' }} />
              <button aria-label="Send message" onClick={() => handleSend()} disabled={(!input.trim() && !attachments.length) || typing} className="ames-pill" aria-pressed={input.trim() || attachments.length ? true : undefined} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#eef5f2" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
