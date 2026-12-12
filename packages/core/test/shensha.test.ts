import { describe, expect, it } from 'vitest';
import {
  DAQUAN_STANDARD,
  DI_ZHI,
  GAN_SHA_TABLES,
  JI_GONG,
  MONTH_SHA_TABLES,
  TIAN_DE_BY_YUE_JIAN,
  YUE_DE_BY_YUE_JIAN,
  ZHI_SHA_TABLES,
  compute,
  computeShenSha,
  type DiZhi,
  type GanZhi,
  type TianGan,
} from '../src/index.js';

const Z = (name: string): DiZhi => DI_ZHI.indexOf(name as (typeof DI_ZHI)[number]) as DiZhi;
const G = (name: string): TianGan =>
  ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'].indexOf(name) as TianGan;

const gz = (gan: string, zhi: string): GanZhi => ({ gan: G(gan), zhi: Z(zhi) });

describe('神煞表结构：长度与值域', () => {
  it('全部 10 天干煞数组长度 === 10，值域 0..11', () => {
    for (const [name, table] of Object.entries(GAN_SHA_TABLES)) {
      expect(table.length, name).toBe(10);
      for (const v of table) {
        expect(Number.isInteger(v), name).toBe(true);
        expect(v, name).toBeGreaterThanOrEqual(0);
        expect(v, name).toBeLessThanOrEqual(11);
      }
    }
  });

  it('全部 12 支煞数组长度 === 12，值域 0..11', () => {
    for (const [name, table] of Object.entries(ZHI_SHA_TABLES)) {
      expect(table.length, name).toBe(12);
      for (const v of table) {
        expect(Number.isInteger(v), name).toBe(true);
        expect(v, name).toBeGreaterThanOrEqual(0);
        expect(v, name).toBeLessThanOrEqual(11);
      }
    }
  });

  it('全部月煞数组长度 === 12，值域 0..11', () => {
    for (const [name, table] of Object.entries(MONTH_SHA_TABLES)) {
      expect(table.length, name).toBe(12);
      for (const v of table) {
        expect(Number.isInteger(v), name).toBe(true);
        expect(v, name).toBeGreaterThanOrEqual(0);
        expect(v, name).toBeLessThanOrEqual(11);
      }
    }
  });

  it('天德 / 月德 / 月合 三表亦为 12 位且值域合法', () => {
    for (const t of [TIAN_DE_BY_YUE_JIAN, YUE_DE_BY_YUE_JIAN]) {
      expect(t.length).toBe(12);
      for (const v of t) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(11);
      }
    }
  });
});

