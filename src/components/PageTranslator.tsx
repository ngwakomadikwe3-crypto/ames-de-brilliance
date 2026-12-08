'use client';
// The whole app in the visitor's language. Mounted once in the root layout: it watches the page and translates every
// piece of interface text (and placeholder, aria-label, title and alt) as it appears, using, in order,
//   1. the reviewed words in AtelierLanguage (hand-checked, they always win),
//   2. this browser's saved translations (localStorage, per language),
//   3. the house translator (/api/translate), asked in small batches, once per string.
// The English original of every node is kept, so switching back to English, or to another language, is instant.
// Left alone: chat messages, code, inputs, anything marked translate="no", .notranslate or data-no-translate.
// A heading built from styled pieces ("made <span>yours</span>.") is marked data-translate-block: it is translated as one
// sentence, shown in its first piece, the other pieces emptied (word order differs between languages).
import { useEffect, useSyncExternalStore } from 'react';
import { readLanguage, reviewedWords, subscribeLanguage } from './AtelierLanguage';

const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'] as const;
const SKIP = 'script,style,noscript,code,pre,textarea,svg,canvas,select,[translate="no"],.notranslate,[data-no-translate],[contenteditable="true"]';
const STORE = (lang: string) => `ames-translations-v1-${lang}`;

/** Worth translating: has letters, is not a link, an email or a lone brand/code. */
export function translatable(text: string) {
  const s = text.trim();
  if (s.length < 2 || s.length > 400 || !/\p{L}/u.test(s)) return false;
  if (/^(https?:\/\/|www\.)|^[^\s@]+@[^\s@]+$/i.test(s)) return false;
  if (/^(HOUSEofAMES|AMES|SAME|[A-Z]\d{1,2})$/.test(s)) return false;
  return true;
}

class Translator {
  lang = 'en';
  private text = new WeakMap<Text, string>();            // node → its English
  private shown = new WeakMap<Text, string>();           // node → what we last wrote into it
  private attrs = new WeakMap<Element, Record<string, string>>();
  private shownAttrs = new WeakMap<Element, Record<string, string>>();
  private saved: Record<string, string> = {};
  private waiting = new Set<string>();
  private failed = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private observer: MutationObserver | null = null;

  start() {
    if (this.observer) return;
    this.observer = new MutationObserver(records => {
      for (const r of records) {
        if (r.type === 'characterData') this.node(r.target as Text);
        else if (r.type === 'attributes') this.attr(r.target as Element, r.attributeName!);
        else r.addedNodes.forEach(n => this.walk(n));
      }
    });
    this.observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
  }

  setLanguage(lang: string) {
    if (lang === this.lang) return;
    this.lang = lang;
    try { this.saved = lang === 'en' ? {} : JSON.parse(localStorage.getItem(STORE(lang)) || '{}'); } catch { this.saved = {}; }
    this.failed.clear();
    document.documentElement.lang = lang;
    this.walk(document.body);
  }

  private reviewedValues = new WeakMap<object, Set<string>>();
  private alreadyIn(reviewed: Record<string, string>) {
    let set = this.reviewedValues.get(reviewed);
    if (!set) { set = new Set(Object.values(reviewed)); this.reviewedValues.set(reviewed, set); }
    return set;
  }

  private skipped(el: Element | null) { return !el || !!el.closest(SKIP); }

  private lookup(english: string): string | undefined {
    const key = english.trim();
    const reviewed = reviewedWords(this.lang);
    if (this.alreadyIn(reviewed).has(key)) return undefined;         // a component already showed the reviewed word
    const hit = reviewed[key] ?? this.saved[key];
    if (hit === undefined && !this.failed.has(key)) { this.waiting.add(key); this.schedule(); }
    return hit === undefined ? undefined : english.replace(key, hit);   // keep the surrounding spaces
  }

