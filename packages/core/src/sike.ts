import { GAN_WUXING, JI_GONG, ZHI_WUXING, asDiZhi } from './constants.js';
import { isKe } from './relations.js';
import type { DiZhi, KeItem, TianGan } from './types.js';

/** 地盘某宫上所乘的天盘神 */
export const lookUp = (diZhi: DiZhi, offset: number): DiZhi => asDiZhi(diZhi + offset);
/** 天盘某神下所临之地盘宫 */
export const invLookUp = (tianZhi: DiZhi, offset: number): DiZhi => asDiZhi(tianZhi - offset);

export interface SiKeResult {
  /** (月将 - 占时 + 12) % 12 */
  offset: number;
  isFuYin: boolean;
  isFanYin: boolean;
  siKe: [KeItem, KeItem, KeItem, KeItem];
  /** 去重后参与贼克/遥克判定的有效课 */
  active: KeItem[];
  /** 四课上神去重后的个数：4=四课全备，3=三课不备，2=八专两课 */
  distinctCount: number;
}

function relationOf(
  lowerKind: 'gan' | 'zhi',
  lowerGan: TianGan | undefined,
  lowerZhi: DiZhi,
  upperZhi: DiZhi,
): 'ze' | 'ke' | 'none' {
  // 第一课必须用日干五行判定，不可用寄宫支五行替代
  const lowerWuXing = lowerKind === 'gan' ? GAN_WUXING[lowerGan!]! : ZHI_WUXING[lowerZhi]!;
  const upperWuXing = ZHI_WUXING[upperZhi]!;
  if (isKe(lowerWuXing, upperWuXing)) return 'ze';
  if (isKe(upperWuXing, lowerWuXing)) return 'ke';
  return 'none';
}

export function buildSiKe(
  dayGan: TianGan,
  dayZhi: DiZhi,
  yueJiang: DiZhi,
  hourBranch: DiZhi,
): SiKeResult {
  const offset = asDiZhi(yueJiang - hourBranch);

  const k1Lower = JI_GONG[dayGan]!;
  const k1Upper = lookUp(k1Lower, offset);
  const k2Upper = lookUp(k1Upper, offset);
  const k3Upper = lookUp(dayZhi, offset);
  const k4Upper = lookUp(k3Upper, offset);

  const siKe: [KeItem, KeItem, KeItem, KeItem] = [
    {
      index: 1,
      lowerKind: 'gan',
      lowerGan: dayGan,
      lowerZhi: k1Lower,
      upperZhi: k1Upper,
      relation: relationOf('gan', dayGan, k1Lower, k1Upper),
    },
    {
      index: 2,
      lowerKind: 'zhi',
      lowerZhi: k1Upper,
      upperZhi: k2Upper,
      relation: relationOf('zhi', undefined, k1Upper, k2Upper),
    },
    {
      index: 3,
      lowerKind: 'zhi',
      lowerZhi: dayZhi,
      upperZhi: k3Upper,
      relation: relationOf('zhi', undefined, dayZhi, k3Upper),
    },
    {
      index: 4,
      lowerKind: 'zhi',
      lowerZhi: k3Upper,
      upperZhi: k4Upper,
      relation: relationOf('zhi', undefined, k3Upper, k4Upper),
    },
  ];

  // 同位且生克关系相同的课视为重复，保留首次出现者。
  // 八专日课一与课三同位，但下神五行可能不同（丁未、己未），关系不同则不可去重。
  for (let j = 1; j < 4; j++) {
    const cur = siKe[j]!;
    for (let i = 0; i < j; i++) {
      const prev = siKe[i]!;
      if (
        prev.lowerZhi === cur.lowerZhi &&
        prev.upperZhi === cur.upperZhi &&
        prev.relation === cur.relation
      ) {
        cur.isDuplicateOf = prev.index as 1 | 2 | 3;
        break;
      }
    }
  }

  const active = siKe.filter((k) => k.isDuplicateOf === undefined);
  const distinctCount = new Set(siKe.map((k) => k.upperZhi)).size;

  return {
    offset,
    isFuYin: offset === 0,
    isFanYin: offset === 6,
    siKe,
    active,
    distinctCount,
  };
}
