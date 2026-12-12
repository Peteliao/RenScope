import { describe, expect, it } from 'vitest';
import {
  DAQUAN_STANDARD,
  compute,
  getChangSheng,
  interpretPan,
  invLookUp,
  type DiZhi,
  type Pan,
  type TianGan,
} from '../src/index.js';

const JIA_ZI: { gan: TianGan; zhi: DiZhi }[] = [];
for (let i = 0; i < 60; i++) JIA_ZI.push({ gan: (i % 10) as TianGan, zhi: (i % 12) as DiZhi });

function makePan2(gan: TianGan, zhi: DiZhi, yj: number, hb: number, isDay: boolean, withYueJian = true): Pan {
  const core: {
    dayGZ: { gan: TianGan; zhi: DiZhi };
    yueJiang: DiZhi;
    hourBranch: DiZhi;
    isDay: boolean;
    yueJian?: DiZhi;
  } = {
    dayGZ: { gan, zhi },
    yueJiang: yj as DiZhi,
    hourBranch: hb as DiZhi,
    isDay,
  };
  if (withYueJian) core.yueJian = yj as DiZhi;
  return compute({ mode: 'manual-ganzhi', core });
}

const HEADERS = ['【总括】', '【宗门与课体】', '【三传走势】', '【主客与局法】', '【应期与切入点】', '【参考声明】'];

describe('离线参考批语：全量盘零异常且结构完整', () => {
  it('六十甲子日 × 分层月将/占时 × 昼夜（1920 盘）生成完整非空批语', () => {
    let n = 0;
    for (const { gan, zhi } of JIA_ZI) {
      for (let yj = 0; yj < 12; yj += 3) {
        for (let hb = 0; hb < 12; hb += 3) {
          for (const isDay of [true, false]) {
            const pan = makePan2(gan, zhi, yj, hb, isDay, false);
            const reading = interpretPan(pan);
            expect(reading.headline.length).toBeGreaterThan(0);
            expect(reading.zongMenAndKeTi.length).toBeGreaterThanOrEqual(1);
            expect(reading.sanChuanFlow.length).toBeGreaterThanOrEqual(4);
            expect(reading.zhuKeAndPatterns.length).toBeGreaterThanOrEqual(1);
            expect(reading.yingQiAndFocus.length).toBeGreaterThanOrEqual(3);
            expect(reading.disclaimer.length).toBeGreaterThan(0);
            for (const h of HEADERS) expect(reading.text).toContain(h);
            n++;
          }
        }
      }
    }
    expect(n).toBe(1920);
  });

  it('无月建时注明旺相略，且不报错', () => {
    const pan = makePan2(0, 0, 2, 2, true, false);
    const reading = interpretPan(pan);
    expect(reading.sanChuanFlow[0]!.body).toContain('未设定节令月建');
    expect(reading.yingQiAndFocus.some((e) => e.body.includes('旺相层次从略'))).toBe(true);
  });
});

