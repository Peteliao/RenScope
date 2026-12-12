import { describe, expect, it } from 'vitest';
import { DAQUAN_STANDARD, DI_ZHI, TIAN_GAN, type RulePack } from '@daliuren/core';
import {
  CALENDAR_MAX_YEAR,
  CALENDAR_MIN_YEAR,
  JIE_TO_YUE_JIAN,
  QI_TO_YUE_JIANG,
  createCalendarPort,
  dayGanZhiOf,
  equationOfTimeMinutes,
  hourBranchFromNumbers,
  hourBranchOfHour,
  resolveByNumber,
  sumNumbers,
  sunAltitudeDeg,
  termsNear,
  trueSolarMs,
  utcFieldsOf,
} from '../src/index.js';

const port = createCalendarPort();
const SH = 'Asia/Shanghai';

const ri = (instantUTC: number, rulepack: RulePack = DAQUAN_STANDARD, tz = SH, geo?: { lng?: number; lat?: number }) =>
  port.resolveInstant(instantUTC, tz, rulepack, geo);

const gzText = (g: { gan: number; zhi: number }): string => `${TIAN_GAN[g.gan]}${DI_ZHI[g.zhi]}`;

/** 独立实现的儒略日（正午整日），用于交叉验证日柱而不依赖 tyme4ts */
function jdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return (
    d +
    Math.floor((153 * m2 + 2) / 5) +
    365 * y2 +
    Math.floor(y2 / 4) -
    Math.floor(y2 / 100) +
    Math.floor(y2 / 400) -
    32045
  );
}

/** (JDN + 49) % 60 的六十甲子序号，0=甲子（2000-01-01 戊午已验证） */
function gzFromJdn(day: number): string {
  const idx = (((day + 49) % 60) + 60) % 60;
  return `${TIAN_GAN[idx % 10]}${DI_ZHI[idx % 12]}`;
}

describe('日柱：tyme4ts 与独立儒略日公式全量交叉验证', () => {
  it('1900-01-01 至 2100-12-31 共 73414 日逐日一致', () => {
    let checked = 0;
    for (let y = 1900; y <= 2100; y++) {
      for (let m = 1; m <= 12; m++) {
        const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
        for (let d = 1; d <= daysInMonth; d++) {
          expect(gzText(dayGanZhiOf(y, m, d)), `${y}-${m}-${d}`).toBe(gzFromJdn(jdn(y, m, d)));
          checked++;
        }
      }
    }
    expect(checked).toBe(73414);
  });
});

describe('节气时刻基准（东八区 → UTC 毫秒）', () => {
  it('2024 立春 = 北京时间 02-04 16:27 ±2min（08:26:53Z 官方值）', () => {
    const lichun = termsNear(2024).find((t) => t.name === '立春' && t.beijingYear === 2024)!;
    expect(Math.abs(lichun.utcMs - Date.UTC(2024, 1, 4, 8, 26, 53))).toBeLessThan(120_000);
  });

  it('2023 冬至 = 北京时间 12-22 11:27 ±2min（03:27Z 官方值）', () => {
    const dz = termsNear(2023).filter((t) => t.name === '冬至' && t.beijingYear === 2023);
    expect(dz).toHaveLength(1); // 节气「年」以冬至起算，2023-12-22 属 cycle 2024
    for (const t of dz) {
      expect(Math.abs(t.utcMs - Date.UTC(2023, 11, 22, 3, 27))).toBeLessThan(120_000);
    }
  });

  it('2024 春分 = 北京时间 03-20 11:06:25（03:06:25Z）', () => {
    const cf = termsNear(2024).find((t) => t.name === '春分' && t.beijingYear === 2024)!;
    expect(cf.utcMs).toBe(Date.UTC(2024, 2, 20, 3, 6, 25));
  });
});

