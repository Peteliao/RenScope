#!/usr/bin/env node
/**
 * 构建后注入严格 CSP。
 *
 * 做法：读取最终 dist/index.html，逐个内联 <script> 计算其内容的 SHA-256（base64），
 * 以 script-src 哈希白名单放行；脚本标签绝不使用 'unsafe-inline'。
 * 同时保证：
 *   - connect-src 'none'  → 浏览器层面禁止一切网络连接（零外部请求由策略强制保证）；
 *   - default-src 'none'  → 除下列显式放行项外一律拒绝；
 *   - style-src 'unsafe-inline'（内联样式与 html-to-image 导出的离屏海报需要）；
 *   - img-src/font-src 仅允许 'self' 与 data:。
 *
 * 用法：node scripts/inject-csp.mjs [distDir]
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const distDir = resolve(process.argv[2] ?? 'dist');
const htmlPath = resolve(distDir, 'index.html');

/** 取所有内联 <script>…</script> 的内容（外链 src 的脚本不算，singlefile 构建后不应存在） */
function inlineScriptContents(html) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const attrs = m[1] ?? '';
    const body = m[2] ?? '';
    if (/\bsrc\s*=/i.test(attrs)) {
      throw new Error('单文件构建产物中不应存在外链脚本：' + attrs.trim());
    }
    if (body.trim() === '') continue;
    out.push(body);
  }
  return out;
}

const b64sha256 = (text) => "'sha256-" + createHash('sha256').update(text, 'utf8').digest('base64') + "'";

async function main() {
  const html = await readFile(htmlPath, 'utf8');

  // 移除既有 CSP，避免重复注入
  const cleaned = html.replace(/\s*<meta\s+http-equiv=["']Content-Security-Policy["'][^>]*>/gi, '');

  const scripts = inlineScriptContents(cleaned);
  if (scripts.length === 0) {
    throw new Error('未在 dist/index.html 中找到任何内联脚本，拒绝注入 CSP（避免产出无保护页面）');
  }
  const hashes = scripts.map(b64sha256);

  const csp = [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `script-src ${hashes.join(' ')}`,
    "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    // frame-ancestors 在 <meta> 中会被浏览器忽略并产生警告；部署时须经 HTTP 响应头下发。
  ].join('; ');

  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}" />`;
  const out = cleaned.replace(/<\/head>/i, `  ${meta}\n</head>`);

  await writeFile(htmlPath, out, 'utf8');

  const bytes = Buffer.byteLength(out, 'utf8');
  process.stdout.write(
    `[inject-csp] 已注入严格 CSP：${scripts.length} 个内联脚本（${hashes.join(' ')}），${(
      bytes / 1024
    ).toFixed(1)} KB\n`,
  );
}

main().catch((e) => {
  process.stderr.write(`[inject-csp] 失败：${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
