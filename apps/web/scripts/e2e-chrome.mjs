#!/usr/bin/env node
/**
 * 真实 Chrome 端到端实测（无头）：在 http:// 预览与 file:// 本地文件两种协议下，
 * 验证单文件 dist/index.html：
 *   - securitypolicyviolation / console.error / pageerror 均为 0；
 *   - Network 面板（含静态加载后的一切交互）零外部请求；
 *   - 排盘切换、神煞/课体/类象抽屉、Dexie 读写、JSON 导入导出、长图导出 PNG、Prompt 复制可用；
 *   - 360px 与 1440px 布局零溢出、核心盘面坐标零跳动。
 *
 * 用法：node scripts/e2e-chrome.mjs [--keep-open]
 * 依赖：仅 Node 22 内置 WebSocket + Chrome DevTools Protocol，无第三方包。
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createServer as createTcpServer } from 'node:net';
import { readFile, mkdtemp, rm, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const distDir = join(root, 'apps', 'web', 'dist');
const indexHtml = join(distDir, 'index.html');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const { resolve: res, reject: rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else {
        for (const l of this.listeners) l(msg);
      }
    };
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => {
      ws.onopen = () => res();
      ws.onerror = (e) => rej(new Error('WebSocket 连接失败: ' + String(e?.message ?? '')));
    });
    return new CDP(ws);
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          rej(new Error('CDP 超时: ' + method));
        }
      }, 60000);
    });
  }
  on(fn) {
    this.listeners.push(fn);
  }
  close() {
    try {
      this.ws.close();
    } catch {
      /* ignore */
    }
  }
}

async function waitForDevtools(port, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) return await r.json();
    } catch {
      /* retry */
    }
    await sleep(200);
  }
  throw new Error('Chrome DevTools 端点未就绪');
}

function startStaticServer(dir) {
  return new Promise((res) => {
    // frame-ancestors 仅在 HTTP 响应头生效；file:// 场景由浏览器自身隔离框架。
    const headers = { 'content-security-policy': "frame-ancestors 'none'" };
    const server = createServer(async (req, rq) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        let p = decodeURIComponent(url.pathname);
        if (p === '/' || p === '') p = '/index.html';
        const file = join(dir, p);
        if (!existsSync(file)) {
          rq.writeHead(404).end('not found');
          return;
        }
        const body = await readFile(file);
        rq.writeHead(200, {
          ...headers,
          'content-type': MIME[extname(file)] ?? 'application/octet-stream',
        }).end(body);
      } catch (e) {
        rq.writeHead(500).end(String(e));
      }
    });
    server.listen(0, '127.0.0.1', () => {
      res({ server, port: server.address().port });
    });
  });
}

const EVAL = async (cdp, expression, awaitPromise = true) => {
  const r = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise,
    returnByValue: true,
    userGesture: true,
  });
  if (r.exceptionDetails) {
    throw new Error('页面内异常: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
  }
  return r.result?.value;
};

