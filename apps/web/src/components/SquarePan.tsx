import { DI_ZHI, TIAN_GAN, type DiZhi, type Pan } from '@daliuren/core';
import type { ClickRelations } from '../lib/relations.js';
import { DIR_HINT, ringPos } from '../lib/ring.js';

export interface Layers {
  dunGan: boolean;
  changSheng: boolean;
  xingNian: boolean;
  shenSha: boolean;
}

interface Props {
  pan: Pan;
  layers: Layers;
  selected: DiZhi | null;
  relations: ClickRelations | null;
  onSelect: (z: DiZhi) => void;
}

export function SquarePan({ pan, layers, selected, relations, onSelect }: Props) {
  const xingNianZhi = pan.result.nianMing?.xingNian?.zhi;
  return (
    <div className="ring" role="group" aria-label="天地盘十二宫，上南下北、左东右西">
      {pan.result.gongWei.map((g) => {
        const [row, col] = ringPos(g.diZhi);
        const tags = relations?.tags.get(g.diZhi) ?? [];
        const related = (relations?.highlight.has(g.diZhi) ?? false) || (relations !== null && g.isKong);
        const isSelected = selected === g.diZhi;
        const dir = DIR_HINT[g.diZhi];
        const aria = [
          `地盘${DI_ZHI[g.diZhi]}宫${dir ? `（${dir}）` : ''}`,
          `天盘${DI_ZHI[g.tianZhi]}`,
          g.tianJiang,
          g.isKong ? '旬空' : '',
          tags.length > 0 ? `关系${tags.join('、')}` : '',
          g.shenSha.length > 0 ? `神煞${g.shenSha.join('、')}` : '',
        ]
          .filter(Boolean)
          .join('，');
        return (
          <button
            type="button"
            key={g.diZhi}
            className={`cell${isSelected ? ' is-selected' : ''}${related ? ' is-related' : ''}`}
            style={{ gridRow: row, gridColumn: col }}
            aria-pressed={isSelected}
            aria-label={aria}
            title={g.shenSha.length > 0 ? `神煞：${g.shenSha.join('、')}` : undefined}
            onClick={() => onSelect(g.diZhi)}
          >
            <span className="cell-head">
              <span className="cell-tian">{DI_ZHI[g.tianZhi]}</span>
              <span className="cell-jiang">{g.tianJiang}</span>
            </span>
            <span className="cell-layers">
              <span>{layers.dunGan ? `遁${g.dunGan === null ? '—' : TIAN_GAN[g.dunGan]}` : '\u00A0'}</span>
              <span>{layers.changSheng ? `长生${g.changSheng}` : '\u00A0'}</span>
            </span>
            <span className="cell-foot">
              <span className="cell-di">
                {DI_ZHI[g.diZhi]}
                {dir && (
                  <span className="dir-hint" aria-hidden="true">
                    {dir}
                  </span>
                )}
              </span>
              <span className="cell-tags">
                {g.isKong && <span className="tag tag-kong">空</span>}
                {tags.map((t) => (
                  <span className={`tag tag-${t === '冲' ? 'chong' : t === '害' ? 'hai' : t === '破' ? 'po' : t === '刑' || t === '自刑' ? 'xing' : 'he'}`} key={t}>
                    {t}
                  </span>
                ))}
                {layers.xingNian && xingNianZhi === g.diZhi && <span className="tag tag-nian">行年</span>}
                {layers.shenSha && g.shenSha.length > 0 && (
                  <>
                    {g.shenSha.slice(0, 3).map((s, i) => (
                      <span className="tag tag-shensha" key={`${s}-${i}`}>
                        {s}
                      </span>
                    ))}
                    {g.shenSha.length > 3 && (
                      <span className="tag tag-more" title={g.shenSha.join('、')}>
                        +{g.shenSha.length - 3}
                      </span>
                    )}
                  </>
                )}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