describe('24 节气 ±1 分钟：月将（中气）与月建（节令）切换', () => {
  const shanghaiYearTerms = termsNear(2024).filter((t) => t.beijingYear === 2024);

  it('12 个中气前后 1 分钟月将恰好切换且与映射表一致', () => {
    const qis = shanghaiYearTerms.filter((t) => t.isQi);
    expect(qis).toHaveLength(12);
    for (let i = 0; i < qis.length; i++) {
      const t = qis[i]!;
      const after = ri(t.utcMs + 60_000);
      expect(after.yueJiang, `中气 ${t.name} 后`).toBe(QI_TO_YUE_JIANG[t.name]);
      const before = ri(t.utcMs - 60_000);
      const prev = qis[i - 1];
      expect(before.yueJiang, `中气 ${t.name} 前`).toBe(
        prev ? QI_TO_YUE_JIANG[prev.name] : QI_TO_YUE_JIANG['冬至'],
      );
      expect(before.yueJiang).not.toBe(after.yueJiang);
    }
  });

  it('12 个节前后 1 分钟月建恰好切换且与映射表一致', () => {
    const jies = shanghaiYearTerms.filter((t) => t.isJie);
    expect(jies).toHaveLength(12);
    for (let i = 0; i < jies.length; i++) {
      const t = jies[i]!;
      const after = ri(t.utcMs + 60_000);
      expect(after.yueJian, `节 ${t.name} 后`).toBe(JIE_TO_YUE_JIAN[t.name]);
      const before = ri(t.utcMs - 60_000);
      const prev = jies[i - 1];
      expect(before.yueJian, `节 ${t.name} 前`).toBe(
        prev ? JIE_TO_YUE_JIAN[prev.name] : JIE_TO_YUE_JIAN['大雪'],
      );
      expect(before.yueJian).not.toBe(after.yueJian);
    }
  });

  it('月将/月建抽查：2024-03-21 → 月将戌、月建卯', () => {
    const r = ri(Date.UTC(2024, 2, 21, 4, 0));
    expect(r.yueJiang).toBe(10);
    expect(r.yueJian).toBe(3);
  });

  it('月将/月建抽查：2024-12-25 → 月将丑、月建子', () => {
    const r = ri(Date.UTC(2024, 11, 25, 4, 0));
    expect(r.yueJiang).toBe(1);
    expect(r.yueJian).toBe(0);
  });

  it('月将/月建抽查：2024-01-15（大寒前）→ 月将丑、月建丑；01-25（大寒后）→ 月将子', () => {
    expect(ri(Date.UTC(2024, 0, 15, 4, 0)).yueJiang).toBe(1);
    expect(ri(Date.UTC(2024, 0, 15, 4, 0)).yueJian).toBe(1);
    expect(ri(Date.UTC(2024, 0, 25, 4, 0)).yueJiang).toBe(0);
  });

  it('zhongqi-day-start：春分当日当地 00:00 即换将（03-19 20:00Z 时）', () => {
    const instant = Date.UTC(2024, 2, 19, 20, 0); // 北京 03-20 04:00
    const instantRule = ri(instant);
    expect(instantRule.yueJiang).toBe(11); // 雨水将（亥）
    const dayStart: RulePack = { ...DAQUAN_STANDARD, yueJiangSwitch: 'zhongqi-day-start' };
    const dayRule = ri(instant, dayStart);
    expect(dayRule.yueJiang).toBe(10); // 春分将（戌）
  });
});

describe('子时换日（zishiDay）', () => {
  const at2330 = Date.UTC(2024, 5, 1, 15, 30); // 北京 2024-06-01 23:30

  it('23:00 换日：23:30 取次日干支，占时子', () => {
    const r = ri(at2330);
    expect(r.hourBranch).toBe(0);
    expect(gzText(r.dayGZ)).toBe(gzText(dayGanZhiOf(2024, 6, 2)));
  });

  it('00:00 换日：23:30 仍取当日干支', () => {
    const rule: RulePack = { ...DAQUAN_STANDARD, zishiDay: '00:00' };
    const r = ri(at2330, rule);
    expect(r.hourBranch).toBe(0);
    expect(gzText(r.dayGZ)).toBe(gzText(dayGanZhiOf(2024, 6, 1)));
  });

  it('时辰切分边界：22:59 亥 / 23:00 子 / 00:59 子 / 01:00 丑', () => {
    expect(hourBranchOfHour(22)).toBe(11);
    expect(hourBranchOfHour(23)).toBe(0);
    expect(hourBranchOfHour(0)).toBe(0);
    expect(hourBranchOfHour(1)).toBe(1);
    expect(hourBranchOfHour(2)).toBe(1);
    expect(hourBranchOfHour(3)).toBe(2);
    expect(hourBranchOfHour(21)).toBe(11);
  });
});

describe('1986–1991 中国历史夏令时', () => {
  it('1988-07-01 12:00 当地 → UTC+9', () => {
    const utc = port.localToUTC({ year: 1988, month: 7, day: 1, hour: 12, minute: 0, second: 0 }, SH);
    expect(utc).toBe(Date.UTC(1988, 6, 1, 3, 0, 0));
    const r = ri(utc);
    expect(r.hourBranch).toBe(6);
    expect(r.effectiveLocalISO).toBe('1988-07-01T12:00:00+09:00');
    expect(r.warnings.some((w) => w.includes('夏令时'))).toBe(true);
  });

  it('1988-01-15 12:00 当地 → UTC+8，且无夏令时提示', () => {
    const utc = port.localToUTC({ year: 1988, month: 1, day: 15, hour: 12, minute: 0, second: 0 }, SH);
    expect(utc).toBe(Date.UTC(1988, 0, 15, 4, 0, 0));
    const r = ri(utc);
    expect(r.effectiveLocalISO).toBe('1988-01-15T12:00:00+08:00');
    expect(r.warnings.some((w) => w.includes('夏令时'))).toBe(false);
  });

  it('六个夏令时年份的 7 月均为 +09:00', () => {
    for (const year of [1986, 1987, 1988, 1989, 1990, 1991]) {
      const utc = port.localToUTC({ year, month: 7, day: 1, hour: 12, minute: 0, second: 0 }, SH);
      expect(ri(utc).effectiveLocalISO, `${year}`).toMatch(/\+09:00$/);
    }
  });
});

