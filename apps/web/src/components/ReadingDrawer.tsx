import { useMemo, useRef, useState } from 'react';
import { interpretPan, type Pan } from '@daliuren/core';
import { useDialogFocus } from '../lib/dialog.js';
import { toTradIfHant } from '../lib/trad.js';

interface Props {
  open: boolean;
  pan: Pan | null;
  onClose: () => void;
}

/**
 * 离线参考批语抽屉：interpretPan(pan, question) 的只读渲染。
 * 只读派生视图，不改动 PanResult / Pan.hash；覆盖层不改变核心方盘坐标。
 */
export function ReadingDrawer({ open, pan, onClose }: Props) {
  const [question, setQuestion] = useState('');
  const [msg, setMsg] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(open, overlayRef, dialogRef, onClose);

  const reading = useMemo(
    () => (open && pan ? interpretPan(pan, question) : null),
    [open, pan, question],
  );

  if (!open) return null;

  const copy = async (): Promise<void> => {
    if (!reading) return;
    try {
      await navigator.clipboard.writeText(toTradIfHant(reading.text));
      setMsg('已复制整段批语。');
    } catch {
      setMsg('剪贴板不可用，请在下方展开区手动选择复制。');
    }
  };

  return (
    <div className="trace-backdrop" ref={overlayRef} onClick={onClose}>
      <aside
        className="trace-drawer reading-drawer"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="参考批语（离线，只读派生）"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="trace-head">
          <h2>参考批语（离线）</h2>
          <button type="button" className="btn ghost" ref={closeRef} onClick={onClose}>
            关闭（Esc）
          </button>
        </div>
        <p className="hint">
          依据当前盘面自动生成的象意汇编，为只读派生视图，不改变盘面与 hash；文案为原创平实表述，仅作传统研究参考。
        </p>

        {!reading ? (
          <p className="hint">当前无有效盘面。</p>
        ) : (
          <>
            <label className="field reading-field">
              <span>占问关键词（可选，仅用于导航提示）</span>
              <input
                value={question}
                maxLength={60}
                placeholder="如：求财 / 面试升职 / 感情复合 / 看病出行"
                onChange={(e) => setQuestion(e.target.value)}
              />
            </label>

            <p className="reading-headline">{reading.headline}</p>

            <h3 className="lexicon-h3">宗门与课体</h3>
            {reading.zongMenAndKeTi.map((e) => (
              <div className="reading-entry" key={e.title}>
                <strong>{e.title}</strong>
                <p>{e.body}</p>
              </div>
            ))}

            <h3 className="lexicon-h3">三传走势</h3>
            {reading.sanChuanFlow.map((e) => (
              <div className="reading-entry" key={e.title}>
                <strong>{e.title}</strong>
                <p>{e.body}</p>
              </div>
            ))}

            <h3 className="lexicon-h3">主客与局法</h3>
            {reading.zhuKeAndPatterns.map((e) => (
              <div className="reading-entry" key={e.title}>
                <strong>{e.title}</strong>
                <p>{e.body}</p>
              </div>
            ))}

            <h3 className="lexicon-h3">应期与切入点</h3>
            {reading.yingQiAndFocus.map((e) => (
              <div className="reading-entry" key={e.title}>
                <strong>{e.title}</strong>
                <p>{e.body}</p>
              </div>
            ))}

            <h3 className="lexicon-h3">参考声明</h3>
            <p className="reading-disclaimer">{reading.disclaimer}</p>

            <div className="archive-actions reading-actions">
              <button type="button" className="btn" onClick={() => void copy()}>
                一键复制批语
              </button>
              {msg && (
                <span className="hint" role="status">
                  {msg}
                </span>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