function allocateDebugPort() {
  return new Promise((resolve, reject) => {
    const probe = createTcpServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

async function runMode(mode, url, chromePath, port, report) {
  const profile = await mkdtemp(join(tmpdir(), 'renscope-e2e-'));
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--metrics-recording-only',
      '--mute-audio',
      ...(process.platform === 'win32' ? [] : ['--no-sandbox']),
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${port}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  const out = { mode, url, consoleErrors: [], pageErrors: [], cspViolations: [], requests: [], steps: [] };
  let cdp = null;
  try {
    await waitForDevtools(port);
    const targetRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    const target = await targetRes.json();
    cdp = await CDP.connect(target.webSocketDebuggerUrl);

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');

    // 在页面脚本之前注册 CSP 违规与错误捕获
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__e2e = { csp: [], errors: [] };
        document.addEventListener('securitypolicyviolation', (e) => {
          window.__e2e.csp.push({
            directive: e.effectiveDirective || e.violatedDirective,
            blocked: e.blockedURI,
            line: e.lineNumber,
          });
        });
        window.addEventListener('error', (e) => {
          window.__e2e.errors.push(String(e.message || e.error));
        });
        window.addEventListener('unhandledrejection', (e) => {
          window.__e2e.errors.push('unhandledrejection: ' + String(e.reason));
        });
      `,
    });

    cdp.on((msg) => {
      if (msg.method === 'Runtime.consoleAPICalled' && (msg.params?.type === 'error' || msg.params?.type === 'assert')) {
        out.consoleErrors.push((msg.params.args ?? []).map((a) => a.value ?? a.description ?? '').join(' '));
      }
      if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
        out.consoleErrors.push('[log] ' + msg.params.entry.text);
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        out.pageErrors.push(msg.params?.exceptionDetails?.exception?.description ?? msg.params?.exceptionDetails?.text);
      }
      if (msg.method === 'Network.requestWillBeSent') {
        out.requests.push(msg.params?.request?.url ?? '');
      }
    });

    const loaded = new Promise((res) => {
      const fn = (msg) => {
        if (msg.method === 'Page.loadEventFired') {
          res(true);
        }
      };
      cdp.on(fn);
    });
    await cdp.send('Page.navigate', { url });
    await loaded;
    await sleep(900); // 等待 React 首屏与 IndexedDB 初始化

    const step = async (name, fn) => {
      try {
        const value = await fn();
        out.steps.push({ name, ok: true, value });
        return value;
      } catch (e) {
        out.steps.push({ name, ok: false, error: e instanceof Error ? e.message : String(e) });
        return undefined;
      }
    };

    // 1. 首屏与核心方盘
    await step('渲染十二宫', async () => {
      const n = await EVAL(cdp, 'document.querySelectorAll(".ring .cell").length');
      if (n !== 12) throw new Error('方盘宫位数异常: ' + n);
      return n;
    });
    await step('四课三传信息齐全', async () => {
      const txt = await EVAL(cdp, 'document.querySelector(".info")?.innerText ?? ""');
      for (const k of ['日干支', '月将', '占时', '课体', '神煞', '年柱']) {
        if (!txt.includes(k)) throw new Error('缺少信息项: ' + k);
      }
      return txt.length;
    });

    // 2. 神煞层与课体
    await step('神煞层可开关且显示落宫神煞', async () => {
      const r = await EVAL(cdp, `(() => {
        const labels = [...document.querySelectorAll('.layer-bar label')];
        const target = labels.find(l => l.textContent.includes('神煞'));
        if (!target) throw new Error('未找到神煞开关');
        const input = target.querySelector('input');
        input.click();
        return new Promise(res => setTimeout(() => {
          const tags = [...document.querySelectorAll('.ring .tag-shensha')].map(t => t.textContent);
          res({ checked: input.checked, tags: tags.slice(0, 8), total: tags.length });
        }, 250));
      })()`);
      if (!r.total) throw new Error('神煞层无任何神煞标签');
      return r;
    });
    await step('课体已扩展（含课体串）', async () => {
      const txt = await EVAL(cdp, 'document.querySelector(".info")?.innerText ?? ""');
      const m = txt.match(/课体\s*([^\n]*)/);
      if (!m) throw new Error('未找到课体');
      return m[1].trim();
    });

    // 3. 点击宫位 → 关系面板显示该宫神煞
    await step('点击宫位联动关系与神煞', async () => {
      const r = await EVAL(cdp, `(() => {
        const cells = [...document.querySelectorAll('.ring .cell')];
        const cell = cells.find(c => c.querySelector('.tag-shensha')) ?? cells[0];
        cell.click();
        return new Promise(res => setTimeout(() => {
          const rel = document.querySelector('.relation-panel')?.innerText ?? '';
          res(rel.slice(0, 200));
        }, 250));
      })()`);
      if (!r.includes('已选')) throw new Error('关系面板未联动');
      return r;
    });

    // 4. 类象百科抽屉
    await step('类象百科抽屉可开可合', async () => {
      const r = await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('类象百科'));
        if (!btn) throw new Error('未找到类象百科按钮');
        btn.click();
        return new Promise(res => setTimeout(() => {
          const drawer = document.querySelector('.lexicon-drawer');
          const text = drawer?.innerText ?? '';
          const has = text.includes('贵人') && text.includes('登明') && text.includes('应期');
          const details = drawer?.querySelectorAll('details').length ?? 0;
          res({ has, details, len: text.length });
        }, 300));
      })()`);
      if (!r.has) throw new Error('百科内容缺失');
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.lexicon-drawer button')].find(b => b.textContent.includes('关闭'));
        btn?.click();
        return true;
      })()`);
      return r;
    });

    // 5. 隐私与声明
    await step('隐私与声明常驻入口与内容', async () => {
      const r = await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('隐私与声明'));
        if (!btn) throw new Error('未找到隐私与声明入口');
        btn.click();
        return new Promise(res => setTimeout(() => {
          const modal = document.querySelector('.modal');
          const text = modal?.innerText ?? '';
          res({
            hasLocal: text.includes('IndexedDB'),
            hasCsp: text.includes("connect-src 'none'"),
            hasScope: text.includes('不构成医疗'),
          });
        }, 300));
      })()`);
      if (!r.hasLocal || !r.hasCsp || !r.hasScope) throw new Error('隐私声明内容不完整: ' + JSON.stringify(r));
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.modal button')].find(b => b.textContent.includes('关闭'));
        btn?.click();
        return true;
      })()`);
      return r;
    });

    // 6. Dexie 写入（保存复盘记录）
    await step('Dexie 写入并出现在历史列表', async () => {
      const r = await EVAL(cdp, `(() => {
        const ta = document.querySelector('.archive-panel textarea');
        const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        setter.call(ta, 'E2E 实测占问');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        const btn = [...document.querySelectorAll('.archive-panel button')].find(b => b.textContent.includes('保存到历史'));
        if (!btn) throw new Error('未找到保存按钮');
        btn.click();
        return new Promise(res => setTimeout(() => {
          const items = document.querySelectorAll('.history-list .history-item').length;
          const msg = document.querySelector('.archive-msg')?.textContent ?? '';
          res({ items, msg });
        }, 1200));
      })()`);
      if (!r.items) throw new Error('历史列表未新增记录');
      return r;
    });

    // 7. JSON 导出 → 真实下载 → 再导入（零信任校验路径，端到端闭环）
    await step('JSON 导出为真实文件', async () => {
      await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile });
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.archive-panel button')].find(b => b.textContent.includes('导出当前盘 JSON'));
        btn?.click();
        return true;
      })()`);
      let files = [];
      for (let i = 0; i < 40; i++) {
        await sleep(250);
        files = (await readdir(profile)).filter((f) => f.endsWith('.json'));
        if (files.length > 0) break;
      }
      if (files.length === 0) throw new Error('未产生导出文件');
      out.exportedFile = files[0];
      return files[0];
    });
    await step('导出的 JSON 可被重新导入且 hash 校验通过（不误判篡改）', async () => {
      const tmpFile = join(profile, out.exportedFile);
      const doc = await cdp.send('DOM.getDocument');
      const node = await cdp.send('DOM.querySelector', {
        nodeId: doc.root.nodeId,
        selector: '.archive-panel input[type=file]',
      });
      await cdp.send('DOM.setFileInputFiles', { nodeId: node.nodeId, files: [tmpFile] });
      await sleep(1200);
      const msg = await EVAL(cdp, 'document.querySelector(".archive-msg")?.textContent ?? ""');
      if (!msg.includes('导入成功')) throw new Error('导入失败: ' + msg);
      if (msg.includes('篡改')) throw new Error('合法快照被误判为篡改: ' + msg);
      // 同 hash 快照按不可变规则跳过也是正确结果，不视为导入失败。
      if (
        !/导入成功：1 份 Pan 快照/.test(msg) &&
        !/导入成功：0 份 Pan 快照.*已跳过 1 份同 hash 快照/.test(msg)
      ) {
        throw new Error('导入条数异常: ' + msg);
      }
      return msg;
    });

    // 8. 长图导出 PNG
    await step('长图导出 PNG', async () => {
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.archive-panel button')].find(b => b.textContent.includes('导出长图'));
        btn?.click();
        return true;
      })()`);
      await sleep(400);
      const r = await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.modal button')].find(b => b.textContent.includes('生成并下载 PNG'));
        if (!btn) throw new Error('未找到 PNG 导出按钮');
        btn.click();
        return new Promise(res => setTimeout(() => {
          const modal = document.querySelector('.modal');
          const msg = modal?.querySelector('.archive-msg')?.textContent ?? '';
          res(msg || ('无反馈:' + (modal?.innerText ?? '').slice(0, 160)));
        }, 5000));
      })()`);
      if (!r.includes('已导出 PNG') && !r.includes('导出失败')) throw new Error('PNG 导出无反馈: ' + r);
      if (r.includes('导出失败')) throw new Error(r);
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.modal button')].find(b => b.textContent.includes('关闭'));
        btn?.click();
        return true;
      })()`);
      return r;
    });

    // 9. Prompt 复制
    await step('Prompt 生成与复制', async () => {
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.archive-panel button')].find(b => b.textContent.includes('复制 Prompt'));
        btn?.click();
        return true;
      })()`);
      await sleep(400);
      const r = await EVAL(cdp, `(() => {
        const ta = document.querySelector('.prompt-text');
        const text = ta?.value ?? '';
        const btn = [...document.querySelectorAll('.modal button')].find(b => b.textContent.includes('复制 Prompt'));
        btn?.click();
        return new Promise(res => setTimeout(() => {
          res({ len: text.length, hasSection: text.includes('## 三、四课'), hint: document.querySelector('.modal .hint')?.textContent ?? '' });
        }, 800));
      })()`);
      if (!r.hasSection) throw new Error('Prompt 内容缺失');
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.modal button')].find(b => b.textContent.includes('关闭'));
        btn?.click();
        return true;
      })()`);
      return r;
    });

    // 9b. 参考批语抽屉：开合零坐标跳动 / 关键词导航 / 复制
    await step('参考批语抽屉可开合且方盘坐标不跳动', async () => {
      const r = await EVAL(cdp, `(() => {
        const snap = () => [...document.querySelectorAll('.ring .cell')].map(c => [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight]);
        const before = snap();
        const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '参考批语');
        if (!btn) throw new Error('未找到参考批语按钮');
        btn.click();
        return new Promise(res => setTimeout(() => {
          const after = snap();
          const text = document.querySelector('.reading-drawer')?.innerText ?? '';
          res({
            stable: JSON.stringify(before) === JSON.stringify(after),
            hasZong: text.includes('宗门与课体'),
            hasChuan: text.includes('三传走势'),
            hasDisc: text.includes('参考声明'),
            len: text.length,
          });
        }, 350));
      })()`);
      if (!r.stable) throw new Error('打开批语抽屉后核心方盘坐标发生跳动');
      if (!r.hasZong || !r.hasChuan || !r.hasDisc) throw new Error('批语内容缺失: ' + JSON.stringify(r));
      return r;
    });
    await step('批语关键词导航与一键复制', async () => {
      const r = await EVAL(cdp, `(() => {
        const drawer = document.querySelector('.reading-drawer');
        const input = drawer?.querySelector('input');
        if (!input) throw new Error('未找到关键词输入');
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, '求财');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return new Promise(res => setTimeout(() => {
          const text = document.querySelector('.reading-drawer')?.innerText ?? '';
          const btn = [...document.querySelectorAll('.reading-drawer button')].find(b => b.textContent.includes('一键复制'));
          btn?.click();
          setTimeout(() => {
            res({
              hasFocus: text.includes('占问聚焦') && text.includes('妻财'),
              msg: document.querySelector('.reading-drawer .hint[role=status]')?.textContent ?? '',
            });
          }, 500);
        }, 400));
      })()`);
      if (!r.hasFocus) throw new Error('关键词导航未生效');
      if (!r.msg) throw new Error('一键复制无反馈');
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.reading-drawer button')].find(b => b.textContent.includes('关闭'));
        btn?.click();
        return true;
      })()`);
      return { hasFocus: r.hasFocus, msg: r.msg };
    });
    await step('长图可选附带总评摘要（只读派生）', async () => {
      const r = await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.archive-panel button')].find(b => b.textContent.includes('导出长图'));
        btn?.click();
        return new Promise(res => setTimeout(() => {
          const cb = [...document.querySelectorAll('.modal label.check')].find(l => l.textContent.includes('总评摘要'));
          const input = cb?.querySelector('input');
          if (!input) { res({ found: false }); return; }
          input.click();
          setTimeout(() => {
            const summary = document.querySelector('.poster .poster-reading')?.innerText ?? '';
            const modalText = document.querySelector('.modal')?.innerText ?? '';
            res({ found: true, hasSummary: summary.length > 10, modalMentions: modalText.includes('总评摘要'), len: summary.length });
          }, 300);
        }, 300));
      })()`);
      if (!r.found || !r.hasSummary || !r.modalMentions) throw new Error('总评摘要未接入长图: ' + JSON.stringify(r));
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('.modal button')].find(b => b.textContent.includes('关闭'));
        btn?.click();
        return true;
      })()`);
      return r;
    });

    // 10. 排盘切换（切换口径 → 盘面变化但坐标不变）
    await step('切换口径后重排且方盘坐标不跳动', async () => {
      // 用方盘内相对坐标（offsetLeft/offsetTop）比对：页面整体位移（口径面板展开）不算盘面跳动
      const before = await EVAL(cdp, `(() => [...document.querySelectorAll('.ring .cell')].map(c => [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight]))()`);
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('口径参数'));
        btn?.click();
        return true;
      })()`);
      await sleep(300);
      const changed = await EVAL(cdp, `(() => {
        const sel = [...document.querySelectorAll('.rule-grid select')].find(s => [...s.options].some(o => o.textContent.includes('见机直取')));
        if (!sel) return false;
        sel.value = 'jianji-direct';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      })()`);
      await sleep(700);
      const after = await EVAL(cdp, `(() => [...document.querySelectorAll('.ring .cell')].map(c => [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight]))()`);
      if (changed) {
        const same = JSON.stringify(before) === JSON.stringify(after);
        if (!same) throw new Error('方盘坐标发生跳动: ' + JSON.stringify(before) + ' vs ' + JSON.stringify(after));
      }
      await EVAL(cdp, `(() => {
        const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '收起');
        btn?.click();
        return true;
      })()`);
      await sleep(400);
      return { changed, stable: true };
    });

    // 10b. 语言：手动切繁体并还原（自动检测由单测覆盖）
    await step('界面可手动切换繁体并还原（全站生效）', async () => {
      const r = await EVAL(cdp, `(() => {
        const sel = document.querySelector('.lang-pick select');
        if (!sel) throw new Error('未找到语言选择器');
        const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
        const fire = (v) => { setter.call(sel, v); sel.dispatchEvent(new Event('change', { bubbles: true })); };
        fire('hant');
        return new Promise(res => setTimeout(() => {
          const gi = document.documentElement.lang;
          const nav = document.querySelector('.top-actions')?.innerText ?? '';
          const title = document.title;
          const ls = localStorage.getItem('renscope-lang');
          const hasTradBtn = [...document.querySelectorAll('button')].some(b => b.textContent.includes('參考批語'));
          fire('sans');
          setTimeout(() => {
            const backLang = document.documentElement.lang;
            const navBack = document.querySelector('.top-actions')?.innerText ?? '';
            res({ gi, nav, title, ls, hasTradBtn, backLang, navBack });
          }, 400);
        }, 500));
      })()`);
      if (r.gi !== 'zh-Hant') throw new Error('未切换 html lang: ' + r.gi);
      if (!r.nav.includes('推演軌跡') || !r.hasTradBtn) throw new Error('繁体界面未生效: ' + r.nav.slice(0, 80));
      if (!r.title.includes('觀壬')) throw new Error('标题未繁体: ' + r.title);
      if (r.ls !== 'hant') throw new Error('手动选择未持久化');
      if (r.backLang !== 'zh-Hans') throw new Error('未还原 html lang: ' + r.backLang);
      if (!r.navBack.includes('推演轨迹') || r.navBack.includes('推演軌跡')) throw new Error('未还原简体界面');
      return { tradNav: '推演軌跡', restored: true };
    });

    // 11. 布局：360px 与 1440px 零溢出
    const layout = {};
    for (const [label, width, height] of [['360', 360, 740], ['1440', 1440, 900]]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: width < 700,
      });
      await sleep(500);
      const info = await EVAL(cdp, `(() => {
        const de = document.documentElement;
        const overflow = de.scrollWidth - de.clientWidth;
        const cells = [...document.querySelectorAll('.ring .cell')].map(c => { const r = c.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; });
        return { overflow, cells, bodyScroll: document.body.scrollWidth };
      })()`);
      layout[label] = info;
      if (info.overflow > 1) throw new Error(`${label}px 出现横向溢出 ${info.overflow}px`);
      const w = info.cells.map((c) => c[2]);
      const h = info.cells.map((c) => c[3]);
      out.cellSizes = out.cellSizes ?? {};
      out.cellSizes[label] = { w, h, overflow: info.overflow, scrollWidth: info.bodyScroll };
      if (Math.max(...w) - Math.min(...w) > 1) {
        throw new Error(`${label}px 方盘宽度不一致: ${JSON.stringify(w)}`);
      }
      if (Math.max(...h) - Math.min(...h) > 1) {
        throw new Error(`${label}px 方盘高度不一致: ${JSON.stringify(h)}`);
      }
    }
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    out.layout = layout;

    // 12. 收集 CSP 违规与页面错误
    const csp = await EVAL(cdp, 'window.__e2e ? window.__e2e.csp : []');
    const errs = await EVAL(cdp, 'window.__e2e ? window.__e2e.errors : []');
    out.cspViolations = csp ?? [];
    out.pageErrors = [...out.pageErrors, ...(errs ?? [])];

    // 外部请求判定：仅允许当前协议与本地预览端口
    const origin = mode === 'file' ? 'file://' : `http://127.0.0.1:${out.serverPort}`;
    out.externalRequests = out.requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'));
    out.totalRequests = out.requests.length;
  } finally {
    if (cdp) cdp.close();
    chrome.kill();
    await sleep(400);
    await rm(profile, { recursive: true, force: true });
  }
  return out;
}