describe('非东八区时区', () => {
  it('America/New_York 冬令时：2024-01-15T17:30Z = 12:30 EST → 午时', () => {
    const r = ri(Date.UTC(2024, 0, 15, 17, 30), DAQUAN_STANDARD, 'America/New_York');
    expect(r.hourBranch).toBe(6);
    expect(r.effectiveLocalISO).toBe('2024-01-15T12:30:00-05:00');
  });

  it('America/New_York 夏令时：2024-07-15T16:30Z = 12:30 EDT → 午时', () => {
    const r = ri(Date.UTC(2024, 6, 15, 16, 30), DAQUAN_STANDARD, 'America/New_York');
    expect(r.hourBranch).toBe(6);
    expect(r.effectiveLocalISO).toBe('2024-07-15T12:30:00-04:00');
  });

  it('Asia/Tokyo：2024-01-15T03:30Z = 12:30 JST → 午时；日柱按东京当地日期', () => {
    const r = ri(Date.UTC(2024, 0, 15, 3, 30), DAQUAN_STANDARD, 'Asia/Tokyo');
    expect(r.hourBranch).toBe(6);
    expect(r.effectiveLocalISO).toBe('2024-01-15T12:30:00+09:00');
    expect(gzText(r.dayGZ)).toBe(gzText(dayGanZhiOf(2024, 1, 15)));
  });

  it('跨日：东京 2024-01-15 00:30（前一日 15:30Z）日柱取东京日期', () => {
    const r = ri(Date.UTC(2024, 0, 14, 15, 30), DAQUAN_STANDARD, 'Asia/Tokyo');
    expect(r.hourBranch).toBe(0); // 子
    expect(gzText(r.dayGZ)).toBe(gzText(dayGanZhiOf(2024, 1, 15)));
  });
});

