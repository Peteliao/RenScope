/**
 * 神煞模块：岁煞（年支）、干煞（日干）、支煞（日支）、月煞（节令月建）四族。
 *
 * 数据来源（均为公有领域）：
 *   - 《六壬大全》卷一「岁煞系统」「十天干神煞」「十二地支神煞」「逐月神煞」诸表与歌诀；
 *   - 《六壬大全》卷四「德煞」天德 / 月德 / 日德 / 支德 口诀；
 *   - 十二建星（劫杀/灾煞/岁煞/天煞/月煞/地煞/亡神/将星/扳鞍/驿马/六厄/华盖）按日支三合局取。
 *
 * 已核实的素材勘误（M5 落实）：
 *   ① 天德十一月为巽卦（巳宫），非《星煞总表》所记「己」；
 *   ② 死神（火烛）自巳顺行，第 12 位（丑月）补全为辰；
 *   ③ 天干型神煞（天德、月德中的天干等）一律以十干寄宫 JI_GONG 映射地盘宫；
 *      四维卦代支：乾=亥、艮=寅、巽=巳、坤=申。
 *
 * 所有表均为定长数组：天干族 10 位、支族/月族 12 位，值域一律 0..11（子..亥）。
 */

import { DI_ZHI, JI_GONG, YI_MA, asDiZhi, chongZhi } from './constants.js';
import type {
  DiZhi,
  GanZhi,
  ShenShaFamily,
  ShenShaPalace,
  ShenShaSummary,
  TianGan,
} from './types.js';

export type { ShenShaFamily, ShenShaPalace, ShenShaSummary };

export interface ShenShaHit {
  /** 神煞名 */
  name: string;
  family: ShenShaFamily;
  /** 落宫（地盘宫位，0..11） */
  palace: DiZhi;
  /** 判定依据（可读，供离线百科与提示词引用） */
  basis: string;
}

/* ------------------------------------------------------------------ *
 * 表构造助手
 * ------------------------------------------------------------------ */

/** 十二支三合局分组：申子辰水、巳酉丑金、寅午戌火、亥卯未木 */
type SanHeGroup = 'water' | 'metal' | 'fire' | 'wood';

const GROUP_BY_ZHI: readonly SanHeGroup[] = [
  'water', 'metal', 'fire', 'wood',
  'water', 'metal', 'fire', 'wood',
  'water', 'metal', 'fire', 'wood',
];

/** 按三合局分组填表（索引为子..亥） */
const byGroup = (
  water: DiZhi,
  metal: DiZhi,
  fire: DiZhi,
  wood: DiZhi,
): readonly DiZhi[] =>
  GROUP_BY_ZHI.map((g) =>
    g === 'water' ? water : g === 'metal' ? metal : g === 'fire' ? fire : wood,
  );

/** 月表：索引为节令月建（子=0..亥=11），以寅月为起点顺/逆行 */
const monthsFrom = (start: DiZhi, dir: 1 | -1): readonly DiZhi[] => {
  const out: DiZhi[] = [];
  for (let z = 0; z < 12; z++) {
    const k = (z - 2 + 12) % 12; // 距寅月的月数
    out.push(asDiZhi(start + dir * k));
  }
  return out;
};

/** 月表：按季取值（春=寅卯辰，夏=巳午未，秋=申酉戌，冬=亥子丑） */
const seasonal = (
  spring: DiZhi,
  summer: DiZhi,
  autumn: DiZhi,
  winter: DiZhi,
): readonly DiZhi[] => {
  const out: DiZhi[] = [];
  for (let z = 0; z < 12; z++) {
    out.push(
      z >= 2 && z <= 4 ? spring : z >= 5 && z <= 7 ? summer : z >= 8 && z <= 10 ? autumn : winter,
    );
  }
  return out;
};

/** 月表：按固定循环取值（自寅月起） */
const cycle = (values: readonly DiZhi[]): readonly DiZhi[] => {
  const out: DiZhi[] = [];
  for (let z = 0; z < 12; z++) {
    const k = (z - 2 + 12) % 12;
    out.push(values[k % values.length]!);
  }
  return out;
};

