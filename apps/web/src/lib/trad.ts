/**
 * 繁体语言：自动检测 + 手动切换。
 *
 * 方案：内置单字映射（trad-map.ts，源自 OpenCC 并裁剪）+ 少量多字词例外，
 * 通过 DOM 文本节点观察器应用到全站（跳过 script/style/表单值），
 * 不触碰 React 状态、不改动 Pan/存档数据；导出长图按 DOM 渲染自然带出繁体。
 */

import { S2T_FROM, S2T_TO } from './trad-map.js';

export type LangMode = 'auto' | 'sans' | 'hant';

const STORAGE_KEY = 'renscope-lang';
const BASE_TITLE = typeof document !== 'undefined' ? document.title : '观壬 · RenScope';

const MAP = new Map<string, string>();
for (let i = 0; i < S2T_FROM.length; i++) MAP.set(S2T_FROM[i]!, S2T_TO[i]!);

/** 多字词例外（先于单字映射执行；输出均为繁体专用字，不会二次误转） */
const PHRASES: readonly (readonly [string, string])[] = [
  ['复制', '複製'],
  ['重复', '重複'],
  ['关系', '關係'],
  ['吉征', '吉徵'],
  ['农历', '農曆'],
  ['公历', '公曆'],
  ['历法', '曆法'],
  ['标签', '標籤'],
  ['签约', '簽約'],
  ['天后', '\uE000'], // 天将「天后」保护，稍后还原
];

const PROTECT = '\uE000';

/** 简→繁转换（纯函数） */
export function toTrad(text: string): string {
  if (text === '') return text;
  let out = text;
  for (const [a, b] of PHRASES) {
    if (out.includes(a)) out = out.split(a).join(b);
  }
  let converted = '';
  for (const ch of out) converted += MAP.get(ch) ?? ch;
  return converted.split(PROTECT).join('天后');
}

/** 浏览器语言列表 → 是否繁体（纯函数，便于测试） */
export function hantFromLanguages(langs: readonly string[]): boolean {
  const first = langs.find((l) => l.toLowerCase().startsWith('zh'));
  if (!first) return false;
  return /-(tw|hk|mo|hant)\b/i.test(first);
}

const isHantMode = (mode: LangMode): boolean => {
  if (mode === 'hant') return true;
  if (mode === 'sans') return false;
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const langs = nav
    ? (nav.languages && nav.languages.length > 0 ? [...nav.languages] : [nav.language])
    : [];
  return hantFromLanguages(langs);
};

export function getLangMode(): LangMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'sans' || v === 'hant') return v;
  } catch {
    /* ignore */
  }
  return 'auto';
}

export function setLangMode(mode: LangMode): void {
  try {
    if (mode === 'auto') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}

/** 供复制/输入框等脱离 DOM 场景使用：按当前模式决定是否转换 */
export function toTradIfHant(text: string): string {
  return isHantMode(getLangMode()) ? toTrad(text) : text;
}

/* ------------------------------------------------------------------ *
 * DOM 应用层
 * ------------------------------------------------------------------ */

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT']);
const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'] as const;

const origText = new WeakMap<Text, string>();
const lastText = new WeakMap<Text, string>();
const origAttr = new WeakMap<Element, Map<string, string>>();
const lastAttr = new WeakMap<Element, Map<string, string>>();

let observer: MutationObserver | null = null;

function convertTextNode(node: Text): void {
  const parent = node.parentElement;
  if (!parent || SKIP_TAGS.has(parent.tagName)) return;
  const cur = node.nodeValue ?? '';
  const prev = lastText.get(node);
  if (prev === undefined || cur !== prev) origText.set(node, cur);
  const src = origText.get(node) ?? cur;
  const next = toTrad(src);
  lastText.set(node, next);
  if (cur !== next) node.nodeValue = next;
}

function convertAttr(el: Element): void {
  let o = origAttr.get(el);
  let l = lastAttr.get(el);
  if (!o) {
    o = new Map();
    origAttr.set(el, o);
  }
  if (!l) {
    l = new Map();
    lastAttr.set(el, l);
  }
  for (const name of ATTRS) {
    const cur = el.getAttribute(name);
    if (cur === null) continue;
    const prev = l.get(name);
    if (prev === undefined || cur !== prev) o.set(name, cur);
    const src = o.get(name) ?? cur;
    const next = toTrad(src);
    l.set(name, next);
    if (cur !== next) el.setAttribute(name, next);
  }
}

function convertSubtree(root: Node): void {
  if (root.nodeType === 3) {
    convertTextNode(root as Text);
    return;
  }
  if (root.nodeType !== 1) return;
  const el = root as Element;
  if (SKIP_TAGS.has(el.tagName)) return;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n = walker.nextNode();
  while (n) {
    convertTextNode(n as Text);
    n = walker.nextNode();
  }
  if (el.matches('[aria-label],[title],[placeholder],[alt]')) convertAttr(el);
  for (const child of [...el.querySelectorAll('[aria-label],[title],[placeholder],[alt]')]) {
    convertAttr(child);
  }
}

function restoreAll(): void {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n = walker.nextNode();
  while (n) {
    const t = n as Text;
    const last = lastText.get(t);
    const orig = origText.get(t);
    if (last !== undefined && orig !== undefined && t.nodeValue === last) t.nodeValue = orig;
    n = walker.nextNode();
  }
  for (const el of [...document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')]) {
    const l = lastAttr.get(el);
    const o = origAttr.get(el);
    if (!l || !o) continue;
    for (const name of ATTRS) {
      const lastV = l.get(name);
      const origV = o.get(name);
      if (lastV !== undefined && origV !== undefined && el.getAttribute(name) === lastV) {
        el.setAttribute(name, origV);
      }
    }
  }
}

function startObserver(): void {
  if (observer || !document.body) return;
  convertSubtree(document.body);
  observer = new MutationObserver((records) => {
    for (const rec of records) {
      if (rec.type === 'characterData') {
        convertTextNode(rec.target as Text);
      } else if (rec.type === 'childList') {
        for (const node of [...rec.addedNodes]) convertSubtree(node);
      } else if (rec.type === 'attributes' && rec.target.nodeType === 1) {
        convertAttr(rec.target as Element);
      }
    }
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRS],
  });
}

function stopObserver(): void {
  observer?.disconnect();
  observer = null;
  restoreAll();
}

/** 应用语言模式：更新 <html lang>、标题，并启停 DOM 转换 */
export function applyLanguage(mode: LangMode): void {
  if (typeof document === 'undefined') return;
  const hant = isHantMode(mode);
  document.documentElement.lang = hant ? 'zh-Hant' : 'zh-Hans';
  document.title = hant ? toTrad(BASE_TITLE) : BASE_TITLE;
  if (hant) startObserver();
  else stopObserver();
}

/** 自动模式下跟随系统语言变化 */
export function watchSystemLanguage(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (): void => {
    if (getLangMode() === 'auto') onChange();
  };
  window.addEventListener('languagechange', handler);
  return () => window.removeEventListener('languagechange', handler);
}
