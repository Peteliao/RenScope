import { toPng } from 'html-to-image';

export interface PosterExportOptions {
  pixelRatio?: number;
}

/** 将离屏海报节点转为 PNG dataURL；纯本地渲染，不加载任何外部字体或样式。 */
export async function posterToPng(node: HTMLElement, options: PosterExportOptions = {}): Promise<string> {
  return toPng(node, {
    pixelRatio: options.pixelRatio ?? 2,
    backgroundColor: '#f5efe1',
    cacheBust: false,
    skipFonts: false,
  });
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function pngDataUrlByteLength(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  if (idx < 0) return 0;
  return Math.floor(((dataUrl.length - idx - 1) * 3) / 4);
}
