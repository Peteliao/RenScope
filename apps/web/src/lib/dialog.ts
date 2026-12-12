import { useEffect, type RefObject } from 'react';

const FOCUSABLE = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

type InertElement = HTMLElement & { inert: boolean };

/**
 * 对话框/抽屉共用：Esc 关闭、Tab 焦点圈禁、背景 inert、关闭后焦点归还。
 * overlayRef 指向覆盖层根节点，contentRef 指向 role="dialog" 元素。
 */
export function useDialogFocus<TOverlay extends HTMLElement, TContent extends HTMLElement>(
  open: boolean,
  overlayRef: RefObject<TOverlay | null>,
  contentRef: RefObject<TContent | null>,
  onClose: () => void,
): void {
  useEffect(() => {
    if (!open) return;
    const overlay = overlayRef.current;
    const dialog = contentRef.current;
    const parent = overlay?.parentElement;
    const siblings = parent ? Array.from(parent.children).filter((el) => el !== overlay) : [];
    const previousInert = siblings.map((el) => (el as InertElement).inert);
    siblings.forEach((el) => {
      (el as InertElement).inert = true;
    });
    const previousFocus = document.activeElement as HTMLElement | null;
    const focusables = (): HTMLElement[] =>
      Array.from(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (el) => el.getClientRects().length > 0,
      );
    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      siblings.forEach((el, i) => {
        (el as InertElement).inert = previousInert[i] ?? false;
      });
      previousFocus?.focus?.();
    };
  }, [open, overlayRef, contentRef, onClose]);
}
