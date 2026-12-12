import type { DiZhi } from '@daliuren/core';

/** 外圈十二宫顺时针坐标（1 起，上南下北）：巳午未申｜酉｜戌｜亥子丑寅｜卯｜辰 */
export const RING_POS: readonly (readonly [number, number])[] = [
  [1, 1], // 巳
  [1, 2], // 午
  [1, 3], // 未
  [1, 4], // 申
  [2, 4], // 酉
  [3, 4], // 戌
  [4, 4], // 亥
  [4, 3], // 子
  [4, 2], // 丑
  [4, 1], // 寅
  [3, 1], // 卯
  [2, 1], // 辰
];

export const ringPos = (z: DiZhi): readonly [number, number] => RING_POS[(z - 5 + 12) % 12]!;

/** 四正位极淡方位提示（不改动坐标） */
export const DIR_HINT: Partial<Record<DiZhi, '东' | '南' | '西' | '北'>> = {
  3: '东',
  5: '南',
  9: '西',
  0: '北',
};
