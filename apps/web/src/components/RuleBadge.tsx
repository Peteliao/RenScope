import type { RulePack } from '@daliuren/core';

export function RuleBadge({ pack }: { pack: RulePack }) {
  const chips = [
    `子时${pack.zishiDay}`,
    pack.yueJiangSwitch === 'zhongqi-instant' ? '中气即时换将' : '中气日首换将',
    pack.solarTime === 'clock' ? '钟表时' : '真太阳时',
    pack.dayNight === 'branch' ? '昼夜地支' : '昼夜高度角',
    pack.guiRen === 'jia-wu-geng-niu-yang' ? '甲戊庚牛羊' : '甲羊戊庚牛',
    pack.guiRenChenXu === 'allow-chen-xu' ? '贵人临辰戌照排' : '贵人临辰戌以冲为神',
    `八专步${pack.baZhuanStep}`,
    pack.sheHai.tieBreak[0] === 'depth' ? '涉害深浅优先' : '涉害见机直取',
  ];
  return (
    <div className="rule-badge" aria-label={`当前口径：${pack.label} ${pack.version}`}>
      <span className="badge-title">{pack.label}</span>
      <span className="badge-ver">v{pack.version}</span>
      {chips.map((c) => (
        <span className="badge-chip" key={c}>
          {c}
        </span>
      ))}
    </div>
  );
}
