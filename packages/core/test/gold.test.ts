import { describe, expect, it } from 'vitest';
import {
  DAQUAN_STANDARD,
  DI_ZHI,
  TIAN_GAN,
  anTianJiang,
  compute,
  deriveRulePack,
  rulePackParamsHash,
  sheHaiDepth,
  type DiZhi,
  type GanZhi,
  type Pan,
  type RulePack,
  type TianGan,
} from '../src/index.js';

const Z = (name: string): DiZhi => DI_ZHI.indexOf(name as (typeof DI_ZHI)[number]) as DiZhi;
const G = (name: string): TianGan => TIAN_GAN.indexOf(name as (typeof TIAN_GAN)[number]) as TianGan;
const gz = (gan: string, zhi: string): GanZhi => ({ gan: G(gan), zhi: Z(zhi) });

function panOf(
  day: string,
  yueJiang: string,
  hour: string,
  isDay: boolean,
  rulepack: RulePack = DAQUAN_STANDARD,
): Pan {
  return compute(
    {
      mode: 'manual-ganzhi',
      core: { dayGZ: gz(day[0]!, day[1]!), yueJiang: Z(yueJiang), hourBranch: Z(hour), isDay },
    },
    rulepack,
  );
}

const chuanZhi = (p: Pan): DiZhi[] => p.result.sanChuan.map((c) => c.zhi);
const kePairs = (p: Pan): [DiZhi, DiZhi][] =>
  p.result.siKe.map((k) => [k.lowerZhi, k.upperZhi] as [DiZhi, DiZhi]);

describe('§9.2 黄金种子用例 G1–G6', () => {
  it('G1 辛酉日亥将子时夜：课二==课三去重、三课不备、阴日别责', () => {
    const p = panOf('辛酉', '亥', '子', false);
    expect(kePairs(p)).toEqual([
      [Z('戌'), Z('酉')],
      [Z('酉'), Z('申')],
      [Z('酉'), Z('申')],
      [Z('申'), Z('未')],
    ]);
    expect(p.result.siKe[0].lowerGan).toBe(G('辛'));
    expect(p.result.siKe[0].relation).toBe('none');
    expect(p.result.siKe[2].isDuplicateOf).toBe(2);
    expect(p.result.kongWang).toEqual([Z('子'), Z('丑')]);
    expect(p.result.zongMen).toBe('别责');
    expect(p.result.sanChuan).toEqual([
      { order: 1, zhi: Z('丑'), dunGan: null, isKong: true, tianJiang: '天后', wuXing: '土', liuQin: '父母', wangXiang: null },
      { order: 2, zhi: Z('酉'), dunGan: G('辛'), isKong: false, tianJiang: '白虎', wuXing: '金', liuQin: '兄弟', wangXiang: null },
      { order: 3, zhi: Z('酉'), dunGan: G('辛'), isKong: false, tianJiang: '白虎', wuXing: '金', liuQin: '兄弟', wangXiang: null },
    ]);
  });

  it('G2 癸丑日寅将寅时夜：八专日遇伏吟有克，课一用癸水而非丑土', () => {
    const p = panOf('癸丑', '寅', '寅', false);
    expect(p.result.isFuYin).toBe(true);
    expect(p.result.siKe[0].relation).toBe('ke');
    expect(p.result.siKe[1].relation).toBe('none');
    expect(p.result.zongMen).toBe('伏吟-不虞');
    expect(chuanZhi(p)).toEqual([Z('丑'), Z('戌'), Z('未')]);
    expect(p.result.sanChuan.map((c) => c.dunGan)).toEqual([G('癸'), G('庚'), G('丁')]);
    expect(p.result.sanChuan.map((c) => c.tianJiang)).toEqual(['太阴', '白虎', '勾陈']);
    expect(p.result.sanChuan.map((c) => c.liuQin)).toEqual(['官鬼', '官鬼', '官鬼']);
  });

  it('G3 壬寅日子将子时夜：伏吟无克、初传亥自刑转支上寅', () => {
    const p = panOf('壬寅', '子', '子', false);
    expect(kePairs(p)).toEqual([
      [Z('亥'), Z('亥')],
      [Z('亥'), Z('亥')],
      [Z('寅'), Z('寅')],
      [Z('寅'), Z('寅')],
    ]);
    expect(p.result.zongMen).toBe('伏吟-自任');
    expect(chuanZhi(p)).toEqual([Z('亥'), Z('寅'), Z('巳')]);
    expect(p.result.sanChuan.map((c) => c.dunGan)).toEqual([G('己'), G('壬'), null]);
    expect(p.result.sanChuan.map((c) => c.tianJiang)).toEqual(['太常', '天后', '朱雀']);
    expect(p.result.sanChuan.map((c) => c.liuQin)).toEqual(['兄弟', '子孙', '妻财']);
  });

  it('G4 壬午日子将子时夜：初传亥自刑、中传午又自刑、末取冲子（杜传）', () => {
    const p = panOf('壬午', '子', '子', false);
    expect(p.result.zongMen).toBe('伏吟-杜传');
    expect(chuanZhi(p)).toEqual([Z('亥'), Z('午'), Z('子')]);
    // 甲戌旬：亥=乙亥、午=壬午、子=丙子（方案 §9.2 表中「午/庚」有误）
    expect(p.result.sanChuan.map((c) => c.dunGan)).toEqual([G('乙'), G('壬'), G('丙')]);
    expect(p.result.sanChuan.map((c) => c.tianJiang)).toEqual(['太常', '六合', '玄武']);
    expect(p.result.sanChuan.map((c) => c.liuQin)).toEqual(['兄弟', '妻财', '兄弟']);
  });

  it('G5 辛丑日午将子时夜：返吟无克取驿马，中取支上、末取干上且落空', () => {
    const p = panOf('辛丑', '午', '子', false);
    expect(p.result.isFanYin).toBe(true);
    expect(kePairs(p)).toEqual([
      [Z('戌'), Z('辰')],
      [Z('辰'), Z('戌')],
      [Z('丑'), Z('未')],
      [Z('未'), Z('丑')],
    ]);
    expect(p.result.zongMen).toBe('返吟-井栏射');
    expect(chuanZhi(p)).toEqual([Z('亥'), Z('未'), Z('辰')]);
    expect(p.result.sanChuan.map((c) => c.dunGan)).toEqual([G('己'), G('乙'), null]);
    expect(p.result.sanChuan.map((c) => c.tianJiang)).toEqual(['六合', '白虎', '太阴']);
    expect(p.result.sanChuan.map((c) => c.liuQin)).toEqual(['子孙', '父母', '父母']);
  });

  it('G6 甲子日亥将子时夜：贼胜于克后比用取阳支子，中末双落空', () => {
    const p = panOf('甲子', '亥', '子', false);
    expect(p.result.siKe.map((k) => k.relation)).toEqual(['ze', 'ze', 'none', 'ke']);
    expect(p.result.zongMen).toBe('比用-知一');
    expect(chuanZhi(p)).toEqual([Z('子'), Z('亥'), Z('戌')]);
    expect(p.result.sanChuan.map((c) => c.dunGan)).toEqual([G('甲'), null, null]);
    expect(p.result.sanChuan.map((c) => c.tianJiang)).toEqual(['白虎', '太常', '玄武']);
    expect(p.result.sanChuan.map((c) => c.liuQin)).toEqual(['父母', '父母', '妻财']);
  });
});

