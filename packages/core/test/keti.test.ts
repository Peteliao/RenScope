import { describe, expect, it } from 'vitest';
import {
  DAQUAN_STANDARD,
  DI_ZHI,
  KETI_EVIDENCE,
  KETI_SKIPPED,
  TIAN_GAN,
  compute,
  detectKeTi,
  type DiZhi,
  type Pan,
  type TianGan,
} from '../src/index.js';

const Z = (name: string): DiZhi => DI_ZHI.indexOf(name as (typeof DI_ZHI)[number]) as DiZhi;

const QI_GROUPS: readonly (readonly TianGan[])[] = [
  [0, 4, 6],
  [1, 2, 3],
  [7, 8, 9],
];

const SI_MENG: readonly DiZhi[] = [2, 5, 8, 11];
const SI_ZHONG: readonly DiZhi[] = [0, 3, 6, 9];

/** 样本盘：六十甲子日 × 12 月将 × 12 占时 */
function samplePans(): Pan[] {
  const out: Pan[] = [];
  for (let i = 0; i < 60; i++) {
    for (let yj = 0; yj < 12; yj++) {
      for (let hb = 0; hb < 12; hb++) {
        out.push(
          compute({
            mode: 'manual-ganzhi',
            core: {
              dayGZ: { gan: (i % 10) as TianGan, zhi: (i % 12) as DiZhi },
              yueJiang: yj as DiZhi,
              hourBranch: hb as DiZhi,
              isDay: true,
              yueJian: yj as DiZhi,
            },
          }),
        );
      }
    }
  }
  return out;
}

const PANTS = samplePans();

