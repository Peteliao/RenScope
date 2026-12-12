import { DI_ZHI, GUIREN_TABLES, TIAN_JIANG, asDiZhi } from './constants.js';
import { invLookUp } from './sike.js';
import type { DiZhi, RulePack, TianGan, TianJiangName } from './types.js';

export interface TianJiangResult {
  /** 天盘贵人支 */
  guiRenZhi: DiZhi;
  /** 贵人支所临的地盘宫，即十二天将的起点 */
  guiRenPalace: DiZhi;
  /** 亥子丑寅卯辰顺布，巳午未申酉戌逆布 */
  isClockwise: boolean;
  /** 按地盘宫 子(0)..亥(11) 索引的天将 */
  byDiZhi: TianJiangName[];
}

const SHUN_PALACES: readonly DiZhi[] = [11, 0, 1, 2, 3, 4];

/** 斜冲（井栏冲）中与辰、戌相冲之支：辰→申、戌→寅 */
const XIE_CHONG: Partial<Record<DiZhi, DiZhi>> = { 4: 8, 10: 2 };

export function anTianJiang(
  dayGan: TianGan,
  isDay: boolean,
  offset: number,
  rulepack: RulePack,
): TianJiangResult {
  const table = GUIREN_TABLES[rulepack.guiRen];
  const guiRenZhi = (isDay ? table.day : table.night)[dayGan]!;
  let palace = invLookUp(guiRenZhi, offset);

  // 《六壬大全》：「贵人临辰戌者，以冲为神，临辰冲申，临戌冲寅，乃天乙所临之位，
  // 诸将并随天乙顺逆、前后取之。」此处为斜冲（同段「四孟则斜冲，辰申相冲，戌寅相冲」），
  // 非六冲（辰之六冲为戌）。顺逆按移宫后的新位重新判定。
  if (rulepack.guiRenChenXu === 'chong-wei-shen') {
    palace = XIE_CHONG[palace] ?? palace;
  }

  const isClockwise = SHUN_PALACES.includes(palace);
  const byDiZhi: TianJiangName[] = [];
  for (let d = 0; d < 12; d++) {
    const idx = isClockwise ? asDiZhi(d - palace) : asDiZhi(palace - d);
    byDiZhi.push(TIAN_JIANG[idx]!);
  }

  return { guiRenZhi, guiRenPalace: palace, isClockwise, byDiZhi };
}

export const describeTianJiang = (r: TianJiangResult): string =>
  `天盘贵人${DI_ZHI[r.guiRenZhi]}临地盘${DI_ZHI[r.guiRenPalace]}，${r.isClockwise ? '顺' : '逆'}布十二天将`;