/* ------------------------------------------------------------------ *
 * 年煞族（以年支 / 太岁为准）
 * ------------------------------------------------------------------ */

/**
 * 岁煞（年月三煞）：申子辰年见未、巳酉丑年见辰、寅午戌年见丑、亥卯未年见戌。
 * 《六壬大全》卷一岁煞表（子..亥序）：未辰丑戌未辰丑戌未辰丑戌。
 */
export const SUI_SHA_BY_YEAR: readonly DiZhi[] = byGroup(7, 4, 1, 10);

/** 将军：亥子丑年酉、寅卯辰年子、巳午未年卯、申酉戌年午（歌诀「三年一移顺仲神」）。 */
export const GENERAL_BY_YEAR: readonly DiZhi[] = [8, 8, 0, 0, 0, 3, 3, 3, 6, 6, 6, 8];

/** 黄幡：太岁所值三合局的墓库（申子辰→辰、巳酉丑→丑、寅午戌→戌、亥卯未→未）。 */
const HUANG_FAN_BY_YEAR = byGroup(4, 1, 10, 7);

/* ------------------------------------------------------------------ *
 * 干煞族（以日干为准，索引 甲..癸）
 * ------------------------------------------------------------------ */

export const GAN_SHA_TABLES = {
  /** 日德：甲己在寅、乙庚在申、丙辛戊癸在巳、丁壬在亥（卷四口诀）。 */
  日德: [2, 8, 5, 11, 5, 2, 8, 5, 11, 5] as const,
  /** 日禄：干之临官位（甲寅乙卯丙巳丁午戊巳己午庚申辛酉壬亥癸子）。 */
  日禄: [2, 3, 5, 6, 5, 6, 8, 9, 11, 0] as const,
  /** 福星：甲丙丁在子、乙庚辛在丑、戊己在未、壬癸在巳。 */
  福星: [0, 1, 0, 0, 7, 7, 1, 1, 5, 5] as const,
  /** 羊刃：甲卯乙辰丙午丁未戊午己未庚酉辛戌壬子癸丑。 */
  羊刃: [3, 4, 6, 7, 6, 7, 9, 10, 0, 1] as const,
  /** 直符：甲巳乙辰丙卯丁寅戊丑己午庚未辛申壬酉癸戌。 */
  直符: [5, 4, 3, 2, 1, 6, 7, 8, 9, 10] as const,
  /** 游都：甲丑乙子丙寅丁巳戊申己丑庚子辛寅壬巳癸申。 */
  游都: [1, 0, 2, 5, 8, 1, 0, 2, 5, 8] as const,
  /** 天盗：甲子乙亥丙卯丁申戊巳己子庚亥辛卯壬申癸巳。 */
  天盗: [0, 11, 3, 8, 5, 0, 11, 3, 8, 5] as const,
  /** 日盗：甲己子、乙庚亥、丙辛卯、丁壬申、戊癸巳。 */
  日盗: [0, 11, 3, 8, 5, 0, 11, 3, 8, 5] as const,
  /** 天贼：甲辰乙午丙申丁亥戊寅己辰庚午辛申壬亥癸寅。 */
  天贼: [4, 6, 8, 11, 2, 4, 6, 8, 11, 2] as const,
  /** 稼穑：甲丑乙丑丙辰丁辰戊未己未庚戌辛戌壬戌癸戌。 */
  稼穑: [1, 1, 4, 4, 7, 7, 10, 10, 10, 10] as const,
  /** 天解：甲亥乙申丙未丁丑戊酉己亥庚申辛未壬丑癸酉。 */
  天解: [11, 8, 7, 1, 9, 11, 8, 7, 1, 9] as const,
} as const;

/* ------------------------------------------------------------------ *
 * 支煞族（以日支为准，索引 子..亥）
 * ------------------------------------------------------------------ */

