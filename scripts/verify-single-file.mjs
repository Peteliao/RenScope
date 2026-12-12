#!/usr/bin/env node
/** 单文件产物自检：确认 dist/index.html 自包含、CSP 严格且哈希与内联脚本一致。 */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'apps', 'web', 'dist', 'index.html');
const html = await readFile(file, 'utf8');

const externalRefs = [
  ...[...html.matchAll(/\b(?:src|href|srcset)\s*=\s*"([^"]+)"/gi)].map((m) => m[1] ?? ''),
  ...[...html.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)].map((m) => m[2] ?? ''),
].filter((u) => /^(https?:)?\/\//i.test(u));

const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/i) ?? [])[1] ?? '';
const bodies = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1] ?? '');
const hashes = [...csp.matchAll(/'sha256-([A-Za-z0-9+/=]+)'/g)].map((m) => m[1] ?? '');
const hashOk =
  bodies.length === hashes.length &&
  bodies.every((b, i) => createHash('sha256').update(b, 'utf8').digest('base64') === hashes[i]);

const bytes = Buffer.byteLength(html, 'utf8');
process.stdout.write(
  [
    '单文件产物自检',
    `- 文件：apps/web/dist/index.html（${bytes} 字节 / ${(bytes / 1024).toFixed(1)} KB）`,
    `- 内联脚本：${bodies.length} 个；内联样式：${(html.match(/<style/g) ?? []).length} 个`,
    `- 外部资源引用：${externalRefs.length}${externalRefs.length ? ' → ' + externalRefs.join(', ') : ''}`,
    `- CSP：${csp}`,
    `- script-src 哈希与内联脚本内容一致：${hashOk ? '是' : '否'}`,
    `- script-src 含 'unsafe-inline'：${/script-src[^;]*unsafe-inline/.test(csp) ? '是（不合规）' : '否'}`,
    `- connect-src 为 none：${/connect-src 'none'/.test(csp) ? '是' : '否'}`,
  ].join('\n') + '\n',
);
process.exit(externalRefs.length === 0 && hashOk && !/script-src[^;]*unsafe-inline/.test(csp) ? 0 : 1);
