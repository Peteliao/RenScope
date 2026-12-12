import { DI_ZHI, type DiZhi, type Pan } from '@daliuren/core';
import type { ClickRelations } from '../lib/relations.js';

interface Props {
  selected: DiZhi | null;
  relations: ClickRelations | null;
  pan: Pan | null;
}

export function RelationPanel({ selected, relations, pan }: Props) {
  const shenShaOfSelected =
    selected !== null && pan !== null ? (pan.result.gongWei[selected]?.shenSha ?? []) : [];
  return (
    <section className="panel relation-panel" aria-live="polite">
      <h2>地支关系</h2>
      {selected === null || relations === null ? (
        <p className="hint">
          点击方盘任一宫位的地支，联动高亮六冲、六合、三合、三刑、六破、六害与旬空；所有联动均带文字角标，不只依赖颜色。
        </p>
      ) : (
        <>
          <p className="relation-selected">
            已选：<strong>{DI_ZHI[selected]}</strong>（相关宫位均带文字角标）
          </p>
          <dl className="relation-list">
            {relations.rows.map((row) => (
              <div className="relation-row" key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          {shenShaOfSelected.length > 0 && (
            <>
              <p className="relation-selected" style={{ marginTop: 8 }}>
                本宫神煞（{shenShaOfSelected.length}）：
              </p>
              <p className="relation-shensha">{shenShaOfSelected.join('、')}</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
