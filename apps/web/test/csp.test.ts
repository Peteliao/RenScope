import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const htmlPath = resolve(__dirname, '..', 'dist', 'index.html');
const hasBuild = existsSync(htmlPath);
const html = hasBuild ? readFileSync(htmlPath, 'utf8') : '';

const cspOf = (src: string): string => {
  const m = src.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i);
  return m?.[1] ?? '';
};

describe.skipIf(!hasBuild)('单文件产物与严格 CSP', () => {
  it('产物为单个 index.html：无外链脚本、无外链样式', () => {
    expect(existsSync(htmlPath)).toBe(true);
    expect(/<script[^>]+\bsrc=/i.test(html)).toBe(false);
    expect(/<link[^>]+rel="stylesheet"/i.test(html)).toBe(false);
  });

  it('注入了严格 CSP：default-src/connect-src 为 none，script-src 只用哈希', () => {
    const csp = cspOf(html);
    expect(csp).not.toBe('');
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("style-src 'unsafe-inline'");
    expect(csp).toContain("img-src 'self' data: blob:");
    expect(csp).toContain("font-src 'self' data:");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("form-action 'none'");
    // frame-ancestors 只在 HTTP 响应头生效，不写入 meta CSP（避免浏览器警告）。
    const scriptSrc = csp.split('script-src')[1]?.split(';')[0] ?? '';
    expect(scriptSrc).toMatch(/'sha256-[A-Za-z0-9+/=]+'/);
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  it('script-src 的哈希与内联脚本实际内容逐一吻合', () => {
    const csp = cspOf(html);
    const scriptSrc = csp.split('script-src')[1]?.split(';')[0] ?? '';
    const hashes = [...scriptSrc.matchAll(/'sha256-([A-Za-z0-9+/=]+)'/g)].map((m) => m[1]!);
    const bodies = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1] ?? '');
    expect(bodies.length).toBeGreaterThan(0);
    expect(hashes.length).toBe(bodies.length);
    bodies.forEach((body, i) => {
      const actual = createHash('sha256').update(body, 'utf8').digest('base64');
      expect(actual).toBe(hashes[i]);
    });
  });

  it('单文件体积处于合理区间（内联全部资源）', () => {
    const kb = Buffer.byteLength(html, 'utf8') / 1024;
    expect(kb).toBeGreaterThan(100);
    expect(kb).toBeLessThan(4096);
  });
});