export const ZHI_SHA_TABLES = {
  /** 支德：日支前五辰（子在巳…亥在辰）。 */
  支德: [5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4] as const,
  /** 支马：复用 constants.YI_MA，避免两处定义漂移。 */
  支马: YI_MA,
  /** 支刑：子卯互刑、丑戌未、寅巳申三刑，辰午酉亥自刑。 */
  支刑: [3, 10, 5, 0, 4, 8, 6, 1, 2, 9, 7, 11] as const,
  /** 支破：阳日后三辰、阴日前三辰。 */
  支破: [9, 4, 11, 6, 1, 8, 3, 10, 5, 0, 7, 2] as const,
  /** 支冲：对宫。 */
  支冲: [6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5] as const,
  /** 支害：子未、丑午、寅巳、卯辰、申亥、酉戌。 */
  支害: [7, 6, 5, 4, 3, 2, 1, 0, 11, 10, 9, 8] as const,
  /** 天马：午顺六阳（寅午戌→午、申子辰→申、巳酉丑→寅、亥卯未→辰）。 */
  天马: byGroup(6, 2, 8, 4),
  /** 劫杀：申子辰→巳、巳酉丑→寅、寅午戌→亥、亥卯未→卯。 */
  劫杀: byGroup(5, 2, 11, 3),
  /** 灾煞：申子辰→午、巳酉丑→卯、寅午戌→子、亥卯未→辰。 */
  灾煞: byGroup(6, 3, 0, 4),
  /** 日支岁煞（十二建星）：申子辰→未、巳酉丑→辰、寅午戌→丑、亥卯未→戌。 */
  日支岁煞: byGroup(7, 4, 1, 10),
  /** 天煞：申子辰→申、巳酉丑→巳、寅午戌→寅、亥卯未→午。 */
  天煞: byGroup(8, 5, 2, 6),
  /** 月煞：申子辰→酉、巳酉丑→午、寅午戌→卯、亥卯未→未。 */
  月煞: byGroup(9, 6, 3, 7),
  /** 地煞：申子辰→戌、巳酉丑→未、寅午戌→辰、亥卯未→申。 */
  地煞: byGroup(10, 7, 4, 8),
  /** 亡神：申子辰→亥、巳酉丑→申、寅午戌→酉、亥卯未→丑。 */
  亡神: byGroup(11, 8, 9, 1),
  /** 将星：申子辰→子、巳酉丑→酉、寅午戌→午、亥卯未→卯。 */
  将星: byGroup(0, 9, 6, 3),
  /** 扳鞍：申子辰→寅、巳酉丑→申、寅午戌→戌、亥卯未→辰。 */
  扳鞍: byGroup(2, 8, 10, 4),
  /** 六厄：申子辰→丑、巳酉丑→辰、寅午戌→未、亥卯未→戌。 */
  六厄: byGroup(1, 4, 7, 10),
  /** 华盖：申子辰→辰、巳酉丑→丑、寅午戌→戌、亥卯未→未。 */
  华盖: byGroup(4, 1, 10, 7),
  /** 马倒：驿马前一位，由 YI_MA 派生。 */
  马倒: YI_MA.map((z) => asDiZhi(z - 1)),
} as const;

/* ------------------------------------------------------------------ *
 * 月煞族（以节令月建为准，索引 子..亥；绝不使用农历初一）
 * ------------------------------------------------------------------ */

/**
 * 天德：正月丁、二月坤(申)、三月壬、四月辛、五月乾(亥)、六月甲、七月癸、
 * 八月艮(寅)、九月丙、十月乙、十一月巽(巳)、十二月庚。
 * 天干以十干寄宫映射地盘宫，四维卦代支（乾=亥、艮=寅、巽=巳、坤=申）。
 * 勘误：十一月取巽（巳宫），非「己」。
 */
export const TIAN_DE_BY_YUE_JIAN: readonly DiZhi[] = [5, 8, 7, 8, 11, 10, 11, 2, 1, 2, 5, 4];

/** 月德：寅午戌月丙、申子辰月壬、亥卯未月甲、巳酉丑月庚（寄宫映射后）。 */
export const YUE_DE_BY_YUE_JIAN: readonly DiZhi[] = [11, 8, 5, 2, 11, 8, 5, 2, 11, 8, 5, 2];

