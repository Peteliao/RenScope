import { useRef } from 'react';
import { DI_ZHI, TIAN_GAN, type Pan } from '@daliuren/core';
import { useDialogFocus } from '../lib/dialog.js';

interface Props {
  open: boolean;
  pan: Pan | null;
  onClose: () => void;
}

export function TraceDrawer({ open, pan, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(open, overlayRef, dialogRef, onClose);

  if (!open) return null;
  return (
    <div className="trace-backdrop" ref={overlayRef} onClick={onClose}>
      <aside
        className="trace-drawer"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="推演轨迹（回答「为什么初传是它」）"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="trace-head">
          <h2>推演轨迹</h2>
          <button type="button" className="btn ghost" ref={closeRef} onClick={onClose}>
            关闭（Esc）
          </button>
        </div>
        {!pan ? (
          <p className="hint">当前无有效盘面。</p>
        ) : (
          <>
            <p className="trace-summary">
              宗门：<strong>{pan.result.zongMen}</strong>　课体：{pan.result.keTi.join('·') || '—'}　三传：
              {pan.result.sanChuan.map((c) => DI_ZHI[c.zhi]).join('→')}
            </p>
            <ol className="trace-list">
              {pan.trace.map((step, i) => (
                <li key={i} className={step.matched ? 'trace-step matched' : 'trace-step skipped'}>
                  <div className="trace-rule">
                    <span aria-hidden="true">{step.matched ? '✓' : '✗'}</span> {step.rule}
                    <span className="sr-only">{step.matched ? '（命中）' : '（未命中）'}</span>
                  </div>
                  <p className="trace-reason">{step.reason}</p>
                  {step.candidates && step.candidates.length > 0 && (
                    <p className="trace-cands">
                      候选：
                      {step.candidates.map((z, j) => (
                        <span className="tag" key={j}>
                          {DI_ZHI[z]}
                        </span>
                      ))}
                    </p>
                  )}
                </li>
              ))}
            </ol>
            <p className="trace-hash">
              盘面哈希（sha256）：<code>{pan.hash}</code>
            </p>
            <p className="hint">
              排盘参数：日{TIAN_GAN[pan.input.core.dayGZ.gan]}支{DI_ZHI[pan.input.core.dayGZ.zhi]}，月将
              {DI_ZHI[pan.input.core.yueJiang]}，占时{DI_ZHI[pan.input.core.hourBranch]}，昼夜
              {pan.input.core.isDay ? '昼' : '夜'}；口径 {pan.rulepack.params.label} v{pan.rulepack.version}
            </p>
          </>
        )}
      </aside>
    </div>
  );
}