describe('素材带结果课例对拍', () => {
  it('涉害深浅：乙卯日未加卯受克二重、亥加未受克三重，取亥', () => {
    const p = panOf('乙卯', '未', '卯', true);
    expect(kePairs(p)).toEqual([
      [Z('辰'), Z('申')],
      [Z('申'), Z('子')],
      [Z('卯'), Z('未')],
      [Z('未'), Z('亥')],
    ]);
    const rulepack = p.rulepack.params;
    const wei = { upper: Z('未'), lower: Z('卯'), relation: 'ze' as const, source: '第3课' };
    const hai = { upper: Z('亥'), lower: Z('未'), relation: 'ze' as const, source: '第4课' };
    expect(sheHaiDepth(wei, rulepack)).toBe(2);
    expect(sheHaiDepth(hai, rulepack)).toBe(3);
    expect(p.result.zongMen).toBe('涉害-深浅');
    expect(chuanZhi(p)).toEqual([Z('亥'), Z('卯'), Z('未')]);
  });

  it('见机：丙子日亥将辰时，子寅各受克四重，取孟上神子', () => {
    const p = panOf('丙子', '亥', '辰', true);
    expect(p.result.siKe[2].isDuplicateOf).toBe(2);
    expect(p.result.zongMen).toBe('涉害-见机');
    expect(chuanZhi(p)).toEqual([Z('子'), Z('未'), Z('寅')]);
  });

  it('察微：庚午日申将辰时，辰寅各受克二重，取仲上神辰', () => {
    const p = panOf('庚午', '申', '辰', true);
    expect(p.result.zongMen).toBe('涉害-察微');
    expect(chuanZhi(p)).toEqual([Z('辰'), Z('申'), Z('子')]);
  });

  it('昴星虎视转蓬：戊寅日申时子将', () => {
    const p = panOf('戊寅', '子', '申', true);
    expect(kePairs(p)).toEqual([
      [Z('巳'), Z('酉')],
      [Z('酉'), Z('丑')],
      [Z('寅'), Z('午')],
      [Z('午'), Z('戌')],
    ]);
    expect(p.result.zongMen).toBe('昴星-虎视转蓬');
    expect(chuanZhi(p)).toEqual([Z('丑'), Z('午'), Z('酉')]);
  });

  it('昴星冬蛇掩目：丁亥日寅时巳将', () => {
    const p = panOf('丁亥', '巳', '寅', false);
    expect(p.result.zongMen).toBe('昴星-冬蛇掩目');
    expect(chuanZhi(p)).toEqual([Z('午'), Z('戌'), Z('寅')]);
  });

  it('别责阳日：丙辰日巳时午将，取辛寄宫戌上神亥', () => {
    const p = panOf('丙辰', '午', '巳', true);
    expect(p.result.siKe[3].isDuplicateOf).toBe(1);
    expect(p.result.zongMen).toBe('别责');
    expect(chuanZhi(p)).toEqual([Z('亥'), Z('午'), Z('午')]);
  });

  it('遥克蒿矢：壬辰日寅时巳将，未戌遥克日干，取比者戌', () => {
    const p = panOf('壬辰', '巳', '寅', true);
    expect(p.result.zongMen).toBe('遥克-蒿矢');
    expect(chuanZhi(p)).toEqual([Z('戌'), Z('丑'), Z('辰')]);
  });

  it('遥克弹射：壬申日申时亥将，日干遥克第二课巳火', () => {
    const p = panOf('壬申', '亥', '申', true);
    expect(p.result.zongMen).toBe('遥克-弹射');
    expect(chuanZhi(p)).toEqual([Z('巳'), Z('申'), Z('亥')]);
  });

  it('伏吟杜传：壬辰日伏吟，初亥自刑、中辰自刑、末取辰冲戌', () => {
    const p = panOf('壬辰', '子', '子', true);
    expect(p.result.zongMen).toBe('伏吟-杜传');
    expect(chuanZhi(p)).toEqual([Z('亥'), Z('辰'), Z('戌')]);
  });

  it('伏吟自信：辛卯日伏吟，卯刑子、子不可复刑卯，末取子冲午', () => {
    const p = panOf('辛卯', '子', '子', false);
    expect(p.result.zongMen).toBe('伏吟-自信');
    expect(chuanZhi(p)).toEqual([Z('卯'), Z('子'), Z('午')]);
  });

  it('伏吟有克且初传自刑：乙酉日伏吟，初辰、中取支上酉、末取酉冲卯', () => {
    const p = panOf('乙酉', '子', '子', false);
    expect(p.result.zongMen).toBe('伏吟-不虞');
    expect(chuanZhi(p)).toEqual([Z('辰'), Z('酉'), Z('卯')]);
  });
});

