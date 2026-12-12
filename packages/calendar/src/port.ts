import type { DiZhi, GanZhi, RulePack, TianGan } from '@daliuren/core';
import { SUN_ALTITUDE_DAY_THRESHOLD, resolveTrueSolar, sunAltitudeDeg } from './solar.js';
import {
  JIE_TO_YUE_JIAN,
  QI_TO_YUE_JIANG,
  dayGanZhiOf,
  latestTermAtOrBefore,
  termsNear,
  type TermInfo,
} from './tyme-adapter.js';
import { offsetLabel, offsetMsAt, pad2, utcFieldsOf, wallOf, wallToUTC, type WallTime } from './tz.js';

export const CALENDAR_MIN_YEAR = 1900;
export const CALENDAR_MAX_YEAR = 2100;

export interface CalendarGeo {
  /** 东经正、西经负 */
  lng?: number;
  /** 北纬正、南纬负 */
  lat?: number;
}

export interface CalendarResolution {
  dayGZ: GanZhi;
  yueJiang: DiZhi;
  yueJian: DiZhi;
  hourBranch: DiZhi;
  isDay: boolean;
  /** 年干支（按立春换年）：立春前仍属上一干支年 */
  yearGZ: GanZhi;
  /** 实际用于定日柱与时辰的本地时间；真太阳时以「真太阳时」标注 */
  effectiveLocalISO: string;
  warnings: string[];
}

export interface CalendarPort {
  readonly minYear: number;
  readonly maxYear: number;
  resolveInstant(
    instantUTC: number,
    tz: string,
    rulepack: RulePack,
    geo?: CalendarGeo,
  ): CalendarResolution;
  /** 本地墙上时间（含夏令时年份）严格按 IANA 时区转 UTC 毫秒 */
  localToUTC(wall: WallTime, tz: string): number;
}

/** 双小时切分：23:00–00:59 子(0)…21:00–22:59 亥(11) */
export const hourBranchOfHour = (hour: number): DiZhi => Math.floor(((hour + 1) % 24) / 2) as DiZhi;

/** 卯—申为昼，酉—寅为夜 */
export const isDayByBranch = (hb: DiZhi): boolean => hb >= 3 && hb <= 8;

const addDays = (y: number, m: number, d: number, n: number): { year: number; month: number; day: number } => {
  const dt = new Date(Date.UTC(y, m - 1, d) + n * 86_400_000);
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
};

const formatWallISO = (w: WallTime): string =>
  `${w.year}-${pad2(w.month)}-${pad2(w.day)}T${pad2(w.hour)}:${pad2(w.minute)}:${pad2(w.second)}`;

const formatSolarISO = (w: WallTime): string =>
  `${w.year}-${pad2(w.month)}-${pad2(w.day)}T${pad2(w.hour)}:${pad2(w.minute)}:${pad2(w.second)} 真太阳时`;

