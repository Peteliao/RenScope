import { describe, expect, it } from 'vitest';
import {
  DI_ZHI,
  JI_GONG,
  TIAN_JIANG,
  canonicalize,
  chongZhi,
  compute,
  lookUp,
  sha256Hex,
  type DiZhi,
  type Pan,
  type TianGan,
} from '../src/index.js';

const JIA_ZI: { gan: TianGan; zhi: DiZhi }[] = [];
for (let i = 0; i < 60; i++) {
  JIA_ZI.push({ gan: (i % 10) as TianGan, zhi: (i % 12) as DiZhi });
}

function assertInvariants(pan: Pan): void {
  const r = pan.result;
  expect(r.gongWei).toHaveLength(12);
  expect(r.siKe).toHaveLength(4);
  expect(r.sanChuan).toHaveLength(3);
  expect(r.zongMen.length).toBeGreaterThan(0);
  expect(pan.hash).toMatch(/^[0-9a-f]{64}$/);

  expect(r.isFuYin).toBe(r.tianPanOffset === 0);
  expect(r.isFanYin).toBe(r.tianPanOffset === 6);

  for (let d = 0; d < 12; d++) {
    const g = r.gongWei[d]!;
    expect(g.diZhi).toBe(d);
    expect(g.tianZhi).toBe(lookUp(d as DiZhi, r.tianPanOffset));
    if (r.isFuYin) expect(g.tianZhi).toBe(g.diZhi);
    if (r.isFanYin) expect(g.tianZhi).toBe(chongZhi(g.diZhi));
    expect(g.isKong).toBe(g.dunGan === null);
  }

  expect(new Set(r.gongWei.map((g) => g.tianJiang)).size).toBe(12);
  expect(r.gongWei.filter((g) => g.isKong)).toHaveLength(2);
  expect(r.kongWang).toHaveLength(2);

  for (const k of r.siKe) {
    expect(k.upperZhi).toBe(lookUp(k.lowerZhi, r.tianPanOffset));
  }

  for (const c of r.sanChuan) {
    expect(c.zhi).toBeGreaterThanOrEqual(0);
    expect(c.zhi).toBeLessThanOrEqual(11);
    expect(TIAN_JIANG).toContain(c.tianJiang);
    expect(c.isKong).toBe(c.dunGan === null);
    expect(c.wangXiang).not.toBeNull();
  }

  expect(pan.trace.some((t) => t.matched)).toBe(true);
}

describe('属性不变量', () => {
  it('六十甲子日 × 12 月将 × 12 占时 × 昼夜（17280 盘）全部满足不变量', () => {
    let n = 0;
    for (const { gan, zhi } of JIA_ZI) {
      for (let yj = 0; yj < 12; yj++) {
        for (let hb = 0; hb < 12; hb++) {
          for (const isDay of [true, false]) {
            const pan = compute({
              mode: 'manual-ganzhi',
              core: {
                dayGZ: { gan, zhi },
                yueJiang: yj as DiZhi,
                hourBranch: hb as DiZhi,
                isDay,
                yueJian: yj as DiZhi,
              },
            });
            assertInvariants(pan);
            n++;
          }
        }
      }
    }
    expect(n).toBe(17280);
  });

  it('八专日（非伏吟、非返吟）四课上神恒为 2 个', () => {
    for (const { gan, zhi } of JIA_ZI) {
      if (JI_GONG[gan] !== zhi) continue;
      for (let yj = 0; yj < 12; yj++) {
        for (let hb = 0; hb < 12; hb++) {
          const offset = (((yj - hb) % 12) + 12) % 12;
          if (offset === 0 || offset === 6) continue;
          const pan = compute({
            mode: 'manual-ganzhi',
            core: {
              dayGZ: { gan, zhi },
              yueJiang: yj as DiZhi,
              hourBranch: hb as DiZhi,
              isDay: true,
            },
          });
          expect(new Set(pan.result.siKe.map((k) => k.upperZhi)).size).toBe(2);
        }
      }
    }
  });

  it('同一输入重复排盘哈希稳定', () => {
    for (let i = 0; i < 60; i++) {
      const { gan, zhi } = JIA_ZI[i]!;
      const input = {
        mode: 'manual-ganzhi' as const,
        core: {
          dayGZ: { gan, zhi },
          yueJiang: (i % 12) as DiZhi,
          hourBranch: ((i * 5) % 12) as DiZhi,
          isDay: i % 2 === 0,
        },
      };
      expect(compute(input).hash).toBe(compute(input).hash);
    }
  });

  it('十二天将恒为 1 对 1 满射且不重不漏', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const { gan, zhi } = JIA_ZI[i]!;
      const pan = compute({
        mode: 'manual-ganzhi',
        core: {
          dayGZ: { gan, zhi },
          yueJiang: (i % 12) as DiZhi,
          hourBranch: ((i * 7) % 12) as DiZhi,
          isDay: i % 3 === 0,
        },
      });
      for (const g of pan.result.gongWei) seen.add(g.tianJiang);
    }
    expect(seen.size).toBe(12);
  });
});

describe('规范化序列化与 SHA-256', () => {
  it('对象键顺序不影响规范化结果', () => {
    expect(canonicalize({ b: 1, a: [2, { d: 4, c: 3 }] })).toBe(
      canonicalize({ a: [2, { c: 3, d: 4 }], b: 1 }),
    );
  });

  it('忽略 undefined 键', () => {
    expect(canonicalize({ a: 1, b: undefined })).toBe('{"a":1}');
  });

  it('SHA-256 标准向量', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('六壬')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('十二地支名称表顺序正确', () => {
    expect(DI_ZHI.join('')).toBe('子丑寅卯辰巳午未申酉戌亥');
  });
});
