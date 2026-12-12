import { describe, expect, it } from 'vitest';
import { DAQUAN_STANDARD, DI_ZHI, TIAN_GAN, type GanZhi } from '@daliuren/core';
import { createCalendarPort, termsNear } from '../src/index.js';

const port = createCalendarPort();
const SH = 'Asia/Shanghai';
const gzText = (g: GanZhi): string => `${TIAN_GAN[g.gan]}${DI_ZHI[g.zhi]}`;

describe('年柱按立春换年', () => {
  it('2024 立春前为癸卯年，立春后为甲辰年', () => {
    const lichun = termsNear(2024).find((t) => t.name === '立春' && t.beijingYear === 2024)!;
    const before = port.resolveInstant(lichun.utcMs - 60_000, SH, DAQUAN_STANDARD);
    const after = port.resolveInstant(lichun.utcMs + 60_000, SH, DAQUAN_STANDARD);
    expect(gzText(before.yearGZ)).toBe('癸卯');
    expect(gzText(after.yearGZ)).toBe('甲辰');
  });

  it('年中（2024-06-15）与年初（2024-01-15）年柱不同', () => {
    const jan = port.resolveInstant(Date.UTC(2024, 0, 15, 4, 0), SH, DAQUAN_STANDARD);
    const jun = port.resolveInstant(Date.UTC(2024, 5, 15, 4, 0), SH, DAQUAN_STANDARD);
    expect(gzText(jan.yearGZ)).toBe('癸卯');
    expect(gzText(jun.yearGZ)).toBe('甲辰');
  });

  it('连续 12 个月（立春起）年柱依次递进', () => {
    const seen: string[] = [];
    for (let m = 0; m <= 11; m++) {
      const r = port.resolveInstant(Date.UTC(2024, m, 15, 4, 0), SH, DAQUAN_STANDARD);
      seen.push(gzText(r.yearGZ));
    }
    expect(new Set(seen).size).toBe(2); // 1 月属癸卯，其余属甲辰
    expect(seen[0]).toBe('癸卯');
    expect(seen[11]).toBe('甲辰');
  });

  it('报数起课同样携带按立春换年的年柱', () => {
    const r = port.resolveInstant(Date.UTC(2024, 5, 15, 4, 0), SH, DAQUAN_STANDARD);
    expect(gzText(r.yearGZ)).toBe('甲辰');
  });
});