describe('八专步长口径（RulePack.baZhuanStep）', () => {
  const step3: RulePack = {
    ...DAQUAN_STANDARD,
    id: 'daquan-standard-baZhuan3',
    version: '1.0.0',
    label: '八专不含本位计数',
    baZhuanStep: 3,
  };

  it('默认口径（含本位，step=2）：甲寅日辰时丑将取丑', () => {
    const p = panOf('甲寅', '丑', '辰', true);
    expect(p.result.zongMen).toBe('八专');
    expect(chuanZhi(p)).toEqual([Z('丑'), Z('亥'), Z('亥')]);
  });

  it('默认口径（含本位，step=2）：丁未日返吟无克归八专取巳', () => {
    const p = panOf('丁未', '午', '子', false);
    expect(p.result.zongMen).toBe('返吟-八专');
    expect(chuanZhi(p)).toEqual([Z('巳'), Z('丑'), Z('丑')]);
  });

  it('不含本位口径（step=3）：甲寅日辰时丑将取寅', () => {
    const p = panOf('甲寅', '丑', '辰', true, step3);
    expect(p.result.zongMen).toBe('八专');
    expect(chuanZhi(p)).toEqual([Z('寅'), Z('亥'), Z('亥')]);
  });

  it('不含本位口径（step=3）：丁未日返吟无克归八专取辰', () => {
    const p = panOf('丁未', '午', '子', false, step3);
    expect(p.result.zongMen).toBe('返吟-八专');
    expect(chuanZhi(p)).toEqual([Z('辰'), Z('丑'), Z('丑')]);
  });
});

