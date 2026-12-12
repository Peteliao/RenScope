import { useRef, type ReactNode } from 'react';
import { useDialogFocus } from '../lib/dialog.js';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}

export function Modal({ title, onClose, children, wide = false }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(true, overlayRef, dialogRef, onClose);
  return (
    <div
      className="modal-backdrop"
      ref={overlayRef}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={`modal${wide ? ' wide' : ''}`}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn ghost" ref={closeRef} onClick={onClose}>
            关闭
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
