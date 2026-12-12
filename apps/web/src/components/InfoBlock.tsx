import { DI_ZHI, TIAN_GAN, YUE_JIANG_NAMES, type Pan } from '@daliuren/core';

const KE_LABEL = ['一', '二', '三', '四'] as const;
const CHUAN_LABEL = ['初', '中', '末'] as const;

export function InfoBlock({ pan }: { pan: Pan }) {
  const r = pan.result;
  const kong = `${DI_ZHI[r.kongWang[0]]}${DI_ZHI[r.kongWang[1]]}`;
  const dayGan = TIAN_GAN[pan.input.core.dayGZ.gan] ?? '';
  const dayZhi = DI_ZHI[pan.input.core.dayGZ.zhi];
  const yueJian = pan.input.core.yueJian;
  const yearGZ = pan.input.core.yearGZ;
  const shenSha = r.shenSha;
  const chips: { label: string; value: string }[] = [
    { label: '日干支', value: `${dayGan}${dayZhi}日` },
    {
      label: '年柱',
      value: yearGZ ? `${TIAN_GAN[yearGZ.gan] ?? ''}${DI_ZHI[yearGZ.zhi]}年（立春换年）` : '未记录',
    },
    { label: '旬空', value: kong },
    { label: '月将', value: `${YUE_JIANG_NAMES[pan.input.core.yueJiang]}${DI_ZHI[pan.input.core.yueJiang]}` },
    { label: '月建', value: yueJian === undefined ? '—' : DI_ZHI[yueJian] },
    { label: '占时', value: `${DI_ZHI[pan.input.core.hourBranch]}时` },
    { label: '昼夜', value: pan.input.core.isDay ? '昼' : '夜' },
    { label: '贵人', value: `${DI_ZHI[r.guiRenZhi]}（${r.isJiangClockwise ? '顺' : '逆'}行）` },
    { label: '宗门', value: r.zongMen },
    { label: '课体', value: r.keTi.join('·') || '—' },
    {
      label: '神煞',
      value: shenSha
        ? `${shenSha.counts.year + shenSha.counts.gan + shenSha.counts.zhi + shenSha.counts.month} 则（岁${shenSha.counts.year}·干${shenSha.counts.gan}·支${shenSha.counts.zhi}·月${shenSha.counts.month}）`
        : '—',
    },
    { label: '天地盘', value: `将加时，偏移 ${r.tianPanOffset}` },
  ];

  return (
    <section className="info" aria-label="四课三传与日辰信息">
      <div className="info-chips">
        {chips.map((c) => (
          <span className="chip" key={c.label}>
            <span className="chip-label">{c.label}</span>
            <span className="chip-value">{c.value}</span>
          </span>
        ))}
      </div>

      <div className="sike">
        <h3>
          四课 <span className="hint-inline">（传统右起 4｜3｜2｜1）</span>
        </h3>
        <div className="sike-grid">
          {[3, 2, 1, 0].map((i) => {
            const k = r.siKe[i]!;
            const lower =
              k.lowerKind === 'gan'
                ? `${TIAN_GAN[k.lowerGan!] ?? ''}(${DI_ZHI[k.lowerZhi]})`
                : DI_ZHI[k.lowerZhi];
            return (
              <div className="sike-col" key={k.index}>
                <span className="corner-badge" aria-label={`第${KE_LABEL[i]}课`}>
                  {KE_LABEL[i]}
                </span>
                <span className="sike-upper">{DI_ZHI[k.upperZhi]}</span>
                <span className="sike-lower">{lower}</span>
                <span className={`sike-rel rel-${k.relation}`}>
                  {k.relation === 'ze' ? '贼' : k.relation === 'ke' ? '克' : '　'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="sanchuan">
        <h3>三传</h3>
        <div className="sanchuan-grid">
          {r.sanChuan.map((c) => (
            <div className="chuan-col" key={c.order}>
              <span className="corner-badge">{CHUAN_LABEL[c.order - 1]}</span>
              <span className="chuan-zhi">{DI_ZHI[c.zhi]}</span>
              <span className="chuan-line">{c.tianJiang}</span>
              <span className="chuan-line">
                {c.liuQin}
                {c.dunGan === null ? '' : `·遁${TIAN_GAN[c.dunGan]}`}
              </span>
              <span className="chuan-line muted">
                {c.wangXiang ?? '旺相—'}
                {c.isKong ? ' ·空' : ''}
              </span>
            </div>
          ))}
        </div>
      </div>

      {shenSha && shenSha.skipped.length > 0 && (
        <p className="info-skip">
          {shenSha.skipped.map((s, i) => (
            <span key={i}>⚠ {s}</span>
          ))}
        </p>
      )}

      {r.nianMing && (
        <p className="info-nianming">
          行年：
          {r.nianMing.xingNian
            ? `${TIAN_GAN[r.nianMing.xingNian.gan]}${DI_ZHI[r.nianMing.xingNian.zhi]}`
            : '—'}
          {r.nianMing.benMing !== undefined ? `　本命：${DI_ZHI[r.nianMing.benMing]}` : ''}
        </p>
      )}
    </section>
  );
}