describe('素材勘误（已核实项必须被锁死）', () => {
  it('勘误①：天德十一月（子月）为巽卦（巳宫），不是「己」', () => {
    // 子月 → 巽 → 巳(5)
    expect(TIAN_DE_BY_YUE_JIAN[Z('子')]).toBe(Z('巳'));
    // 其余月位复核：正月丁(寄未)、二月坤(申)、三月壬(亥)、四月辛(戌)、五月乾(亥)、
    // 六月甲(寅)、七月癸(丑)、八月艮(寅)、九月丙(巳)、十月乙(辰)、十二月庚(申)
    expect(TIAN_DE_BY_YUE_JIAN[Z('寅')]).toBe(JI_GONG[G('丁')]);
    expect(TIAN_DE_BY_YUE_JIAN[Z('卯')]).toBe(Z('申')); // 坤
    expect(TIAN_DE_BY_YUE_JIAN[Z('辰')]).toBe(JI_GONG[G('壬')]);
    expect(TIAN_DE_BY_YUE_JIAN[Z('巳')]).toBe(JI_GONG[G('辛')]);
    expect(TIAN_DE_BY_YUE_JIAN[Z('午')]).toBe(Z('亥')); // 乾
    expect(TIAN_DE_BY_YUE_JIAN[Z('未')]).toBe(JI_GONG[G('甲')]);
    expect(TIAN_DE_BY_YUE_JIAN[Z('申')]).toBe(JI_GONG[G('癸')]);
    expect(TIAN_DE_BY_YUE_JIAN[Z('酉')]).toBe(Z('寅')); // 艮
    expect(TIAN_DE_BY_YUE_JIAN[Z('戌')]).toBe(JI_GONG[G('丙')]);
    expect(TIAN_DE_BY_YUE_JIAN[Z('亥')]).toBe(JI_GONG[G('乙')]);
    expect(TIAN_DE_BY_YUE_JIAN[Z('丑')]).toBe(JI_GONG[G('庚')]);
  });

  it('勘误②：死神（火烛）第 12 位（丑月）补全为辰', () => {
    expect(MONTH_SHA_TABLES.死神.length).toBe(12);
    expect(MONTH_SHA_TABLES.死神[Z('丑')]).toBe(Z('辰'));
    // 顺行起点：寅月为巳
    expect(MONTH_SHA_TABLES.死神[Z('寅')]).toBe(Z('巳'));
  });

  it('勘误③：天干型神煞经十干寄宫映射；四维卦 乾=亥、艮=寅、巽=巳、坤=申', () => {
    expect(JI_GONG[G('丁')]).toBe(Z('未'));
    expect(JI_GONG[G('壬')]).toBe(Z('亥'));
    expect(JI_GONG[G('辛')]).toBe(Z('戌'));
    expect(JI_GONG[G('甲')]).toBe(Z('寅'));
    expect(JI_GONG[G('癸')]).toBe(Z('丑'));
    expect(JI_GONG[G('丙')]).toBe(Z('巳'));
    expect(JI_GONG[G('乙')]).toBe(Z('辰'));
    expect(JI_GONG[G('庚')]).toBe(Z('申'));
    // 月德：寅午戌→丙、申子辰→壬、亥卯未→甲、巳酉丑→庚
    expect(YUE_DE_BY_YUE_JIAN[Z('寅')]).toBe(JI_GONG[G('丙')]);
    expect(YUE_DE_BY_YUE_JIAN[Z('子')]).toBe(JI_GONG[G('壬')]);
    expect(YUE_DE_BY_YUE_JIAN[Z('卯')]).toBe(JI_GONG[G('甲')]);
    expect(YUE_DE_BY_YUE_JIAN[Z('巳')]).toBe(JI_GONG[G('庚')]);
  });
});

