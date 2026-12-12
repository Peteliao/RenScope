import { useRef } from 'react';
import { useDialogFocus } from '../lib/dialog.js';
import {
  BA_YAOSU,
  TIAN_JIANG_LEXICON,
  YINGQI_RULES,
  YUE_JIANG_LEXICON,
} from '../data/lexicon.js';

interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * 离线百科抽屉：十二天将 / 十二月将类象 / 断课八要素 / 应期总则。
 * 全部内容随包内联，无任何外部请求；为覆盖层，不影响核心方盘坐标。
 */
export function LexiconDrawer({ open, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(open, overlayRef, dialogRef, onClose);

  if (!open) return null;

  return (
    <div className="trace-backdrop" ref={overlayRef} onClick={onClose}>
      <aside
        className="trace-drawer lexicon-drawer"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="类象百科：十二天将、月将、断课要素"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="trace-head">
          <h2>类象百科（离线）</h2>
          <button type="button" className="btn ghost" ref={closeRef} onClick={onClose}>
            关闭（Esc）
          </button>
        </div>
        <p className="hint">
          关键词与结构化条目为本项目原创整理；古义与临宫歌诀取自公有领域《六壬大全》卷二。全部内容随单文件内联，离线可用。
        </p>

        <h3 className="lexicon-h3">十二天将</h3>
        {TIAN_JIANG_LEXICON.map((e) => (
          <details className="lexicon-item" key={e.name}>
            <summary>
              {e.name}
              <span className="lexicon-meta">
                {e.benwei} · {e.tone}
              </span>
            </summary>
            <p className="lexicon-kw">{e.keywords.join(' · ')}</p>
            <ul className="lexicon-guyi">
              {e.guyi.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
            <p className="lexicon-sub">临宫象意</p>
            <ul className="lexicon-lingong">
              {e.linGong.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          </details>
        ))}

        <h3 className="lexicon-h3">十二月将（月将类象）</h3>
        {YUE_JIANG_LEXICON.map((e) => (
          <details className="lexicon-item" key={e.name}>
            <summary>
              {e.name}
              <span className="lexicon-meta">
                {e.zhi} · {e.wuxing}
              </span>
            </summary>
            <p className="lexicon-kw">{e.keywords.join(' · ')}</p>
            <ul className="lexicon-guyi">
              {e.guyi.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          </details>
        ))}

        <h3 className="lexicon-h3">断课八要素</h3>
        {BA_YAOSU.map((e) => (
          <details className="lexicon-item" key={e.title}>
            <summary>{e.title}</summary>
            <p className="lexicon-body">{e.body}</p>
          </details>
        ))}

        <h3 className="lexicon-h3">应期总则</h3>
        {YINGQI_RULES.map((e) => (
          <details className="lexicon-item" key={e.title}>
            <summary>{e.title}</summary>
            <p className="lexicon-body">{e.body}</p>
          </details>
        ))}
      </aside>
    </div>
  );
}
