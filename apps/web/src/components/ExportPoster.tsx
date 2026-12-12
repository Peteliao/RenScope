import { forwardRef } from 'react';
import { DI_ZHI, TIAN_GAN, type Pan } from '@daliuren/core';
import { ringPos } from '../lib/ring.js';

interface Props {
  pan: Pan;
  question: string | null;
  /** 可选：长图附带的总评摘要（来自 interpretPan，只读派生） */
  summary?: string | null;
}

const GAN = (g: number): string => TIAN_GAN[g as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9];
const ZHI = (z: number): string =>
  DI_ZHI[z as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11];

export const ExportPoster = forwardRef<HTMLDivElement, Props>(function ExportPoster({ pan, question, summary }, ref) {
  const r = pan.result;
  const keOrder = [3, 2, 1, 0] as const;
  const chuanLabel = ['初', '中', '末'] as const;
  return (
    <div className="poster" ref={ref}>
      <header className="poster-head">
        <div className="poster-brand">
          观壬 <span>RenScope</span>
        </div>
        <div className="poster-rule">
          {pan.rulepack.params.label} · v{pan.rulepack.version}
        </div>
      </header>

      <div className="poster-meta">
        <span>日干支 {GAN(pan.input.core.dayGZ.gan)}{ZHI(pan.input.core.dayGZ.zhi)}</span>
        <span>月将 {ZHI(pan.input.core.yueJiang)}</span>
        <span>占时 {ZHI(pan.input.core.hourBranch)}时</span>
        <span>{pan.input.core.isDay ? '昼' : '夜'}占</span>
        <span>旬空 {ZHI(r.kongWang[0])}{ZHI(r.kongWang[1])}</span>
        <span className="poster-hash">hash {pan.hash.slice(0, 12)}…</span>
      </div>

      <div className="poster-board">
        {r.gongWei.map((g) => {
          const [row, col] = ringPos(g.diZhi);
          return (
            <div className="poster-cell" key={g.diZhi} style={{ gridRow: row, gridColumn: col }}>
              <span className="poster-tian">{ZHI(g.tianZhi)}</span>
              <span className="poster-jiang">{g.tianJiang}</span>
              <span className="poster-di">{ZHI(g.diZhi)}</span>
            </div>
          );
        })}
        <div className="poster-center">
          <h4>四课（右起 4｜3｜2｜1）</h4>
          <div className="poster-ke-row">
            {keOrder.map((idx) => {
              const k = r.siKe[idx]!;
              const lower =
                k.lowerKind === 'gan' && k.lowerGan !== undefined
                  ? `${GAN(k.lowerGan)}(${ZHI(k.lowerZhi)})`
                  : ZHI(k.lowerZhi);
              return (
                <div className="poster-ke" key={k.index}>
                  <span>{ZHI(k.upperZhi)}</span>
                  <span className="poster-sub">{lower}</span>
                  <span className="poster-rel">
                    {k.relation === 'ze' ? '贼' : k.relation === 'ke' ? '克' : '—'}
                  </span>
                </div>
              );
            })}
          </div>
          <h4>三传</h4>
          <div className="poster-chuan-row">
            {r.sanChuan.map((c, i) => (
              <div className="poster-chuan" key={c.order}>
                <span className="poster-order">{chuanLabel[i]}</span>
                <span>{ZHI(c.zhi)}</span>
                <span className="poster-sub">
                  {c.tianJiang} · {c.liuQin}
                  {c.isKong ? ' · 空' : ''}
                </span>
              </div>
            ))}
          </div>
          <div className="poster-zongmen">
            {r.zongMen}
            {r.keTi.length > 0 ? `｜${r.keTi.join('、')}` : ''}
          </div>
        </div>
      </div>

      {question !== null && question.trim() !== '' && (
        <div className="poster-question">
          <strong>占问：</strong>
          <span>{question.trim()}</span>
        </div>
      )}
      {summary !== null && summary !== undefined && summary.trim() !== '' && (
        <div className="poster-reading">
          <strong>总评摘要：</strong>
          <p>{summary.trim()}</p>
        </div>
      )}
      <footer className="poster-foot">纯本地排盘 · 无外部请求 · {pan.hash.slice(0, 24)}…</footer>
    </div>
  );
});