describe('支持年份首尾与越界拦截', () => {
  it('1900 与 2100 边界可用', () => {
    expect(() => ri(Date.UTC(1900, 5, 1, 4, 0))).not.toThrow();
    expect(() => ri(Date.UTC(2100, 5, 1, 4, 0))).not.toThrow();
    expect(port.minYear).toBe(CALENDAR_MIN_YEAR);
    expect(port.maxYear).toBe(CALENDAR_MAX_YEAR);
  });

  it('1899 / 2101 越界抛 RangeError', () => {
    expect(() => ri(Date.UTC(1899, 5, 1, 4, 0))).toThrow(RangeError);
    expect(() => ri(Date.UTC(2101, 5, 1, 4, 0))).toThrow(RangeError);
  });

  it('非有限瞬时抛 RangeError', () => {
    expect(() => ri(Number.NaN)).toThrow(RangeError);
    expect(() => ri(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('Spencer 均时差与真太阳时', () => {
  it('均时差锚点：11 月初 ≈ +16.4 分，2 月中 ≈ -14.2 分', () => {
    expect(Math.abs(equationOfTimeMinutes(Date.UTC(2024, 10, 3, 12, 0)) - 16.4)).toBeLessThan(0.5);
    expect(Math.abs(equationOfTimeMinutes(Date.UTC(2024, 1, 11, 12, 0)) + 14.2)).toBeLessThan(0.5);
  });

  it('乌鲁木齐经度 87.6°E：北京 12:00 时真太阳时约 09:52', () => {
    const instant = Date.UTC(2024, 5, 1, 4, 0); // 北京 12:00
    const w = utcFieldsOf(trueSolarMs(instant, 87.6));
    expect(w.hour).toBe(9);
    expect(w.minute).toBeGreaterThanOrEqual(48);
    expect(w.minute).toBeLessThanOrEqual(56);
  });

  it('true-solar 模式改变占时并给出提示；缺经度抛错', () => {
    const rule: RulePack = { ...DAQUAN_STANDARD, solarTime: 'true-solar' };
    const instant = Date.UTC(2024, 5, 1, 4, 0);
    expect(ri(instant).hourBranch).toBe(6); // 钟表午时
    const r = ri(instant, rule, SH, { lng: 87.6 });
    expect(r.hourBranch).toBe(5); // 真太阳巳时
    expect(r.effectiveLocalISO).toContain('真太阳时');
    expect(r.warnings.some((w) => w.includes('真太阳时'))).toBe(true);
    expect(() => ri(instant, rule)).toThrow(RangeError);
  });
});

describe('太阳高度角昼夜判定', () => {
  const rule: RulePack = { ...DAQUAN_STANDARD, dayNight: 'sun-altitude' };
  const beijing = { lat: 39.9, lng: 116.4 };

  it('2024 夏至北京当地正午为昼、子夜为夜', () => {
    expect(sunAltitudeDeg(Date.UTC(2024, 5, 21, 4, 0), beijing.lat, beijing.lng)).toBeGreaterThan(60);
    expect(sunAltitudeDeg(Date.UTC(2024, 5, 21, 16, 0), beijing.lat, beijing.lng)).toBeLessThan(-0.833);
    expect(ri(Date.UTC(2024, 5, 21, 4, 0), rule, SH, beijing).isDay).toBe(true);
    expect(ri(Date.UTC(2024, 5, 21, 16, 0), rule, SH, beijing).isDay).toBe(false);
  });

  it('缺经纬度时回退地支法并提示', () => {
    const r = ri(Date.UTC(2024, 5, 21, 4, 0), rule);
    expect(r.isDay).toBe(true);
    expect(r.warnings.some((w) => w.includes('回退地支法'))).toBe(true);
  });
});

describe('报数起课（number-cast）', () => {
  it('报数和取占时：1 子、3 寅、12 亥、13 子、1+2+3=巳', () => {
    expect(hourBranchFromNumbers([1])).toBe(0);
    expect(hourBranchFromNumbers([3])).toBe(2);
    expect(hourBranchFromNumbers([12])).toBe(11);
    expect(hourBranchFromNumbers([13])).toBe(0);
    expect(hourBranchFromNumbers([1, 2, 3])).toBe(5);
    expect(sumNumbers([1, 2, 3])).toBe(6);
  });

  it('非法报数抛 RangeError', () => {
    expect(() => sumNumbers([])).toThrow(RangeError);
    expect(() => sumNumbers([0])).toThrow(RangeError);
    expect(() => sumNumbers([1.5])).toThrow(RangeError);
    expect(() => sumNumbers([-2])).toThrow(RangeError);
  });

  it('日柱/月将取实际时刻，占时与昼夜取报数，支持覆写昼夜', () => {
    const instant = Date.UTC(2024, 5, 1, 4, 0); // 北京 2024-06-01 12:00
    const base = ri(instant);
    const r = resolveByNumber(port, instant, SH, DAQUAN_STANDARD, [3]);
    expect(gzText(r.dayGZ)).toBe(gzText(base.dayGZ));
    expect(r.yueJiang).toBe(base.yueJiang);
    expect(r.hourBranch).toBe(2); // 寅
    expect(r.isDay).toBe(false); // 寅属夜
    const over = resolveByNumber(port, instant, SH, DAQUAN_STANDARD, [3], { isDayOverride: true });
    expect(over.isDay).toBe(true);
    expect(r.warnings.some((w) => w.includes('报数活时'))).toBe(true);
  });

  it('真太阳时 + 经度可透传至报数起课', () => {
    const rule: RulePack = { ...DAQUAN_STANDARD, solarTime: 'true-solar' };
    const instant = Date.UTC(2024, 5, 1, 4, 0);
    const r = resolveByNumber(port, instant, SH, rule, [3], { geo: { lng: 87.6 } });
    expect(r.hourBranch).toBe(2);
    expect(r.effectiveLocalISO).toContain('真太阳时');
    expect(() => resolveByNumber(port, instant, SH, rule, [3])).toThrow(RangeError);
  });

  it('报数起课尊重 dayNight 口径：太阳高度角不被地支法静默覆盖', () => {
    const instant = Date.UTC(2024, 5, 21, 4, 0); // 北京 2024-06-21 12:00
    const branch = resolveByNumber(port, instant, SH, DAQUAN_STANDARD, [1]);
    const solarRule: RulePack = { ...DAQUAN_STANDARD, dayNight: 'sun-altitude' };
    const solar = resolveByNumber(port, instant, SH, solarRule, [1], {
      geo: { lng: 116.4, lat: 39.9 },
    });
    expect(branch.hourBranch).toBe(0); // 子时，地支法为夜
    expect(branch.isDay).toBe(false);
    expect(solar.hourBranch).toBe(0);
    expect(solar.isDay).toBe(true); // 正午，太阳高度角法为昼
    expect(solar.warnings.at(-1)).toContain('太阳高度角');
  });
});
