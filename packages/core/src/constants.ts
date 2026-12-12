import type { DiZhi, TianGan, TianJiangName, WuXing, YinYang } from './types.js';

export const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
export const YUE_JIANG_NAMES = [
  '神后',
  '大吉',
  '功曹',
  '太冲',
  '天罡',
  '太乙',
  '胜光',
  '小吉',
  '传送',
  '从魁',
  '河魁',
  '登明',
] as const;

export const TIAN_JIANG: readonly TianJiangName[] = [
  '贵人',
  '螣蛇',
  '朱雀',
  '六合',
  '勾陈',
  '青龙',
  '天空',
  '白虎',
  '太常',
  '玄武',
  '太阴',
  '天后',
];

export const GAN_WUXING: readonly WuXing[] = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
export const ZHI_WUXING: readonly WuXing[] = [
  '水',
  '土',
  '木',
  '木',
  '土',
  '火',
  '火',
  '土',
  '金',
  '金',
  '土',
  '水',
];

/** 偶数索引为阳(1)，奇数索引为阴(-1) */
export const ganYinYang = (g: TianGan): YinYang => (g % 2 === 0 ? 1 : -1);
export const zhiYinYang = (z: DiZhi): YinYang => (z % 2 === 0 ? 1 : -1);

/** 十干寄宫：甲寅 乙辰 丙戊巳 丁己未 庚申 辛戌 壬亥 癸丑 */
export const JI_GONG: readonly DiZhi[] = [2, 4, 5, 7, 5, 7, 8, 10, 11, 1];

/** 反查：某地盘宫位上寄居的天干（四正子午卯酉无寄干），供涉害计数使用 */
export const PALACE_JI_GANS: readonly (readonly TianGan[])[] = [
  [], // 子
  [9], // 丑: 癸
  [0], // 寅: 甲
  [], // 卯
  [1], // 辰: 乙
  [2, 4], // 巳: 丙、戊
  [], // 午
  [3, 5], // 未: 丁、己
  [6], // 申: 庚
  [], // 酉
  [7], // 戌: 辛
  [8], // 亥: 壬
];

/** 昼夜贵人表（索引为日干 甲..癸） */
export const GUIREN_TABLES = {
  'jia-wu-geng-niu-yang': {
    day: [1, 0, 11, 11, 1, 0, 1, 6, 5, 5] as readonly DiZhi[], // 丑子亥亥丑子丑午巳巳
    night: [7, 8, 9, 9, 7, 8, 7, 2, 3, 3] as readonly DiZhi[], // 未申酉酉未申未寅卯卯
  },
  'jia-yang-wu-geng-niu': {
    day: [7, 0, 11, 11, 1, 0, 1, 6, 5, 5] as readonly DiZhi[], // 甲昼未，戊庚昼丑
    night: [1, 8, 9, 9, 7, 8, 7, 2, 3, 3] as readonly DiZhi[], // 甲夜丑，戊庚夜未
  },
} as const;

/** 地支关系 */
export const chongZhi = (z: DiZhi): DiZhi => ((z + 6) % 12) as DiZhi;
/** 六合 */
export const heZhi = (z: DiZhi): DiZhi => ((1 - z + 12) % 12) as DiZhi;
/** 六害 */
export const haiZhi = (z: DiZhi): DiZhi => ((7 - z + 12) % 12) as DiZhi;
/** 六破 */
export const poZhi = (z: DiZhi): DiZhi => ((z % 2 === 0 ? z + 9 : z + 3) % 12) as DiZhi;
/** 三合顺行前一位（阴日别责用） */
export const sanHeNext = (z: DiZhi): DiZhi => ((z + 4) % 12) as DiZhi;

/** 单向三刑（子卯互刑，丑→戌→未→丑，寅→巳→申→寅，辰午酉亥自刑） */
export const XING_MAP: readonly DiZhi[] = [3, 10, 5, 0, 4, 8, 6, 1, 2, 9, 7, 11];
export const ZI_XING_SET: ReadonlySet<DiZhi> = new Set<DiZhi>([4, 6, 9, 11]); // 辰午酉亥

/** 驿马（申子辰→寅，寅午戌→申，巳酉丑→亥，亥卯未→巳） */
export const YI_MA: readonly DiZhi[] = [2, 11, 8, 5, 2, 11, 8, 5, 2, 11, 8, 5];

/** 天干五合 */
export const wuHeGan = (g: TianGan): TianGan => ((g + 5) % 10) as TianGan;

/** 十干长生十二宫（阳顺阴逆，起宫：甲亥 乙午 丙戊寅 丁己酉 庚巳 辛子 壬申 癸卯） */
export const CHANG_SHENG_NAMES = [
  '长生',
  '沐浴',
  '冠带',
  '临官',
  '帝旺',
  '衰',
  '病',
  '死',
  '墓',
  '绝',
  '胎',
  '养',
] as const;
export const CHANG_SHENG_START: readonly DiZhi[] = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];

export function getChangSheng(dayGan: TianGan, zhi: DiZhi): string {
  const start = CHANG_SHENG_START[dayGan]!;
  const step = ganYinYang(dayGan) === 1 ? (zhi - start + 12) % 12 : (start - zhi + 12) % 12;
  return CHANG_SHENG_NAMES[step]!;
}

export const asDiZhi = (n: number): DiZhi => (((n % 12) + 12) % 12) as DiZhi;
export const asTianGan = (n: number): TianGan => (((n % 10) + 10) % 10) as TianGan;