/** 月合：月德之干的五合（丙合辛、壬合丁、甲合己、庚合乙，寄宫映射后）。 */
export const YUE_HE_BY_YUE_JIAN: readonly DiZhi[] = [7, 4, 10, 7, 7, 4, 10, 7, 7, 4, 10, 7];

export const MONTH_SHA_TABLES = {
  /** 天喜：春戌、夏丑、秋辰、冬未。 */
  天喜: seasonal(10, 1, 4, 7),
  /** 天耳：春戌、夏丑、秋辰、冬未。 */
  天耳: seasonal(10, 1, 4, 7),
  /** 天赦：春戊寅、夏甲午、秋戊申、冬甲子（此处取其支）。 */
  天赦: seasonal(2, 6, 8, 0),
  /** 天医：寅月起子顺行十二。 */
  天医: monthsFrom(0, 1),
  /** 天狱：寅月起子逆行十二。 */
  天狱: monthsFrom(0, -1),
  /** 天巫：子顺十二。 */
  天巫: monthsFrom(0, 1),
  /** 地医：子顺十二。 */
  地医: monthsFrom(0, 1),
  /** 皇恩：戌顺十二。 */
  皇恩: monthsFrom(10, 1),
  /** 天书：戌顺十二。 */
  天书: monthsFrom(10, 1),
  /** 进爵：申亥巳三轮。 */
  进爵: cycle([8, 11, 5]),
  /** 銮舆：辰未戌丑四轮。 */
  銮舆: cycle([4, 7, 10, 1]),
  /** 凤辇：戌丑辰未四轮。 */
  凤辇: cycle([10, 1, 4, 7]),
  /** 会神：未戌寅亥酉子丑午巳卯申辰。 */
  会神: cycle([7, 10, 2, 11, 9, 0, 1, 6, 5, 3, 8, 4]),
  /** 月建天解：申戌子寅辰午六轮。 */
  月建天解: cycle([8, 10, 0, 2, 4, 6]),
  /** 皇书：春寅、夏巳、秋申、冬亥。 */
  皇书: seasonal(2, 5, 8, 11),
  /** 解神：申申酉酉戌戌亥亥午午未未。 */
  解神: cycle([8, 8, 9, 9, 10, 10, 11, 11, 6, 6, 7, 7]),
  /** 孤神：春巳、夏申、秋亥、冬寅。 */
  孤神: seasonal(5, 8, 11, 2),
  /** 天鸡：酉逆十二。 */
  天鸡: monthsFrom(9, -1),
  /** 雨煞（灾煞）：子酉午卯四轮。 */
  雨煞: cycle([0, 9, 6, 3]),
  /** 风煞：申逆十二。 */
  风煞: monthsFrom(8, -1),
  /** 游神：春丑、夏子、秋戌、冬亥。 */
  游神: seasonal(1, 0, 10, 11),
  /** 戏神：春巳、夏子、秋酉、冬辰。 */
  戏神: seasonal(5, 0, 9, 4),
  /** 天目（月符）：春辰、夏未、秋戌、冬丑。 */
  天目: seasonal(4, 7, 10, 1),
  /** 寡神：春丑、夏辰、秋未、冬戌。 */
  寡神: seasonal(1, 4, 7, 10),
  /** 天鬼：丑顺十二。 */
  天鬼: monthsFrom(1, 1),
  /** 天咒：酉午卯子四轮。 */
  天咒: cycle([9, 6, 3, 0]),
  /** 天转：春乙卯、夏丙午、秋辛酉、冬壬子（取支）。 */
  天转: seasonal(3, 6, 9, 0),
  /** 地转：春辛卯、夏戊午、秋癸酉、冬丙子（取支）。 */
  地转: seasonal(3, 6, 9, 0),
  /** 天厕：寅巳申亥四轮。 */
  天厕: cycle([2, 5, 8, 11]),
  /** 月建天盗：春酉、夏午、秋卯、冬子。 */
  月建天盗: seasonal(9, 6, 3, 0),
  /** 月建天煞：正月丑逆行。 */
  月建天煞: monthsFrom(1, -1),
  /** 月厌：戌逆十二月。 */
  月厌: monthsFrom(10, -1),
  /** 月冲：申顺十二月。 */
  月冲: monthsFrom(8, 1),
  /** 月破：亥午丑申卯戌巳子未寅酉辰。 */
  月破: cycle([11, 6, 1, 8, 3, 10, 5, 0, 7, 2, 9, 4]),
  /** 月刑：巳子辰申午丑寅酉未亥卯戌。 */
  月刑: cycle([5, 0, 4, 8, 6, 1, 2, 9, 7, 11, 3, 10]),
  /** 月害：巳逆十二。 */
  月害: monthsFrom(5, -1),
  /** 月建岁煞：未辰丑戌四轮。 */
  月建岁煞: cycle([7, 4, 1, 10]),
  /** 井煞：未顺十二。 */
  井煞: monthsFrom(7, 1),
  /** 飞廉：戌巳午未申酉辰亥子丑寅卯。 */
  飞廉: cycle([10, 5, 6, 7, 8, 9, 4, 11, 0, 1, 2, 3]),
  /** 小煞：卯巳未酉亥丑六轮。 */
  小煞: cycle([3, 5, 7, 9, 11, 1]),
  /** 煞神：春申、夏亥、秋寅、冬巳。 */
  煞神: seasonal(8, 11, 2, 5),
  /** 大时：卯子酉午四轮。 */
  大时: cycle([3, 0, 9, 6]),
  /** 小时：月建五行之死气（水死巳、火死酉、木死亥、金死子、土死卯）。 */
  小时: [5, 3, 11, 11, 3, 9, 9, 3, 0, 0, 3, 5] as const,
  /** 漫语：午顺十二。 */
  漫语: monthsFrom(6, 1),
  /** 死神（火烛）：巳顺十二，第 12 位（丑月）为辰（勘误②补全）。 */
  死神: monthsFrom(5, 1),
  /** 游祸（阴煞）：巳逆十二。 */
  游祸: monthsFrom(5, -1),
  /** 墓门：亥申巳寅四轮。 */
  墓门: cycle([11, 8, 5, 2]),
  /** 女灾：亥申巳寅四轮。 */
  女灾: cycle([11, 8, 5, 2]),
  /** 飞祸：春申、夏寅、秋巳、冬亥。 */
  飞祸: seasonal(8, 2, 5, 11),
  /** 贼神：春卯、夏午、秋酉、冬子。 */
  贼神: seasonal(3, 6, 9, 0),
  /** 火神：春丑、夏子、秋戌、冬亥。 */
  火神: seasonal(1, 0, 10, 11),
  /** 忧神：春丑、夏子、秋戌、冬亥。 */
  忧神: seasonal(1, 0, 10, 11),
  /** 火鬼：春午、夏酉、秋子、冬卯。 */
  火鬼: seasonal(6, 9, 0, 3),
  /** 火怪：戌未辰丑四轮。 */
  火怪: cycle([10, 7, 4, 1]),
  /** 血支：丑顺十二。 */
  血支: monthsFrom(1, 1),
  /** 飞横：亥顺十二。 */
  飞横: monthsFrom(11, 1),
  /** 月建黄幡：戌未辰丑四轮。 */
  月建黄幡: cycle([10, 7, 4, 1]),
  /** 月建豹尾：辰丑戌未四轮。 */
  月建豹尾: cycle([4, 1, 10, 7]),
  /** 产煞：寅巳申亥四轮。 */
  产煞: cycle([2, 5, 8, 11]),
  /** 阳煞：亥寅巳申四轮。 */
  阳煞: cycle([11, 2, 5, 8]),
  /** 阴煞：寅亥申巳四轮。 */
  阴煞: cycle([2, 11, 8, 5]),
  /** 往亡：寅巳申亥卯午酉子辰未戌丑。 */
  往亡: cycle([3, 6, 9, 0, 4, 10, 1, 2, 5, 8, 7, 10]),
  /** 白浪：寅顺十二。 */
  白浪: monthsFrom(2, 1),
  /** 覆舟：申顺十二。 */
  覆舟: monthsFrom(8, 1),
  /** 丧魂：未辰丑戌四轮。 */
  丧魂: cycle([7, 4, 1, 10]),
  /** 天车：春丑、夏辰、秋未、冬戌。 */
  天车: seasonal(1, 4, 7, 10),
} as const;