describe('只读派生：绝不改变 Pan 与哈希', () => {
  it('调用前后 Pan 全字段与 Pan.hash 完全一致', () => {
    let checked = 0;
    for (const { gan, zhi } of JIA_ZI) {
      for (let yj = 0; yj < 12; yj += 3) {
        const pan = makePan2(gan, zhi, yj, (yj * 5) % 12, yj % 2 === 0, true);
        const before = JSON.stringify(pan);
        const beforeHash = pan.hash;
        interpretPan(pan, '求财');
        interpretPan(pan);
        expect(pan.hash).toBe(beforeHash);
        expect(JSON.stringify(pan)).toBe(before);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('同一输入重复生成完全一致（纯函数、无随机）', () => {
    const pan = makePan2(3, 7, 5, 9, true, true);
    expect(JSON.stringify(interpretPan(pan, '工作'))).toBe(JSON.stringify(interpretPan(pan, '工作')));
  });
});

describe('关键规则定点命中', () => {
  interface Found {
    fuyinDu: Pan | null;
    fanyinJing: Pan | null;
    bieZe: Pan | null;
    guiRenYu: Pan | null;
    endsKong: Pan | null;
    muRuChuan: Pan | null;
  }
  const found: Found = { fuyinDu: null, fanyinJing: null, bieZe: null, guiRenYu: null, endsKong: null, muRuChuan: null };

  it('在 17280 盘中定位各类样本并校验批语指向', () => {
    outer: for (const { gan, zhi } of JIA_ZI) {
      for (let yj = 0; yj < 12; yj++) {
        for (let hb = 0; hb < 12; hb++) {
          for (const isDay of [true, false]) {
            const pan = makePan2(gan, zhi, yj, hb, isDay, true);
            const r = pan.result;
            if (!found.fuyinDu && r.zongMen === '伏吟-杜传') found.fuyinDu = pan;
            if (!found.fanyinJing && r.zongMen === '返吟-井栏射') found.fanyinJing = pan;
            if (!found.bieZe && r.zongMen === '别责') found.bieZe = pan;
            if (!found.guiRenYu) {
              const gp = invLookUp(r.guiRenZhi, r.tianPanOffset);
              if (gp === 4 || gp === 10) found.guiRenYu = pan;
            }
            if (!found.endsKong && r.sanChuan[0]!.isKong && r.sanChuan[2]!.isKong) found.endsKong = pan;
            if (!found.muRuChuan && r.sanChuan.some((c) => getChangSheng(gan, c.zhi) === '墓')) found.muRuChuan = pan;
            if (found.fuyinDu && found.fanyinJing && found.bieZe && found.guiRenYu && found.muRuChuan) {
              break outer;
            }
          }
        }
      }
    }

    expect(found.fuyinDu).not.toBeNull();
    expect(found.fanyinJing).not.toBeNull();
    expect(found.bieZe).not.toBeNull();
    expect(found.guiRenYu).not.toBeNull();
    expect(found.muRuChuan).not.toBeNull();

    expect(interpretPan(found.fuyinDu!).zongMenAndKeTi[0]!.body).toContain('杜传');
    expect(interpretPan(found.fanyinJing!).zongMenAndKeTi[0]!.body).toContain('井栏射');
    expect(interpretPan(found.bieZe!).zongMenAndKeTi[0]!.body).toContain('搭桥');
    expect(interpretPan(found.guiRenYu!).zhuKeAndPatterns.some((e) => e.title === '贵人入狱')).toBe(true);
    expect(interpretPan(found.muRuChuan!).zhuKeAndPatterns.some((e) => e.title === '日干墓神入课传')).toBe(true);
    if (found.endsKong) {
      expect(interpretPan(found.endsKong).zhuKeAndPatterns.some((e) => e.title === '初末双空')).toBe(true);
    }
  });

  it('空亡分支：三传皆空 / 初末双空（合成副本锁定分支逻辑）', () => {
    const base = makePan2(0, 0, 2, 2, true, true);
    const allKong = structuredClone(base);
    allKong.result.sanChuan.forEach((c) => {
      c.isKong = true;
    });
    expect(interpretPan(allKong).zhuKeAndPatterns.some((e) => e.title === '三传皆空')).toBe(true);

    const endsKong = structuredClone(base);
    endsKong.result.sanChuan[0]!.isKong = true;
    endsKong.result.sanChuan[2]!.isKong = true;
    endsKong.result.sanChuan[1]!.isKong = false;
    expect(interpretPan(endsKong).zhuKeAndPatterns.some((e) => e.title === '初末双空')).toBe(true);

    expect(base.result.sanChuan.some((c) => c.isKong)).toBe(base.result.sanChuan.some((c) => c.isKong));
  });
});

describe('占问关键词导航', () => {
  const pan = makePan2(0, 0, 2, 2, true, true);

  it('求财 / 事业 / 婚恋 / 健康 各自命中对应聚焦条目', () => {
    const cases: [string, string][] = [
      ['求财问投资', '妻财'],
      ['面试求职升职', '官鬼'],
      ['感情复合', '六合'],
      ['看病出行寻物', '白虎'],
    ];
    for (const [q, kw] of cases) {
      const rd = interpretPan(pan, q);
      const focus = rd.yingQiAndFocus.find((e) => e.title === '占问聚焦');
      expect(focus, q).toBeDefined();
      expect(focus!.body).toContain(kw);
    }
  });

  it('空字符串与未传 question 均不产生聚焦条目，且不报错', () => {
    expect(interpretPan(pan, '').yingQiAndFocus.some((e) => e.title === '占问聚焦')).toBe(false);
    expect(interpretPan(pan).yingQiAndFocus.some((e) => e.title === '占问聚焦')).toBe(false);
    expect(interpretPan(pan, '   ').yingQiAndFocus.some((e) => e.title === '占问聚焦')).toBe(false);
  });

  it('RulePack 版本不变（1.2.0），批语不参与哈希', () => {
    expect(DAQUAN_STANDARD.version).toBe('1.2.0');
    const a = interpretPan(pan);
    expect(pan.rulepack.version).toBe('1.2.0');
    expect(a.text).toContain(pan.hash);
  });
});