  private block(el: Element) {
    const nodes: Text[] = [];
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) nodes.push(n as Text);
    for (const n of nodes) if (this.shown.get(n) !== n.data) this.text.set(n, n.data);
    const english = nodes.map(n => this.text.get(n)!).join('').replace(/\s+/g, ' ').trim();
    const whole = this.lang === 'en' || !translatable(english) ? undefined : this.lookup(english);
    nodes.forEach((n, i) => {
      const next = whole === undefined ? this.text.get(n)! : (i === 0 ? whole : '');
      this.shown.set(n, next);
      if (n.data !== next) n.data = next;
    });
  }

  private node(n: Text) {
    if (this.skipped(n.parentElement)) return;
    const block = n.parentElement!.closest('[data-translate-block]');
    if (block) return this.block(block);
    const current = n.data;
    if (this.shown.get(n) !== current) this.text.set(n, current);      // new English from the page itself
    const english = this.text.get(n)!;
    const next = this.lang === 'en' || !translatable(english) ? english : (this.lookup(english) ?? english);
    if (next !== current) { this.shown.set(n, next); n.data = next; } else this.shown.set(n, current);
  }

  private attr(el: Element, name: string) {
    if (this.skipped(el)) return;
    const value = el.getAttribute(name);
    if (value === null) return;
    const originals = this.attrs.get(el) ?? {}, shown = this.shownAttrs.get(el) ?? {};
    if (shown[name] !== value) originals[name] = value;
    const english = originals[name];
    const next = this.lang === 'en' || !translatable(english) ? english : (this.lookup(english) ?? english);
    shown[name] = next; this.attrs.set(el, originals); this.shownAttrs.set(el, shown);
    if (next !== value) el.setAttribute(name, next);
  }

  walk(root: Node) {
    if (root.nodeType === Node.TEXT_NODE) return this.node(root as Text);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    const el = root as Element;
    if (this.skipped(el)) return;
    const block = el.closest('[data-translate-block]');
    if (block) return this.block(block);
    for (const a of ATTRS) if (el.hasAttribute(a)) this.attr(el, a);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: n => (n.nodeType === Node.ELEMENT_NODE && (n as Element).matches(SKIP)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.ELEMENT_NODE && (n as Element).matches('[data-translate-block]')) { this.block(n as Element); continue; }
      if (n.nodeType === Node.TEXT_NODE) { if (!(n as Text).parentElement?.closest('[data-translate-block]')) this.node(n as Text); continue; }
      for (const a of ATTRS) if ((n as Element).hasAttribute(a)) this.attr(n as Element, a);
    }
  }

  private schedule() {
    if (this.timer || this.lang === 'en') return;
    this.timer = setTimeout(() => { this.timer = null; void this.ask(); }, 120);
  }

  private async ask() {
    const lang = this.lang, batch = [...this.waiting].slice(0, 60);
    batch.forEach(s => this.waiting.delete(s));
    if (!batch.length || lang === 'en') return;
    const response = await fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang, strings: batch }) }).catch(() => null);
    const body = response?.ok ? await response.json().catch(() => null) : null;
    const got: Record<string, string> = body?.translations ?? {};
    if (lang !== this.lang) return;                                     // the visitor changed language meanwhile
    let added = false;
    for (const s of batch) { if (got[s] && got[s] !== s) { this.saved[s] = got[s]; added = true; } else this.failed.add(s); }
    if (added) {
      try { localStorage.setItem(STORE(lang), JSON.stringify(this.saved)); } catch { /* storage full: this visit still translates */ }
      this.walk(document.body);
    }
    if (this.waiting.size) this.schedule();
  }
}

let translator: Translator | null = null;

export default function PageTranslator() {
  const lang = useSyncExternalStore(subscribeLanguage, readLanguage, () => 'en');
  useEffect(() => {
    translator ??= new Translator();
    translator.start();
    translator.setLanguage(lang);
  }, [lang]);
  return null;
}