/* ------------------------------------------------------------------ *
 * 计算
 * ------------------------------------------------------------------ */

export interface ShenShaInput {
  /** 日干支 */
  dayGZ: GanZhi;
  /** 年干支（按立春换年）；缺省则略过岁煞族 */
  yearGZ?: GanZhi;
  /** 节令月建（用于月煞族与旺相休囚）；缺省则略过月煞族 */
  yueJian?: DiZhi;
}

const zhiName = (z: DiZhi): string => DI_ZHI[z]!;

/** 年干为阴时「从阳」：岁德取同位阳干。 */
export const yangGanOf = (gan: TianGan): TianGan =>
  (gan % 2 === 0 ? gan : ((gan + 9) % 10)) as TianGan;

/**
 * 计算神煞：返回落宫聚合与各族命中明细。
 * 纯函数：不依赖 Date.now()、不依赖 DOM，同输入必同输出。
 */
export function computeShenSha(input: ShenShaInput): {
  summary: ShenShaSummary;
  hits: ShenShaHit[];
} {
  const hits: ShenShaHit[] = [];
  const skipped: string[] = [];
  const counts = { year: 0, gan: 0, zhi: 0, month: 0 };

  const push = (hit: ShenShaHit): void => {
    hits.push(hit);
    counts[hit.family] += 1;
  };

  /* ---- 干煞族（日干） ---- */
  const gan = input.dayGZ.gan;
  const ganBasis: Record<string, string> = {
    日德: '日德：甲己在寅、乙庚在申、丙辛戊癸在巳、丁壬在亥（卷四口诀）',
    日禄: '日禄：日干之临官位',
    福星: '福星：甲丙丁在子、乙庚辛在丑、戊己在未、壬癸在巳',
    羊刃: '羊刃：甲卯乙辰丙午丁未戊午己未庚酉辛戌壬子癸丑',
    直符: '直符：甲巳乙辰丙卯丁寅戊丑己午庚未辛申壬酉癸戌',
    游都: '游都：甲丑乙子丙寅丁巳戊申己丑庚子辛寅壬巳癸申',
    天盗: '天盗：甲子乙亥丙卯丁申戊巳己子庚亥辛卯壬申癸巳',
    日盗: '日盗：甲己子、乙庚亥、丙辛卯、丁壬申、戊癸巳',
    天贼: '天贼：甲辰乙午丙申丁亥戊寅己辰庚午辛申壬亥癸寅',
    稼穑: '稼穑：甲丑乙丑丙辰丁辰戊未己未庚戌辛戌壬戌癸戌',
    天解: '天解：甲亥乙申丙未丁丑戊酉己亥庚申辛未壬丑癸酉',
  };
  for (const [name, table] of Object.entries(GAN_SHA_TABLES)) {
    const palace = table[gan] as DiZhi;
    push({ name, family: 'gan', palace, basis: ganBasis[name] ?? name });
  }

  /* ---- 支煞族（日支） ---- */
  const zhi = input.dayGZ.zhi;
  const zhiBasis: Record<string, string> = {
    支德: '支德：日支前五辰',
    支马: '支马：日支三合局之驿马',
    支刑: '支刑：子卯互刑、丑戌未与寅巳申三刑、辰午酉亥自刑',
    支破: '支破：阳日后三辰、阴日前三辰',
    支冲: '支冲：对宫',
    支害: '支害：子未、丑午、寅巳、卯辰、申亥、酉戌',
    天马: '天马：午顺六阳（申子辰→申、巳酉丑→寅、寅午戌→午、亥卯未→辰）',
    劫杀: '劫杀：申子辰→巳、巳酉丑→寅、寅午戌→亥、亥卯未→卯',
    灾煞: '灾煞：申子辰→午、巳酉丑→卯、寅午戌→子、亥卯未→辰',
    日支岁煞: '日支岁煞（十二建星）：申子辰→未、巳酉丑→辰、寅午戌→丑、亥卯未→戌',
    天煞: '天煞：申子辰→申、巳酉丑→巳、寅午戌→寅、亥卯未→午',
    月煞: '月煞：申子辰→酉、巳酉丑→午、寅午戌→卯、亥卯未→未',
    地煞: '地煞：申子辰→戌、巳酉丑→未、寅午戌→辰、亥卯未→申',
    亡神: '亡神：申子辰→亥、巳酉丑→申、寅午戌→酉、亥卯未→丑',
    将星: '将星：申子辰→子、巳酉丑→酉、寅午戌→午、亥卯未→卯',
    扳鞍: '扳鞍：申子辰→寅、巳酉丑→申、寅午戌→戌、亥卯未→辰',
    六厄: '六厄：申子辰→丑、巳酉丑→辰、寅午戌→未、亥卯未→戌',
    华盖: '华盖：申子辰→辰、巳酉丑→丑、寅午戌→戌、亥卯未→未',
    马倒: '马倒：驿马前一位',
  };
  for (const [name, table] of Object.entries(ZHI_SHA_TABLES)) {
    const palace = table[zhi] as DiZhi;
    push({ name, family: 'zhi', palace, basis: zhiBasis[name] ?? name });
  }

  /* ---- 月煞族（节令月建） ---- */
  if (input.yueJian === undefined) {
    skipped.push('month：未提供节令月建（yueJian），略过月煞族');
  } else {
    const yj = input.yueJian;
    push({
      name: '天德',
      family: 'month',
      palace: TIAN_DE_BY_YUE_JIAN[yj]!,
      basis: '天德：正月丁、二月坤(申)、三月壬、四月辛、五月乾(亥)、六月甲、七月癸、八月艮(寅)、九月丙、十月乙、十一月巽(巳)、十二月庚；天干依十干寄宫，四维卦代支（乾=亥、艮=寅、巽=巳、坤=申）',
    });
    push({
      name: '月德',
      family: 'month',
      palace: YUE_DE_BY_YUE_JIAN[yj]!,
      basis: '月德：寅午戌月丙、申子辰月壬、亥卯未月甲、巳酉丑月庚；依十干寄宫映射',
    });
    push({
      name: '月合',
      family: 'month',
      palace: YUE_HE_BY_YUE_JIAN[yj]!,
      basis: '月合：月德之干的五合（丙合辛、壬合丁、甲合己、庚合乙）；依十干寄宫映射',
    });
    for (const [name, table] of Object.entries(MONTH_SHA_TABLES)) {
      push({
        name,
        family: 'month',
        palace: table[yj] as DiZhi,
        basis: `${name}（逐月神煞表，索引为节令月建${zhiName(yj)}）`,
      });
    }
  }

  /* ---- 年煞族（年支 / 太岁） ---- */
  if (input.yearGZ === undefined) {
    skipped.push('year：未提供年干支（按立春换年），略过岁煞族');
  } else {
    const yz = input.yearGZ.zhi;
    const yg = input.yearGZ.gan;
    const taiSui = yz;
    const suiPo = chongZhi(taiSui);
    const huangFan = HUANG_FAN_BY_YEAR[yz]!;
    const yearHits: { name: string; palace: DiZhi; basis: string }[] = [
      { name: '太岁', palace: taiSui, basis: '太岁：年支本位' },
      { name: '岁君', palace: JI_GONG[yg]!, basis: '岁君：甲见甲之类，年干本气，依十干寄宫映射' },
      { name: '岁德', palace: JI_GONG[yangGanOf(yg)]!, basis: '岁德：即岁君，阴年从阳（如巳年见甲）' },
      { name: '岁破', palace: suiPo, basis: '岁破：太岁所冲之位（歌诀「岁破大耗与年冲」）' },
      { name: '大耗', palace: suiPo, basis: '大耗：即岁破，太岁之冲（歌诀「岁破大耗与年冲」）' },
      { name: '灾星', palace: suiPo, basis: '灾星：对冲蚕室有灾星，与岁破同位' },
      { name: '岁煞', palace: SUI_SHA_BY_YEAR[yz]!, basis: '岁煞：申子辰年见未、巳酉丑年见辰、寅午戌年见丑、亥卯未年见戌' },
      { name: '岁墓', palace: SUI_SHA_BY_YEAR[yz]!, basis: '岁墓：例「子年见未」，与岁煞同值（《六壬大全》卷一岁煞表）' },
      { name: '岁刑', palace: (ZHI_SHA_TABLES.支刑[yz] as DiZhi), basis: '岁刑：与支刑同（子卯互刑、三刑、自刑）' },
      { name: '丧门', palace: asDiZhi(taiSui - 2), basis: '丧门：太岁前二辰（歌诀「岁前二辰丧门凶」）' },
      { name: '官符', palace: asDiZhi(taiSui - 4), basis: '官符：太岁三合前支，歌诀「前四畜官官符神」' },
      { name: '畜官', palace: asDiZhi(taiSui - 4), basis: '畜官：与官符同位（歌诀「前四畜官官符神」）' },
      { name: '力士', palace: asDiZhi(taiSui - 1), basis: '力士：太岁前一位（歌诀「太岁前维力士位」）' },
      { name: '死符', palace: asDiZhi(taiSui - 5), basis: '死符：太岁前五位（歌诀「前五死符并小耗」）' },
      { name: '小耗', palace: asDiZhi(taiSui - 5), basis: '小耗：太岁前五位（歌诀「前五死符并小耗」）' },
      { name: '岁宅', palace: asDiZhi(taiSui - 5), basis: '岁宅：太岁前五位，原注「即小耗」' },
      { name: '病符', palace: asDiZhi(taiSui + 1), basis: '病符：太岁后一辰（歌诀「病符后一不离宗」）' },
      { name: '吊客', palace: asDiZhi(taiSui + 2), basis: '吊客：太岁后二辰（歌诀「后二太阴并吊客」）' },
      { name: '岁太阴', palace: asDiZhi(taiSui + 2), basis: '岁太阴（岁煞系统之太阴，非十二天将之太阴）：与吊客同位（歌诀「后二太阴并吊客」）' },
      { name: '岁虎', palace: asDiZhi(taiSui + 4), basis: '岁虎：太岁后四辰，歌诀「后四白虎是凶神」' },
      { name: '奏书', palace: asDiZhi(taiSui + 5), basis: '奏书：太岁后五位（歌诀「奏书后维冲博士」）' },
      { name: '博士', palace: chongZhi(asDiZhi(taiSui + 5)), basis: '博士：奏书之冲（歌诀「奏书后维冲博士」）' },
      { name: '黄幡', palace: huangFan, basis: '黄幡：太岁所值三合局之墓库（歌诀「黄幡只向三合末」）' },
      { name: '豹尾', palace: chongZhi(huangFan), basis: '豹尾：黄幡之冲（歌诀「对冲豹尾不虚云」）' },
      { name: '将军', palace: GENERAL_BY_YEAR[yz]!, basis: '将军：亥子丑年酉、寅卯辰年子、巳午未年卯、申酉戌年午（歌诀「三年一移顺仲神」）' },
    ];
    for (const h of yearHits) push({ ...h, family: 'year' });
  }

  const palaces: ShenShaPalace[] = [];
  for (let d = 0; d < 12; d++) {
    palaces.push({
      diZhi: d as DiZhi,
      names: hits.filter((h) => h.palace === d).map((h) => h.name),
    });
  }

  return { summary: { palaces, counts, skipped }, hits };
}