async function main() {
  if (!existsSync(indexHtml)) {
    process.stderr.write('未找到 dist/index.html，请先运行 npm run build -w @daliuren/web\n');
    process.exit(1);
  }
  const chromePath = CHROME_CANDIDATES.find((p) => existsSync(p));
  if (!chromePath) {
    process.stderr.write('未找到 Chrome/Edge 可执行文件\n');
    process.exit(1);
  }

  const { server, port } = await startStaticServer(distDir);
  const fileUrl = 'file:///' + indexHtml.replace(/\\/g, '/');
  const httpUrl = `http://127.0.0.1:${port}/index.html`;
  const results = [];
  try {
    for (const [mode, url] of [['http', httpUrl], ['file', fileUrl]]) {
      const debugPort = await allocateDebugPort();
      const out = await runMode(mode, url, chromePath, debugPort, {});
      out.serverPort = port;
      out.externalRequests = out.requests.filter(
        (u) => !u.startsWith(mode === 'file' ? 'file://' : `http://127.0.0.1:${port}`) && !u.startsWith('data:') && !u.startsWith('blob:'),
      );
      results.push(out);
      process.stdout.write(`[${mode}] 步骤 ${out.steps.filter((s) => s.ok).length}/${out.steps.length} 通过；外部请求 ${out.externalRequests.length}；CSP 违规 ${out.cspViolations.length}；console.error ${out.consoleErrors.length}；pageerror ${out.pageErrors.length}\n`);
      for (const s of out.steps) {
        if (!s.ok) process.stdout.write(`   ✗ ${s.name}: ${s.error}\n`);
      }
      for (const c of out.consoleErrors.slice(0, 10)) process.stdout.write(`   console.error: ${c}\n`);
      for (const p of out.pageErrors.slice(0, 10)) process.stdout.write(`   pageerror: ${p}\n`);
      for (const v of out.cspViolations.slice(0, 10)) process.stdout.write(`   csp: ${JSON.stringify(v)}\n`);
      for (const u of out.externalRequests.slice(0, 10)) process.stdout.write(`   external: ${u}\n`);
    }
  } finally {
    server.close();
  }

  const summary = {
    chrome: chromePath,
    distSizeBytes: (await readFile(indexHtml)).length,
    modes: results.map((r) => ({
      mode: r.mode,
      url: r.url,
      steps: r.steps.map((s) => ({ name: s.name, ok: s.ok, error: s.error })),
      consoleErrors: r.consoleErrors,
      pageErrors: r.pageErrors,
      cspViolations: r.cspViolations,
      externalRequests: r.externalRequests,
      totalRequests: r.totalRequests,
      layoutOverflow: { '360': r.layout?.['360']?.overflow, '1440': r.layout?.['1440']?.overflow },
    })),
  };
  await writeFile(join(root, 'apps', 'web', 'e2e-report.json'), JSON.stringify(summary, null, 2), 'utf8');

  const failed =
    results.some(
      (r) =>
        r.steps.some((s) => !s.ok) ||
        r.consoleErrors.length > 0 ||
        r.pageErrors.length > 0 ||
        r.cspViolations.length > 0 ||
        r.externalRequests.length > 0,
    );
  process.stdout.write(failed ? 'E2E 结论：存在失败项\n' : 'E2E 结论：全部通过（零违规 / 零外部请求 / 全部交互可用）\n');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  process.stderr.write('E2E 运行失败: ' + (e instanceof Error ? e.stack : String(e)) + '\n');
  process.exit(1);
});