describe('岁煞族（年支）', () => {
  it('岁煞按三合墓库取：申子辰→未、巳酉丑→辰、寅午戌→丑、亥卯未→戌', () => {
    const yearOf = (yearZhi: DiZhi): Record<string, number> => {
      const { summary } = computeShenSha({
        dayGZ: gz('甲', '子'),
        yearGZ: { gan: G('甲'), zhi: yearZhi },
        yueJian: Z('寅'),
      });
      const palace = summary.palaces.find((p) => p.names.includes('岁煞'))!;
      return { palace: palace.diZhi };
    };
    expect(yearOf(Z('子')).palace).toBe(Z('未'));
    expect(yearOf(Z('辰')).palace).toBe(Z('未'));
    expect(yearOf(Z('申')).palace).toBe(Z('未'));
    expect(yearOf(Z('丑')).palace).toBe(Z('辰'));
    expect(yearOf(Z('巳')).palace).toBe(Z('辰'));
    expect(yearOf(Z('酉')).palace).toBe(Z('辰'));
    expect(yearOf(Z('寅')).palace).toBe(Z('丑'));
    expect(yearOf(Z('午')).palace).toBe(Z('丑'));
    expect(yearOf(Z('戌')).palace).toBe(Z('丑'));
    expect(yearOf(Z('卯')).palace).toBe(Z('戌'));
    expect(yearOf(Z('未')).palace).toBe(Z('戌'));
    expect(yearOf(Z('亥')).palace).toBe(Z('戌'));
  });

  it('岁破与大耗同落太岁之冲；丧门/吊客/病符/岁虎按歌诀前后位移', () => {
    const { summary } = computeShenSha({
      dayGZ: gz('甲', '子'),
      yearGZ: { gan: G('甲'), zhi: Z('子') },
      yueJian: Z('寅'),
    });
    const palaceOf = (name: string): DiZhi =>
      summary.palaces.find((p) => p.names.includes(name))!.diZhi;
    expect(palaceOf('太岁')).toBe(Z('子'));
    expect(palaceOf('岁破')).toBe(Z('午'));
    expect(palaceOf('大耗')).toBe(Z('午'));
    expect(palaceOf('丧门')).toBe(Z('戌')); // 前二
    expect(palaceOf('吊客')).toBe(Z('寅')); // 后二
    expect(palaceOf('病符')).toBe(Z('丑')); // 后一
    expect(palaceOf('岁虎')).toBe(Z('辰')); // 后四
    expect(palaceOf('力士')).toBe(Z('亥')); // 前一
    expect(palaceOf('奏书')).toBe(Z('巳')); // 后五
    expect(palaceOf('博士')).toBe(Z('亥')); // 奏书之冲
  });

  it('缺年柱时略过岁煞族并注明原因', () => {
    const { summary } = computeShenSha({ dayGZ: gz('甲', '子'), yueJian: Z('寅') });
    expect(summary.counts.year).toBe(0);
    expect(summary.skipped.some((s) => s.includes('year'))).toBe(true);
  });
});

describe('干煞族与支煞族', () => {
  it('日德：甲己寅、乙庚申、丙辛戊癸巳、丁壬亥', () => {
    expect(GAN_SHA_TABLES.日德[G('甲')]).toBe(Z('寅'));
    expect(GAN_SHA_TABLES.日德[G('己')]).toBe(Z('寅'));
    expect(GAN_SHA_TABLES.日德[G('乙')]).toBe(Z('申'));
    expect(GAN_SHA_TABLES.日德[G('庚')]).toBe(Z('申'));
    expect(GAN_SHA_TABLES.日德[G('丙')]).toBe(Z('巳'));
    expect(GAN_SHA_TABLES.日德[G('戊')]).toBe(Z('巳'));
    expect(GAN_SHA_TABLES.日德[G('癸')]).toBe(Z('巳'));
    expect(GAN_SHA_TABLES.日德[G('丁')]).toBe(Z('亥'));
    expect(GAN_SHA_TABLES.日德[G('壬')]).toBe(Z('亥'));
  });

  it('支煞十二建星：劫杀/岁煞/驿马/华盖按日支三合局', () => {
    expect(ZHI_SHA_TABLES.劫杀[Z('子')]).toBe(Z('巳'));
    expect(ZHI_SHA_TABLES.劫杀[Z('寅')]).toBe(Z('亥'));
    expect(ZHI_SHA_TABLES.日支岁煞[Z('子')]).toBe(Z('未'));
    expect(ZHI_SHA_TABLES.支马[Z('子')]).toBe(Z('寅'));
    expect(ZHI_SHA_TABLES.支马[Z('巳')]).toBe(Z('亥'));
    expect(ZHI_SHA_TABLES.华盖[Z('子')]).toBe(Z('辰'));
    expect(ZHI_SHA_TABLES.华盖[Z('巳')]).toBe(Z('丑'));
  });
});