describe('扩展课体：判定与「不判定」双向自洽', () => {
  it('三奇：三传所遁旬干成甲戊庚/乙丙丁/辛壬癸三元组时命中，否则必不命中', () => {
    let hits = 0;
    for (const pan of PANTS) {
      const d = pan.result.sanChuan.map((c) => c.dunGan);
      const should = QI_GROUPS.some(
        (g) =>
          (d[0] === g[0] && d[1] === g[1] && d[2] === g[2]) ||
          (d[0] === g[2] && d[1] === g[1] && d[2] === g[0]),
      );
      expect(pan.result.keTi.includes('三奇'), pan.hash.slice(0, 8)).toBe(should);
      if (should) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('玄胎：三传皆四孟时命中，否则必不命中', () => {
    let hits = 0;
    for (const pan of PANTS) {
      const should = pan.result.sanChuan.every((c) => SI_MENG.includes(c.zhi));
      expect(pan.result.keTi.includes('玄胎'), pan.hash.slice(0, 8)).toBe(should);
      if (should) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('六仪：初传为旬首之仪时命中，否则必不命中', () => {
    let hits = 0;
    for (const pan of PANTS) {
      const should = pan.result.sanChuan[0]!.zhi === pan.result.xunShouZhi;
      expect(pan.result.keTi.includes('六仪'), pan.hash.slice(0, 8)).toBe(should);
      if (should) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('连珠：三传同支命中；联茹：恰有两传同支时命中，二者互斥', () => {
    let lianZhu = 0;
    let lianRu = 0;
    for (const pan of PANTS) {
      const z = pan.result.sanChuan.map((c) => c.zhi);
      const allSame = z[0] === z[1] && z[1] === z[2];
      const twoSame = !allSame && (z[0] === z[1] || z[1] === z[2] || z[0] === z[2]);
      expect(pan.result.keTi.includes('连珠'), pan.hash.slice(0, 8)).toBe(allSame);
      expect(pan.result.keTi.includes('联茹'), pan.hash.slice(0, 8)).toBe(twoSame);
      if (allSame) lianZhu++;
      if (twoSame) lianRu++;
    }
    expect(lianZhu).toBeGreaterThan(0);
    expect(lianRu).toBeGreaterThan(0);
  });

  it('三交：三传皆四仲时命中，否则必不命中', () => {
    let hits = 0;
    for (const pan of PANTS) {
      const should = pan.result.sanChuan.every((c) => SI_ZHONG.includes(c.zhi));
      expect(pan.result.keTi.includes('三交'), pan.hash.slice(0, 8)).toBe(should);
      if (should) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('间传：干支同位且四课无克时命中，否则必不命中', () => {
    let hits = 0;
    for (const pan of PANTS) {
      const jiGong = [2, 4, 5, 7, 5, 7, 8, 10, 11, 1][pan.input.core.dayGZ.gan]!;
      const noKe = pan.result.siKe.every((k) => k.relation === 'none');
      const should = jiGong === pan.input.core.dayGZ.zhi && noKe;
      expect(pan.result.keTi.includes('间传'), pan.hash.slice(0, 8)).toBe(should);
      if (should) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('全局：三传与四课上神成三合局时命中相应局名', () => {
    const groups: { name: string; zhis: DiZhi[] }[] = [
      { name: '曲直', zhis: [11, 3, 7] },
      { name: '炎上', zhis: [2, 6, 10] },
      { name: '从革', zhis: [5, 9, 1] },
      { name: '润下', zhis: [8, 0, 4] },
    ];
    let hits = 0;
    for (const pan of PANTS) {
      const all = [...pan.result.siKe.map((k) => k.upperZhi), ...pan.result.sanChuan.map((c) => c.zhi)];
      const hit = groups.find((g) => g.zhis.every((z) => all.includes(z)));
      for (const g of groups) {
        expect(
          pan.result.keTi.includes(`全局（${g.name}）`),
          pan.hash.slice(0, 8),
        ).toBe(hit?.name === g.name);
      }
      if (hit) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('天网（罗网）：占时与用神俱克日干时命中，否则必不命中', () => {
    const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
    const ZHI_WX = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];
    const GAN_WX = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
    let hits = 0;
    for (const pan of PANTS) {
      const ganWx = GAN_WX[pan.input.core.dayGZ.gan]!;
      const hourWx = ZHI_WX[pan.input.core.hourBranch]!;
      const chuWx = ZHI_WX[pan.result.sanChuan[0]!.zhi]!;
      const should = KE[hourWx] === ganWx && KE[chuWx] === ganWx;
      expect(pan.result.keTi.includes('天网（罗网）'), pan.hash.slice(0, 8)).toBe(should);
      if (should) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('斩关：魁罡发用或用神为辰戌丑未时命中，否则必不命中', () => {
    let hits = 0;
    for (const pan of PANTS) {
      const g = pan.input.core.dayGZ.gan;
      const z = pan.input.core.dayGZ.zhi;
      const kuiGang =
        (g === 6 && (z === 4 || z === 10)) || (g === 8 && z === 4) || (g === 4 && z === 10);
      const chu = pan.result.sanChuan[0]!.zhi;
      const should =
        (kuiGang && chu === z) || [1, 4, 7, 10].includes(chu);
      expect(pan.result.keTi.includes('斩关'), pan.hash.slice(0, 8)).toBe(should);
      if (should) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('九丑：日支四正且日干属乙戊己辛壬时命中，否则必不命中', () => {
    let hits = 0;
    for (const pan of PANTS) {
      const should =
        SI_ZHONG.includes(pan.input.core.dayGZ.zhi) &&
        [1, 4, 5, 7, 8].includes(pan.input.core.dayGZ.gan);
      expect(pan.result.keTi.includes('九丑'), pan.hash.slice(0,  8)).toBe(should);
      if (should) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });
});

describe('扩展课体不改变四课三传与宗门', () => {
  it('同一输入两次排盘：四课三传、宗门一致，仅课体列表稳定', () => {
    const input = {
      mode: 'manual-ganzhi' as const,
      core: {
        dayGZ: { gan: 5 as TianGan, zhi: Z('未') },
        yueJiang: Z('子'),
        hourBranch: Z('申'),
        isDay: true,
        yueJian: Z('子'),
      },
    };
    const a = compute(input, DAQUAN_STANDARD);
    const b = compute(input, DAQUAN_STANDARD);
    expect(a.result.sanChuan).toEqual(b.result.sanChuan);
    expect(a.result.siKe).toEqual(b.result.siKe);
    expect(a.result.zongMen).toBe(b.result.zongMen);
    expect(a.result.keTi).toEqual(b.result.keTi);
    expect(a.hash).toBe(b.hash);
    // 九宗门课体仍在（别责/芜淫 等由九宗门给出）
    expect(a.result.keTi.length).toBeGreaterThan(0);
  });

  it('未实现的模糊课体在 KETI_SKIPPED 中登记（宁缺毋滥）', () => {
    expect(KETI_SKIPPED).toContain('福德');
    expect(KETI_SKIPPED).toContain('天寇');
    for (const pan of PANTS.slice(0, 200)) {
      for (const skipped of KETI_SKIPPED) {
        expect(pan.result.keTi).not.toContain(skipped);
      }
    }
  });

  it('课体名不含未登记项（全部命中项均有歌诀依据）', () => {
    const known = new Set([
      '三奇', '六仪', '玄胎', '连珠', '联茹', '间传', '全局（曲直）', '全局（炎上）',
      '全局（从革）', '全局（润下）', '全局（稼穑）', '铸印', '斫轮', '斩关', '闭口',
      '九丑', '游子', '三交', '乱首', '赘婿', '芜淫', '解离', '孤寡', '轩盖', '龙战',
      '天网（罗网）', '盘珠（回还）', '天恩', '龙德', '官爵', '富贵', '荣华', '德庆',
      '合欢', '和美', '引从', '亨通', '繁昌', '三光', '三阳', '度厄', '无禄', '绝嗣',
      '侵害', '刑伤', '二烦', '天祸', '天狱', '魄化', '三阴', '死奇', '殃咎', '励德',
      '鬼墓', '淫', '冲破', '灾厄',
      // 九宗门原有课体
      '重审', '元首', '知一', '涉害', '缀瑕', '复等', '见机', '察微', '八专', '独足',
      '不虞', '杜传', '自任', '自信', '井栏射', '无亲', '蒿矢', '弹射', '虎视转蓬',
      '冬蛇掩目', '别责', '芜淫', '无依', '返吟',
    ]);
    for (const pan of PANTS) {
      for (const k of pan.result.keTi) {
        expect(known.has(k), `未登记课体：${k}`).toBe(true);
      }
    }
  });

  it('宽口径课体（铸印/斩关等）在判定依据中标注需复核', () => {
    expect(KETI_EVIDENCE['铸印']).toBe('broad');
    expect(KETI_EVIDENCE['斩关']).toBe('broad');
    const sample = PANTS.find((p) => p.result.keTi.includes('铸印'));
    expect(sample).toBeDefined();
    if (!sample) return;
    const hit = detectKeTi({
      dayGZ: sample.input.core.dayGZ,
      yueJiang: sample.input.core.yueJiang,
      hourBranch: sample.input.core.hourBranch,
      ...(sample.input.core.yueJian !== undefined ? { yueJian: sample.input.core.yueJian } : {}),
      siKe: sample.result.siKe,
      sanChuan: [
        sample.result.sanChuan[0]!.zhi,
        sample.result.sanChuan[1]!.zhi,
        sample.result.sanChuan[2]!.zhi,
      ],
      gongWei: sample.result.gongWei,
      offset: sample.result.tianPanOffset,
      xunShouZhi: sample.result.xunShouZhi,
      kongWang: sample.result.kongWang,
      wangXiangMode: DAQUAN_STANDARD.wangXiangMode,
    }).find((h) => h.name === '铸印');
    expect(hit?.strength).toBe('broad');
    expect(hit?.basis).toContain('宽口径');
  });
});
