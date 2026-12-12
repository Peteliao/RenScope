/**
 * 观壬 · RenScope 标徽。
 * 由原始标徽图裁出上部徽记（水墨笔触 + 观壬 + 朱印），经 scripts/make-brand-assets.ps1
 * 生成为 160px PNG 并随单文件内联（vite 资源内联），无外部请求、严格 CSP 安全。
 */
import brandUrl from '../assets/brand-mark.png';

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <img
      className="brand-mark"
      src={brandUrl}
      width={size}
      height={size}
      alt="观壬 RenScope 标徽"
      decoding="async"
    />
  );
}