describe('月煞族严格使用节令月建', () => {
  it('月建不同 → 月煞族落宫随之改变；农历初一不参与', () => {
    const a = computeShenSha({ dayGZ: gz('甲', '子'), yueJian: Z('寅') });
    const b = computeShenSha({ dayGZ: gz('甲', '子'), yueJian: Z('卯') });
    expect(a.summary.counts.month).toBeGreaterThan(0);
    expect(b.summary.counts.month).toBeGreaterThan(0);
    const pick = (r: typeof a, name: string): DiZhi =>
      r.summary.palaces.find((p) => p.names.includes(name))!.diZhi;
    expect(pick(a, '天喜')).toBe(Z('戌')); // 春戌
    expect(pick(b, '天喜')).toBe(Z('戌'));
    expect(pick(a, '天医')).toBe(Z('子')); // 寅月起子顺行
    expect(pick(b, '天医')).toBe(Z('丑'));
    expect(pick(a, '天狱')).toBe(Z('子')); // 寅月起子逆行
    expect(pick(b, '天狱')).toBe(Z('亥'));
  });

  it('缺月建时略过月煞族并注明原因', () => {
    const { summary } = computeShenSha({ dayGZ: gz('甲', '子') });
    expect(summary.counts.month).toBe(0);
    expect(summary.skipped.some((s) => s.includes('month'))).toBe(true);
  });

  it('四族神煞名互不重名（避免同一宫中语义混淆）', () => {
    const names = [
      ...Object.keys(GAN_SHA_TABLES),
      ...Object.keys(ZHI_SHA_TABLES),
      ...Object.keys(MONTH_SHA_TABLES),
      '太岁', '岁君', '岁德', '岁破', '大耗', '灾星', '岁煞', '岁墓', '岁刑', '丧门',
      '官符', '畜官', '力士', '死符', '小耗', '岁宅', '病符', '吊客', '岁太阴', '岁虎',
      '奏书', '博士', '黄幡', '豹尾', '将军',
    ];
    const dup = names.filter((n, i) => names.indexOf(n) !== i);
    expect(dup).toEqual([]);
  });

  it('12 宫全覆盖且落宫互不越界', () => {
    const { summary } = computeShenSha({
      dayGZ: gz('甲', '子'),
      yearGZ: { gan: G('甲'), zhi: Z('子') },
      yueJian: Z('寅'),
    });
    expect(summary.palaces).toHaveLength(12);
    summary.palaces.forEach((p, i) => {
      expect(p.diZhi).toBe(i);
      for (const n of p.names) expect(typeof n).toBe('string');
    });
    expect(summary.counts.year + summary.counts.gan + summary.counts.zhi + summary.counts.month).toBe(
      summary.palaces.reduce((n, p) => n + p.names.length, 0),
    );
  });
});

describe('排盘集成：神煞进入 PanResult 且影响哈希', () => {
  const base = {
    mode: 'manual-ganzhi' as const,
    core: {
      dayGZ: gz('庚', '申'),
      yueJiang: Z('寅'),
      hourBranch: Z('午'),
      isDay: true,
      yueJian: Z('寅'),
    },
  };

  it('PanResult 携带神煞汇总，各宫神煞名与汇总一致', () => {
    const pan = compute(base, DAQUAN_STANDARD);
    expect(pan.result.shenSha).toBeDefined();
    expect(pan.result.shenSha!.palaces).toHaveLength(12);
    for (const g of pan.result.gongWei) {
      const names = pan.result.shenSha!.palaces[g.diZhi]!.names;
      expect(g.shenSha).toEqual(names);
    }
  });

  it('补年柱 → 神煞与哈希随之改变（口径版本已升 1.2.0）', () => {
    const withoutYear = compute(base, DAQUAN_STANDARD);
    const withYear = compute(
      {
        ...base,
        core: { ...base.core, yearGZ: { gan: G('甲'), zhi: Z('子') } },
      },
      DAQUAN_STANDARD,
    );
    expect(withoutYear.result.shenSha!.counts.year).toBe(0);
    expect(withYear.result.shenSha!.counts.year).toBeGreaterThan(0);
    expect(withYear.hash).not.toBe(withoutYear.hash);
  });

  it('RulePack 版本已递增至 1.2.0', () => {
    expect(DAQUAN_STANDARD.version).toBe('1.2.0');
  });
});