describe('贵人临辰戌（guiRenChenXu）', () => {
  // 《六壬大全》：「贵人临辰戌者，以冲为神，临辰冲申，临戌冲寅，乃天乙所临之位，诸将并随天乙顺逆、前后取之。」
  const chongWeiShen: RulePack = {
    ...DAQUAN_STANDARD,
    id: 'daquan-standard-chong-wei-shen',
    version: '1.0.0',
    label: '贵人临辰戌以冲为神',
    guiRenChenXu: 'chong-wei-shen',
  };

  it('照排（默认）：甲日昼贵丑临地盘辰，论怀怒/入狱，顺布', () => {
    const r = anTianJiang(G('甲'), true, 9, DAQUAN_STANDARD);
    expect(r.guiRenZhi).toBe(Z('丑'));
    expect(r.guiRenPalace).toBe(Z('辰'));
    expect(r.isClockwise).toBe(true);
    expect(r.byDiZhi[Z('辰')]).toBe('贵人');
    expect(new Set(r.byDiZhi).size).toBe(12);
  });

  it('照排（默认）：甲日昼贵丑临地盘戌，逆布', () => {
    const r = anTianJiang(G('甲'), true, 3, DAQUAN_STANDARD);
    expect(r.guiRenPalace).toBe(Z('戌'));
    expect(r.isClockwise).toBe(false);
    expect(r.byDiZhi[Z('戌')]).toBe('贵人');
  });

  it('以冲为神：临辰改落申宫，逆布（辰申斜冲，非六冲）', () => {
    const r = anTianJiang(G('甲'), true, 9, chongWeiShen);
    expect(r.guiRenZhi).toBe(Z('丑'));
    expect(r.guiRenPalace).toBe(Z('申'));
    expect(r.isClockwise).toBe(false);
    expect(r.byDiZhi[Z('申')]).toBe('贵人');
    expect(r.byDiZhi[Z('辰')]).toBe('勾陈');
    expect(new Set(r.byDiZhi).size).toBe(12);
  });

  it('以冲为神：临戌改落寅宫，顺布', () => {
    const r = anTianJiang(G('甲'), true, 3, chongWeiShen);
    expect(r.guiRenPalace).toBe(Z('寅'));
    expect(r.isClockwise).toBe(true);
    expect(r.byDiZhi[Z('寅')]).toBe('贵人');
    expect(new Set(r.byDiZhi).size).toBe(12);
  });

  it('以冲为神：贵人不在辰戌时与照排完全一致', () => {
    for (let offset = 0; offset < 12; offset++) {
      const a = anTianJiang(G('甲'), true, offset, DAQUAN_STANDARD);
      const b = anTianJiang(G('甲'), true, offset, chongWeiShen);
      if (a.guiRenPalace === Z('辰') || a.guiRenPalace === Z('戌')) continue;
      expect(b).toEqual(a);
    }
  });
});

describe('口径可切换', () => {
  it('涉害计数改 victim-only 后，庚午日课例由察微变为深浅（辰受克二重 > 寅一重）', () => {
    const victimOnly: RulePack = {
      ...DAQUAN_STANDARD,
      id: 'victim-only',
      version: '1.0.0',
      label: '仅计受克',
      sheHai: { ...DAQUAN_STANDARD.sheHai, countMode: 'victim-only' },
    };
    expect(panOf('庚午', '申', '辰', true).result.zongMen).toBe('涉害-察微');
    const p = panOf('庚午', '申', '辰', true, victimOnly);
    expect(p.result.zongMen).toBe('涉害-深浅');
    expect(chuanZhi(p)[0]).toBe(Z('辰'));
  });

  it('同一输入与口径的哈希稳定', () => {
    const a = panOf('甲子', '亥', '子', false);
    const b = panOf('甲子', '亥', '子', false);
    expect(a.hash).toBe(b.hash);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('修改口径参数会派生 version 并记录 paramsHash，恢复预设后回到原版本', () => {
    const custom = deriveRulePack(DAQUAN_STANDARD, { baZhuanStep: 3 });
    expect(custom.id).toBe(DAQUAN_STANDARD.id);
    expect(custom.version).not.toBe(DAQUAN_STANDARD.version);
    expect(rulePackParamsHash(custom)).toMatch(/^[0-9a-f]{64}$/);

    const pan = panOf('甲子', '亥', '子', false, custom);
    expect(pan.rulepack.version).toBe(custom.version);
    expect(pan.rulepack.paramsHash).toBe(rulePackParamsHash(custom));
    expect(pan.hash).not.toBe(panOf('甲子', '亥', '子', false).hash);

    const restored = deriveRulePack(custom, { baZhuanStep: 2 });
    expect(restored.version).toBe(DAQUAN_STANDARD.version);
  });
});
