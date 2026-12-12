import { SolarDay, SolarTerm } from 'tyme4ts';
import type { DiZhi, GanZhi, TianGan } from '@daliuren/core';

/**
 * 节气信息。tyme4ts 的节气时刻由儒略日直接解码为公历字段，其基准为东八区（北京时间）。
 * 实证：2024 立春 = 2024-02-04 16:27（北京时间），2023 冬至 = 2023-12-22 11:27。
 * 本适配层一律先减去 8 小时转为 UTC 毫秒再参与比较，绝不把用户本地时间直接与北京时间节气比较。
 */
export interface TermInfo {
  name: string;
  isJie: boolean;
  isQi: boolean;
  /** UTC 毫秒 */
  utcMs: number;
  /** 节气的北京时间日期 */
  beijingYear: number;
  beijingMonth: number;
  beijingDay: number;
  beijingHour: number;
  beijingMinute: number;
  beijingSecond: number;
}

const BEIJING_OFFSET_MS = 8 * 3_600_000;

const cycleCache = new Map<number, TermInfo[]>();

/** tyme4ts 的节气「年」以冬至为起点：fromIndex(Y,0)=上一年 12 月冬至，fromIndex(Y,23)=Y 年 12 月大雪 */
export function termsOfCycleYear(cycleYear: number): TermInfo[] {
  const hit = cycleCache.get(cycleYear);
  if (hit) return hit;
  const list: TermInfo[] = [];
  for (let i = 0; i < 24; i++) {
    const term = SolarTerm.fromIndex(cycleYear, i);
    const st = term.getJulianDay().getSolarTime();
    const y = st.getYear();
    const m = st.getMonth();
    const d = st.getDay();
    const hh = st.getHour();
    const mi = st.getMinute();
    const ss = st.getSecond();
    list.push({
      name: term.getName(),
      isJie: term.isJie(),
      isQi: term.isQi(),
      utcMs: Date.UTC(y, m - 1, d, hh, mi, ss) - BEIJING_OFFSET_MS,
      beijingYear: y,
      beijingMonth: m,
      beijingDay: d,
      beijingHour: hh,
      beijingMinute: mi,
      beijingSecond: ss,
    });
  }
  cycleCache.set(cycleYear, list);
  return list;
}

/** 覆盖 targetYear 前中后三个节气年的全部 72 个节气，按 UTC 升序 */
export function termsNear(year: number): TermInfo[] {
  return [
    ...termsOfCycleYear(year - 1),
    ...termsOfCycleYear(year),
    ...termsOfCycleYear(year + 1),
  ].sort((a, b) => a.utcMs - b.utcMs);
}

/** 最近一个时刻 <= t 的节气 */
export function latestTermAtOrBefore(
  terms: readonly TermInfo[],
  t: number,
  predicate: (term: TermInfo) => boolean,
): TermInfo | undefined {
  let best: TermInfo | undefined;
  for (const term of terms) {
    if (!predicate(term)) continue;
    if (term.utcMs <= t && (best === undefined || term.utcMs > best.utcMs)) best = term;
  }
  return best;
}

/** 公历日柱。tyme4ts 六十甲子索引 0=甲子，已用独立儒略日公式交叉验证（2000-01-01=戊午）。 */
export function dayGanZhiOf(year: number, month: number, day: number): GanZhi {
  const index = SolarDay.fromYmd(year, month, day).getSixtyCycleDay().getSixtyCycle().getIndex();
  return { gan: (index % 10) as TianGan, zhi: (index % 12) as DiZhi };
}

/** 中气 → 月将（太阳所在宫，换将时刻取中气瞬时） */
export const QI_TO_YUE_JIANG: Readonly<Record<string, DiZhi>> = {
  大寒: 0,
  雨水: 11,
  春分: 10,
  谷雨: 9,
  小满: 8,
  夏至: 7,
  大暑: 6,
  处暑: 5,
  秋分: 4,
  霜降: 3,
  小雪: 2,
  冬至: 1,
};

/** 节 → 月建（寅月自立春起） */
export const JIE_TO_YUE_JIAN: Readonly<Record<string, DiZhi>> = {
  立春: 2,
  惊蛰: 3,
  清明: 4,
  立夏: 5,
  芒种: 6,
  小暑: 7,
  立秋: 8,
  白露: 9,
  寒露: 10,
  立冬: 11,
  大雪: 0,
  小寒: 1,
};

/** 北京时间某日某时 → UTC 毫秒 */
export function beijingWallToUTC(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number {
  return Date.UTC(year, month - 1, day, hour, minute, second) - BEIJING_OFFSET_MS;
}