function resolveInstant(
  instantUTC: number,
  tz: string,
  rulepack: RulePack,
  geo?: CalendarGeo,
): CalendarResolution {
  if (!Number.isFinite(instantUTC)) throw new RangeError('instantUTC 必须为有限数值');
  const warnings: string[] = [];

  const wall = wallOf(instantUTC, tz);
  if (wall.year < CALENDAR_MIN_YEAR || wall.year > CALENDAR_MAX_YEAR) {
    throw new RangeError(
      `${wall.year} 年超出历法支持范围 ${CALENDAR_MIN_YEAR}–${CALENDAR_MAX_YEAR}，请在界面禁用该日期`,
    );
  }

  // 直接读取时区数据库判定是否处于中国历史夏令时（1986–1991 为 +09:00）
  if (tz === 'Asia/Shanghai' && offsetMsAt(instantUTC, tz) === 9 * 3_600_000) {
    warnings.push('1986–1991 历史夏令时：请确认输入是否为当年夏令时钟表时间');
  }

  let effectiveWall: WallTime = wall;
  let solar = false;
  if (rulepack.solarTime === 'true-solar') {
    if (geo?.lng === undefined) throw new RangeError('solarTime=true-solar 需要提供经度 lng');
    const r = resolveTrueSolar(instantUTC, geo.lng);
    effectiveWall = r.wall;
    solar = true;
    const clockHb = hourBranchOfHour(wall.hour);
    if (clockHb !== hourBranchOfHour(effectiveWall.hour)) {
      warnings.push('真太阳时与钟表时跨越时辰边界，已按真太阳时排盘');
    }
  }

  const hourBranch = hourBranchOfHour(effectiveWall.hour);

  let dayDate = { year: effectiveWall.year, month: effectiveWall.month, day: effectiveWall.day };
  if (rulepack.zishiDay === '23:00' && effectiveWall.hour >= 23) {
    dayDate = addDays(dayDate.year, dayDate.month, dayDate.day, 1);
  }
  const dayGZ = dayGanZhiOf(dayDate.year, dayDate.month, dayDate.day);

  // 年柱以立春换年：立春（北京时间）之前仍属上一干支年。
  // 年干支序号 = (公历年 - 1984) mod 60（1984 为甲子年）。
  const yearTerms = termsNear(effectiveWall.year);
  const lichun = yearTerms.find((t) => t.name === '立春' && t.beijingYear === effectiveWall.year);
  const ganzhiYear =
    lichun !== undefined && instantUTC >= lichun.utcMs ? effectiveWall.year : effectiveWall.year - 1;
  const yearIndex = (((ganzhiYear - 1984) % 60) + 60) % 60;
  const yearGZ: GanZhi = {
    gan: (yearIndex % 10) as TianGan,
    zhi: (yearIndex % 12) as DiZhi,
  };

  const terms = termsNear(wall.year);

  const qiEffectiveMs = (term: TermInfo): number =>
    rulepack.yueJiangSwitch === 'zhongqi-day-start'
      ? wallToUTC(
          { year: term.beijingYear, month: term.beijingMonth, day: term.beijingDay, hour: 0, minute: 0, second: 0 },
          tz,
        )
      : term.utcMs;

  let qi: TermInfo | undefined;
  let qiMs = -Infinity;
  for (const term of terms) {
    if (!term.isQi) continue;
    const ms = qiEffectiveMs(term);
    if (ms <= instantUTC && ms > qiMs) {
      qi = term;
      qiMs = ms;
    }
  }
  if (!qi) throw new RangeError('无法定位最近中气，超出节气表覆盖范围');
  const yueJiang = QI_TO_YUE_JIANG[qi.name]!;

  const jie = latestTermAtOrBefore(terms, instantUTC, (t) => t.isJie);
  if (!jie) throw new RangeError('无法定位最近节令，超出节气表覆盖范围');
  const yueJian = JIE_TO_YUE_JIAN[jie.name]!;

  let isDay: boolean;
  if (rulepack.dayNight === 'sun-altitude') {
    if (geo?.lat === undefined || geo?.lng === undefined) {
      warnings.push('太阳高度角判昼夜缺少经纬度，已回退地支法');
      isDay = isDayByBranch(hourBranch);
    } else {
      isDay = sunAltitudeDeg(instantUTC, geo.lat, geo.lng) >= SUN_ALTITUDE_DAY_THRESHOLD;
    }
  } else {
    isDay = isDayByBranch(hourBranch);
  }

  const effectiveLocalISO = solar
    ? formatSolarISO(effectiveWall)
    : `${formatWallISO(wall)}${offsetLabel(offsetMsAt(instantUTC, tz))}`;

  return { dayGZ, yueJiang, yueJian, hourBranch, isDay, yearGZ, effectiveLocalISO, warnings };
}

export function createCalendarPort(): CalendarPort {
  return {
    minYear: CALENDAR_MIN_YEAR,
    maxYear: CALENDAR_MAX_YEAR,
    resolveInstant,
    localToUTC: wallToUTC,
  };
}

export const defaultCalendarPort: CalendarPort = createCalendarPort();
