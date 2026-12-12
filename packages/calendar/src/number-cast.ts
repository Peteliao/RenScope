import type { DiZhi, RulePack } from '@daliuren/core';
import { isDayByBranch, type CalendarGeo, type CalendarPort, type CalendarResolution } from './port.js';

export interface NumberCastOptions {
  /** 显式覆写昼夜（界面需标注「报数活时」） */
  isDayOverride?: boolean;
  /** 真太阳时/太阳高度角所需的经纬度 */
  geo?: CalendarGeo;
}

export function sumNumbers(numbers: readonly number[]): number {
  if (numbers.length === 0) throw new RangeError('报数不能为空');
  let total = 0;
  for (const n of numbers) {
    if (!Number.isInteger(n) || n < 1) throw new RangeError(`报数必须为正整数：${n}`);
    total += n;
  }
  return total;
}

/** 报数和 → 占时地支：1=子、2=丑……12=亥，超过 12 循环 */
export function hourBranchFromNumbers(numbers: readonly number[]): DiZhi {
  return ((((sumNumbers(numbers) - 1) % 12) + 12) % 12) as DiZhi;
}

/**
 * 报数/活时起课：日柱、月将、月建按实际瞬时（instantUTC + tz）取，
 * 占时地支由报数和决定，昼夜默认按占时地支（卯—申昼、酉—寅夜）。
 */
export function resolveByNumber(
  port: CalendarPort,
  instantUTC: number,
  tz: string,
  rulepack: RulePack,
  numbers: readonly number[],
  opts: NumberCastOptions = {},
): CalendarResolution {
  const base = port.resolveInstant(instantUTC, tz, rulepack, opts.geo);
  const hourBranch = hourBranchFromNumbers(numbers);
  const hasGeo = opts.geo?.lat !== undefined && opts.geo?.lng !== undefined;
  const useSolarAltitude = rulepack.dayNight === 'sun-altitude' && hasGeo;
  // 报数只改占时；昼夜仍遵循所选口径，避免 sun-altitude 被地支法静默覆盖。
  const dayByRule = useSolarAltitude ? base.isDay : isDayByBranch(hourBranch);
  const isDay = opts.isDayOverride ?? dayByRule;
  const dayMethod = useSolarAltitude
    ? '太阳高度角'
    : rulepack.dayNight === 'sun-altitude'
      ? '占时地支（缺少经纬度，已回退）'
      : '占时地支';
  return {
    ...base,
    hourBranch,
    isDay,
    warnings: [
      ...base.warnings,
      `报数活时：占时由报数确定，昼夜按${dayMethod}判定${opts.isDayOverride === undefined ? '' : '（已手动覆写）'}`,
    ],
  };
}
