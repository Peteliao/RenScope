import { GAN_WUXING, ZHI_WUXING, asDiZhi, asTianGan } from './constants.js';
import type { DiZhi, GanZhi, LiuQin, RulePack, TianGan, WangXiang, WuXing } from './types.js';

/** ke(a, b) 表示 a 克 b */
const KE_MAP: Record<WuXing, WuXing> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG_MAP: Record<WuXing, WuXing> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export const isKe = (attacker: WuXing, target: WuXing): boolean => KE_MAP[attacker] === target;
export const isSheng = (source: WuXing, target: WuXing): boolean => SHENG_MAP[source] === target;
export const keTarget = (attacker: WuXing): WuXing => KE_MAP[attacker];
export const shengTarget = (source: WuXing): WuXing => SHENG_MAP[source];

export function getLiuQin(dayGan: TianGan, zhi: DiZhi): LiuQin {
  const me = GAN_WUXING[dayGan]!;
  const other = ZHI_WUXING[zhi]!;
  if (me === other) return '兄弟';
  if (SHENG_MAP[other] === me) return '父母';
  if (SHENG_MAP[me] === other) return '子孙';
  if (KE_MAP[me] === other) return '妻财';
  return '官鬼';
}

/** 节令月建 → 当令旺行 */
export function getWangXingOfMonth(yueJian: DiZhi, mode: RulePack['wangXiangMode']): WuXing {
  if (mode === 'siji-earth' && (yueJian === 4 || yueJian === 10 || yueJian === 1 || yueJian === 7)) {
    return '土';
  }
  if (yueJian === 2 || yueJian === 3 || yueJian === 4) return '木';
  if (yueJian === 5 || yueJian === 6 || yueJian === 7) return '火';
  if (yueJian === 8 || yueJian === 9 || yueJian === 10) return '金';
  return '水';
}

/** 旺相休囚死：当令者旺，我生者相，生我者休，克我者囚，我克者死 */
export function getWangXiang(
  wuXing: WuXing,
  yueJian: DiZhi,
  mode: RulePack['wangXiangMode'],
): WangXiang {
  const wang = getWangXingOfMonth(yueJian, mode);
  if (wuXing === wang) return '旺';
  if (SHENG_MAP[wang] === wuXing) return '相';
  if (SHENG_MAP[wuXing] === wang) return '休';
  if (KE_MAP[wuXing] === wang) return '囚';
  return '死';
}

/** 旬首地支 */
export const getXunShou = (dayGan: TianGan, dayZhi: DiZhi): DiZhi =>
  asDiZhi(dayZhi - dayGan);

export const getKongWang = (xunShouZhi: DiZhi): [DiZhi, DiZhi] => [
  asDiZhi(xunShouZhi + 10),
  asDiZhi(xunShouZhi + 11),
];

export const isKong = (zhi: DiZhi, xunShouZhi: DiZhi): boolean => {
  const [k1, k2] = getKongWang(xunShouZhi);
  return zhi === k1 || zhi === k2;
};

/** 旬内遁干；空亡返回 null */
export const getDunGan = (zhi: DiZhi, xunShouZhi: DiZhi): TianGan | null => {
  const offset = asDiZhi(zhi - xunShouZhi);
  if (offset > 9) return null;
  return asTianGan(offset);
};

/**
 * 行年：男命 1 岁起丙寅（六十甲子索引 2）顺行，女命 1 岁起壬申（索引 8）逆行。
 */
export function getXingNian(gender: 'male' | 'female', nominalAge: number): GanZhi {
  const idx =
    gender === 'male'
      ? (((1 + nominalAge) % 60) + 60) % 60
      : (((9 - nominalAge) % 60) + 60) % 60;
  return { gan: asTianGan(idx % 10), zhi: asDiZhi(idx % 12) };
}
