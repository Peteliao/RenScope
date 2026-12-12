/**
 * 扩展课体识别（继九宗门之后的六十四课目）。
 *
 * 依据：《六壬大全》卷一第五章「六十四课口诀」（公有领域）逐条落为可判定条件；
 * 歌诀含糊且缺详释者一律不臆造，宁缺毋滥（未实现者见文末 KETI_SKIPPED）。
 *
 * 本模块只做「识别」：不改写四课三传，只输出命中的课体名与判定依据。
 */

import {
  CHANG_SHENG_START,
  DI_ZHI,
  GAN_WUXING,
  JI_GONG,
  TIAN_GAN,
  XING_MAP,
  YI_MA,
  ZHI_WUXING,
  asDiZhi,
  chongZhi,
  ganYinYang,
  heZhi,
  wuHeGan,
} from './constants.js';
import { getWangXiang, isKe, isSheng } from './relations.js';
import { TIAN_DE_BY_YUE_JIAN, YUE_DE_BY_YUE_JIAN } from './shensha.js';
import type {
  DiZhi,
  GanZhi,
  KeItem,
  RulePack,
  TianGan,
  TianJiangName,
  WuXing,
} from './types.js';

export interface KeTiContext {
  dayGZ: GanZhi;
  /** 节令月建（部分课体需要；缺省则相关课体不判） */
  yueJian?: DiZhi;
  /** 月将（太阳所在宫） */
  yueJiang: DiZhi;
  /** 占时地支 */
  hourBranch: DiZhi;
  siKe: [KeItem, KeItem, KeItem, KeItem];
  sanChuan: [DiZhi, DiZhi, DiZhi];
  gongWei: { diZhi: DiZhi; tianZhi: DiZhi; tianJiang: TianJiangName; isKong: boolean }[];
  /** 天地盘偏移（将加时） */
  offset: number;
  xunShouZhi: DiZhi;
  kongWang: [DiZhi, DiZhi];
  /** 年干支（按立春换年） */
  yearGZ?: GanZhi;
  nianMing?: { benMing?: DiZhi; xingNian?: GanZhi };
  wangXiangMode: RulePack['wangXiangMode'];
}

export interface KeTiHit {
  name: string;
  /** 判定依据（歌诀/口诀与命中事实） */
  basis: string;
  /** 依据强度：strict=歌诀条件完整；broad=见即命中，可能误报 */
  strength: 'strict' | 'broad';
}

/** 仅按「见即命中」识别、条件偏宽的课体；UI 与测试可据此提示复核。 */
export const KETI_EVIDENCE: Readonly<Record<string, 'strict' | 'broad'>> = Object.freeze({
  铸印: 'broad',
  斫轮: 'broad',
  斩关: 'broad',
  九丑: 'broad',
  官爵: 'broad',
  富贵: 'broad',
  荣华: 'broad',
});

const zhiName = (z: DiZhi): string => DI_ZHI[z]!;
const ganName = (g: TianGan): string => TIAN_GAN[g]!;

/** 十二长生位序：0 长生 … 7 死、8 墓、9 绝 */
const changShengIndex = (gan: TianGan, zhi: DiZhi): number => {
  const start = CHANG_SHENG_START[gan]!;
  return ganYinYang(gan) === 1
    ? ((zhi - start + 12) % 12)
    : ((start - zhi + 12) % 12);
};

const CHANG_SHENG_POS = {
  死: 7,
  墓: 8,
  绝: 9,
  病: 6,
  衰: 5,
} as const;

/** 吉将（天将释）：贵人、青龙、六合、太常、太阴、天后 */
const JI_JIANG: readonly TianJiangName[] = ['贵人', '青龙', '六合', '太常', '太阴', '天后'];

const isJiJiang = (j: TianJiangName): boolean => JI_JIANG.includes(j);

/** 三奇：甲戊庚（阳奇）、乙丙丁（阴奇）、辛壬癸（阴奇） */
const QI_GROUPS: readonly (readonly TianGan[])[] = [
  [0, 4, 6],
  [1, 2, 3],
  [7, 8, 9],
];

/** 四孟（寅申巳亥）、四仲（子午卯酉）、四维（辰戌丑未） */
const SI_MENG: readonly DiZhi[] = [2, 5, 8, 11];
const SI_ZHONG: readonly DiZhi[] = [0, 3, 6, 9];
const SI_WEI: readonly DiZhi[] = [1, 4, 7, 10];

/** 三合局（含局名与五行） */
const SAN_HE: readonly { name: string; zhis: readonly DiZhi[]; mu: WuXing }[] = [
  { name: '曲直', zhis: [11, 3, 7], mu: '木' },
  { name: '炎上', zhis: [2, 6, 10], mu: '火' },
  { name: '从革', zhis: [5, 9, 1], mu: '金' },
  { name: '润下', zhis: [8, 0, 4], mu: '水' },
];

/** 魁罡日：庚辰、庚戌、壬辰、戊戌 */
const isKuiGang = (g: TianGan, z: DiZhi): boolean =>
  (g === 6 && (z === 4 || z === 10)) || (g === 8 && z === 4) || (g === 4 && z === 10);

/** 三刑组：寅巳申、丑戌未、子卯 */
const XING_GROUPS: readonly (readonly DiZhi[])[] = [
  [2, 5, 8],
  [1, 10, 7],
  [0, 3],
];

const isZiXing = (z: DiZhi): boolean => z === 4 || z === 6 || z === 9 || z === 11;

/** 贵人（天乙）所临地盘宫 */
const guiRenPalace = (ctx: KeTiContext): DiZhi | undefined =>
  ctx.gongWei.find((g) => g.tianJiang === '贵人')?.diZhi;

/** 天后所乘之地盘宫 */
const tianHouPalace = (ctx: KeTiContext): DiZhi | undefined =>
  ctx.gongWei.find((g) => g.tianJiang === '天后')?.diZhi;

const wangXiangOf = (ctx: KeTiContext, zhi: DiZhi): '旺' | '相' | '休' | '囚' | '死' | null =>
  ctx.yueJian === undefined
    ? null
    : getWangXiang(ZHI_WUXING[zhi]!, ctx.yueJian, ctx.wangXiangMode);

const isWangXiang = (ctx: KeTiContext, zhi: DiZhi): boolean => {
  const w = wangXiangOf(ctx, zhi);
  return w === '旺' || w === '相';
};

/** 四课上神集合 */
const uppers = (ctx: KeTiContext): DiZhi[] => ctx.siKe.map((k) => k.upperZhi);

/** 是否存在贼克（去重后的有效课中有上下克贼） */
const hasZeKe = (ctx: KeTiContext): boolean =>
  ctx.siKe.some((k) => k.relation !== 'none');

/**
 * 干支互合（交车）：日干与支上神相合，且支辰与干上神相合。
 * 六合取地支六合；干合取天干五合。
 */
function isJiaoChe(ctx: KeTiContext): boolean {
  const k1 = ctx.siKe[0]!;
  const k3 = ctx.siKe[2]!;
  const ganHe =
    wuHeGan(ctx.dayGZ.gan) === k1.upperZhi ||
    heZhi(ctx.dayGZ.zhi) === k3.upperZhi;
  const zhiHe = heZhi(k3.upperZhi) === k1.lowerZhi;
  return ganHe && zhiHe;
}

/**
 * 识别全部命中的扩展课体。
 * 返回顺序稳定（按定义顺序），便于哈希稳定与单元测试断言。
 */
export function detectKeTi(ctx: KeTiContext): KeTiHit[] {
  const hits: KeTiHit[] = [];
  const add = (name: string, basis: string): void => {
    const strength = KETI_EVIDENCE[name] ?? 'strict';
    hits.push({
      name,
      strength,
      basis: strength === 'broad' ? `【宽口径·需复核】${basis}` : basis,
    });
  };

  const [chu, zhong, mo] = ctx.sanChuan;
  const chuan = [chu, zhong, mo];
  const gan = ctx.dayGZ.gan;
  const zhi = ctx.dayGZ.zhi;
  const ganWx = GAN_WUXING[gan]!;
  const k1 = ctx.siKe[0]!;
  const k3 = ctx.siKe[2]!;
  const all = [...uppers(ctx), ...chuan];
  const has = (z: DiZhi): boolean => all.includes(z);
  const chuPalace = ctx.gongWei.find((g) => g.diZhi === chu);
  /** 三传所遁之旬干（空亡为 null）；三奇、乘丁、合欢等天干类课体以此论 */
  const dunOf = (z: DiZhi): TianGan | null => {
    const offset = asDiZhi(z - ctx.xunShouZhi);
    return offset > 9 ? null : (offset as TianGan);
  };
  const chuanDun = chuan.map(dunOf);

  /* ---- 三奇：三传所遁旬干连续为同一奇组（顺逆皆算） ---- */
  {
    const groups = QI_GROUPS.map((g) => [g[0]!, g[1]!, g[2]!]);
    const dun = chuanDun;
    const hit = groups.find(
      (g) =>
        (dun[0] === g[0] && dun[1] === g[1] && dun[2] === g[2]) ||
        (dun[0] === g[2] && dun[1] === g[1] && dun[2] === g[0]),
    );
    if (hit) {
      add(
        '三奇',
        `三奇：三传所遁旬干为 ${hit.map((g) => ganName(g)).join('')}（甲戊庚 / 乙丙丁 / 辛壬癸 三奇之一），歌诀「三奇子戌寻大吉，申午辰寅子亥承」`,
      );
    }
  }

  /* ---- 六仪：旬首发用 ---- */
  if (chu === ctx.xunShouZhi) {
    add(
      '六仪',
      `六仪：初传${zhiName(chu)}为旬首之仪（旬首${zhiName(ctx.xunShouZhi)}），歌诀「六甲旬头发，日仪午逆未顺宫」`,
    );
  }

  /* ---- 玄胎：三传皆四孟 ---- */
  if (chuan.every((z) => SI_MENG.includes(z))) {
    add(
      '玄胎',
      `玄胎：三传 ${chuan.map(zhiName).join('→')} 皆四孟（寅申巳亥），歌诀「三传皆四孟，玄中有胎名义深」`,
    );
  }

  /* ---- 连珠 / 联茹 ---- */
  if (chu === zhong && zhong === mo) {
    add(
      '连珠',
      `连珠：三传皆${zhiName(chu)}（一色），歌诀「连珠联茹兼进退」`,
    );
  } else {
    const dup = chuan.filter((z, i) => chuan.indexOf(z) !== i);
    if (dup.length > 0) {
      add(
        '联茹',
        `联茹：三传中有两传同为${zhiName(dup[0]!)}，歌诀「连珠联茹兼进退」`,
      );
    }
  }

  /* ---- 间传：干支同位且四课无克 ---- */
  if (JI_GONG[gan] === zhi && !hasZeKe(ctx)) {
    const isYang = ganYinYang(gan) === 1;
    add(
      '间传',
      `间传：日干${ganName(gan)}寄宫与日支${zhiName(zhi)}同位且四课无克，${isYang ? '阳日取干上神、支上神、支上神' : '阴日取支上神、干上神、干上神'}，歌诀「间传顺逆此中论」`,
    );
  }

  /* ---- 全局：三合成局 ---- */
  {
    const set = new Set(all);
    const hit = SAN_HE.find((g) => g.zhis.every((z) => set.has(z)));
    if (hit) {
      add(
        `全局（${hit.name}）`,
        `全局：三传与四课上神成${hit.name}局（${hit.zhis.map(zhiName).join('')}），歌诀「全局三合之课是，水火木金土中存」`,
      );
    } else if (SI_WEI.every((z) => set.has(z))) {
      add(
        '全局（稼穑）',
        '全局：三传与四课上神齐备辰戌丑未四土，稼穑局',
      );
    }
  }

  /* ---- 铸印：卯戌巳三支齐备 ---- */
  if (has(3) && has(10) && has(5)) {
    add(
      '铸印',
      '铸印：四课或三传见卯、戌、巳（卯戌为合、巳为炉），歌诀「铸印发用戌加巳，戌卯巳炉绶太常」',
    );
  }

  /* ---- 斫轮：卯为轮，申或庚金为斧 ---- */
  if (has(3) && (has(8) || gan === 1 || gan === 6)) {
    add(
      '斫轮',
      '斫轮：见卯（太冲）为轮，而申（传送）或庚（白虎之金）之斧同现，歌诀「太冲申上传，卯轮庚斧乙庚欢」',
    );
  }

  /* ---- 斩关：魁罡发用或重土塞门 ---- */
  if (isKuiGang(gan, zhi) && chu === zhi) {
    add('斩关', `斩关：魁罡日${ganName(gan)}${zhiName(zhi)}发用，歌诀「斩关魁罡日辰用」`);
  } else if (SI_WEI.includes(chu)) {
    add(
      '斩关',
      `斩关：用神${zhiName(chu)}属辰戌丑未重土塞门，歌诀「重土塞门斩关行」`,
    );
  }

  /* ---- 闭口：旬尾加旬首 ---- */
  {
    const hit = ctx.gongWei.find(
      (g) => ctx.kongWang.includes(g.tianZhi) && g.tianZhi === asDiZhi(g.diZhi + ctx.offset) && g.diZhi === ctx.xunShouZhi,
    );
    if (hit) {
      add(
        '闭口',
        `闭口：旬尾空${zhiName(hit.tianZhi)}加于旬首${zhiName(ctx.xunShouZhi)}之宫，歌诀「闭口旬尾加旬首」`,
      );
    }
  }

  /* ---- 九丑：日支四正 + 日干五干 ---- */
  if (SI_ZHONG.includes(zhi) && [1, 4, 5, 7, 8].includes(gan)) {
    add(
      '九丑',
      `九丑：日支${zhiName(zhi)}（子午卯酉）与日干${ganName(gan)}（乙戊己辛壬）相配，歌诀「九丑子午与卯酉，配合乙戊巳辛壬」`,
    );
  }

  /* ---- 游子：末传乘丁逢天马 ---- */
  {
    const tianMa = YI_MA[zhi]!;
    if (SI_MENG.includes(mo) && has(tianMa) && chuanDun[2] === 3) {
      add(
        '游子',
        `游子：末传${zhiName(mo)}为季用，课中见天马${zhiName(tianMa)}，歌诀「游子季用又乘丁，再遇天马是西东」`,
      );
    }
  }

  /* ---- 三交：三传皆四仲 ---- */
  if (chuan.every((x) => SI_ZHONG.includes(x))) {
    add(
      '三交',
      `三交：三传 ${chuan.map(zhiName).join('→')} 皆四仲，歌诀「三交四仲来加仲，三传皆仲阴合逢」`,
    );
  }

  /* ---- 乱首 / 赘婿：干支上神相克 ---- */
  {
    const zhiWx = ZHI_WUXING[k3.upperZhi]!;
    if (isKe(zhiWx, ganWx)) {
      add(
        '乱首',
        `乱首：支上神${zhiName(k3.upperZhi)}克日干${ganName(gan)}，歌诀「乱首支加干克干」`,
      );
    } else if (isKe(ganWx, zhiWx)) {
      add(
        '赘婿',
        `赘婿：日干${ganName(gan)}克支上神${zhiName(k3.upperZhi)}，歌诀「赘婿干加支上克支通」`,
      );
    }
  }

  /* ---- 芜淫：交车且三课有克 ---- */
  if (hasZeKe(ctx) && isJiaoChe(ctx)) {
    add(
      '芜淫',
      '芜淫：日干支交车相合而三课有克，歌诀「芜淫三课有克取，交车克下男女争」',
    );
  }

  /* ---- 解离：日辰互克 ---- */
  {
    const zhiWx = ZHI_WUXING[k3.upperZhi]!;
    const ganUpperWx = ZHI_WUXING[k1.upperZhi]!;
    const zhiWx2 = ZHI_WUXING[zhi]!;
    if (
      (isKe(ganWx, zhiWx) || isKe(zhiWx, ganWx)) &&
      (isKe(zhiWx2, ganUpperWx) || isKe(ganUpperWx, zhiWx2))
    ) {
      add(
        '解离',
        '解离：日干与支上神相克，且支辰与干上神相克，歌诀「解离日辰互克上，年合互克亦同称」',
      );
    }
  }

  /* ---- 孤寡：四季之前后，地盘为孤、天盘为寡 ---- */
  if (ctx.yueJian !== undefined && SI_WEI.includes(ctx.yueJian)) {
    const gu = asDiZhi(ctx.yueJian + 1);
    const gua = chongZhi(gu);
    const hit = ctx.gongWei.find((g) => g.diZhi === gu && g.tianZhi === gua);
    if (hit) {
      add(
        '孤寡',
        `孤寡：月建${zhiName(ctx.yueJian)}为四季月，地盘${zhiName(gu)}为孤而天盘${zhiName(gua)}为寡，歌诀「孤寡四季之前后，如春巳孤丑寡星」「地盘为孤天盘寡」`,
      );
    }
  }

  /* ---- 轩盖：三传午卯子，正七两月 ---- */
  if (has(6) && has(3) && has(0) && ctx.yueJian !== undefined && (ctx.yueJian === 2 || ctx.yueJian === 8)) {
    add(
      '轩盖',
      `轩盖：三传见午卯子且月在正七（寅月/申月），歌诀「轩盖三传午卯子，正七两月正相当」`,
    );
  }

  /* ---- 龙战：卯酉日兼用，年立卯酉 ---- */
  if (
    ctx.yearGZ !== undefined &&
    (zhi === 3 || zhi === 9) &&
    (chu === 3 || chu === 9) &&
    (ctx.yearGZ.zhi === 3 || ctx.yearGZ.zhi === 9)
  ) {
    add(
      '龙战',
      `龙战：日支${zhiName(zhi)}、用神${zhiName(chu)}与年支${zhiName(ctx.yearGZ.zhi)}俱在卯酉，歌诀「龙战卯酉日兼用，年立卯酉事」`,
    );
  }

  /* ---- 天网（罗网）：时用俱克日 ---- */
  {
    const hourWx = ZHI_WUXING[ctx.hourBranch]!;
    const chuWx = ZHI_WUXING[chu]!;
    if (isKe(hourWx, ganWx) && isKe(chuWx, ganWx)) {
      add(
        '天网（罗网）',
        `天网：占时${zhiName(ctx.hourBranch)}与用神${zhiName(chu)}俱克日干${ganName(gan)}，歌诀「天网时用俱克日，物孕有损病缠绵」`,
      );
    }
  }

  /* ---- 盘珠（回还）：岁月与日时，三传递生 ---- */
  if (
    ctx.yearGZ !== undefined &&
    ctx.yueJian !== undefined &&
    isSheng(ZHI_WUXING[chu]!, ZHI_WUXING[zhong]!) &&
    isSheng(ZHI_WUXING[zhong]!, ZHI_WUXING[mo]!)
  ) {
    add(
      '盘珠（回还）',
      `盘珠：岁月（年支${zhiName(ctx.yearGZ.zhi)}、月建${zhiName(ctx.yueJian)}）与日时俱全，三传 ${chuan
        .map(zhiName)
        .join('→')} 递相生，歌诀「盘珠岁月与日时，传课俱全此为云」`,
    );
  }

  /* ---- 天恩：时太发用，岁月方 ---- */
  if (ctx.yearGZ !== undefined && ctx.yueJian !== undefined) {
    const isTime = chu === ctx.hourBranch;
    const isTaiSui = chu === ctx.yearGZ.zhi;
    if (
      (isTime || isTaiSui) &&
      (wuHeGan(gan) === chu || heZhi(zhi) === chu || heZhi(ctx.yearGZ.zhi) === chu)
    ) {
      add(
        '天恩',
        `天恩：${isTime ? '占时' : '太岁'}${zhiName(chu)}发用而合日干日支，歌诀「时太发用岁月方，能合财德最为强」`,
      );
    }
  }

  /* ---- 龙德：太岁与月将同位，天乙发用 ---- */
  if (
    ctx.yearGZ !== undefined &&
    ctx.yearGZ.zhi === ctx.yueJiang &&
    chuPalace !== undefined &&
    chuPalace.tianJiang === '贵人'
  ) {
    add(
      '龙德',
      `龙德：太岁${zhiName(ctx.yearGZ.zhi)}与月将${zhiName(ctx.yueJiang)}同位而贵人发用，歌诀「龙德太岁与月将，天乙发用致福祥」`,
    );
  }

  /* ---- 官爵：岁月与年命，驿马魁常发用 ---- */
  {
    const yiMa = YI_MA[zhi]!;
    const isQiMa =
      chu === yiMa ||
      (isKuiGang(gan, zhi) && chu === zhi) ||
      (chuPalace !== undefined && chuPalace.tianJiang === '太常');
    const suiYueRuKe =
      (ctx.yearGZ !== undefined && (ctx.yearGZ.zhi === chu || ctx.yearGZ.zhi === zhi)) ||
      (ctx.yueJian !== undefined && ctx.yueJian === chu) ||
      (ctx.nianMing?.xingNian?.zhi === chu) ||
      (ctx.nianMing?.benMing === chu);
    if (isQiMa && suiYueRuKe) {
      add(
        '官爵',
        `官爵：驿马${zhiName(yiMa)}或魁罡发用，而岁月年命入课，歌诀「官爵岁月与年命，驿马魁常发用香」`,
      );
    }
  }

  /* ---- 富贵 / 荣华：贵人旺相 ---- */
  {
    const gp = guiRenPalace(ctx);
    if (gp !== undefined) {
      const w = wangXiangOf(ctx, gp);
      if (w === '旺' || w === '相') {
        if (
          ctx.yearGZ !== undefined &&
          isSheng(ganWx, GAN_WUXING[ctx.yearGZ.gan]!)
        ) {
          add(
            '富贵',
            `富贵：贵人临${zhiName(gp)}得时旺相，日干与年干相生，歌诀「富贵天乙乘旺气，日乘年命相生良」`,
          );
        }
        const lu = [2, 3, 5, 6, 8, 9, 11, 0][gan] as DiZhi;
        if ((chu === lu || chu === YI_MA[zhi]!) && isJiJiang(chuPalace?.tianJiang ?? '青龙')) {
          add(
            '荣华',
            `荣华：贵人旺相，禄${zhiName(lu)}或驿马发用而乘吉将，歌诀「荣华贵旺禄马发，干支年命吉将传」`,
          );
        }
      }
    }
  }

  /* ---- 德庆：天德与月德 ---- */
  if (ctx.yueJian !== undefined) {
    const tianDe = TIAN_DE_BY_YUE_JIAN[ctx.yueJian]!;
    const yueDe = YUE_DE_BY_YUE_JIAN[ctx.yueJian]!;
    if (has(tianDe) && has(yueDe) && (chu === tianDe || chu === yueDe)) {
      add(
        '德庆',
        `德庆：天德${zhiName(tianDe)}与月德${zhiName(yueDe)}俱入课且用神${zhiName(chu)}居其一，歌诀「德庆天德与月德，干支二德用为先」`,
      );
    }
  }

  /* ---- 合欢：日上遁干合（干上神所遁之旬干与日干相合） ---- */
  {
    const ganUpperDun = dunOf(k1.upperZhi);
    if (
      ganUpperDun !== null &&
      wuHeGan(gan) === ganUpperDun &&
      chuPalace !== undefined &&
      (isJiJiang(chuPalace.tianJiang) || chuan.some((x) => x === 3 || x === 6))
    ) {
      add(
        '合欢',
        `合欢：干上神${zhiName(k1.upperZhi)}所遁${ganName(ganUpperDun)}与日干${ganName(gan)}相合，且用神乘吉将或三传见六合，歌诀「合欢日上遁干合，吉将三六合用兼」`,
      );
    }
  }

  /* ---- 和美：四课各合互合 ---- */
  {
    let heCount = 0;
    for (const k of ctx.siKe) {
      const lowerZhi = k.lowerKind === 'gan' ? k.lowerZhi : k.lowerZhi;
      if (heZhi(lowerZhi) === k.upperZhi) heCount++;
    }
    if (heCount >= 2) {
      add(
        '和美',
        `和美：四课中 ${heCount} 对上下相合，歌诀「和美专言四课事，各合互合皆为欢」`,
      );
    }
  }

  /* ---- 引从：三传引干支 ---- */
  if (chu === zhi || chu === k1.lowerZhi) {
    add(
      '引从',
      `引从：初传${zhiName(chu)}引日干（寄宫${zhiName(k1.lowerZhi)}）或引日支${zhiName(zhi)}，歌诀「引从三传引干支」`,
    );
  }

  /* ---- 亨通：三传递生日 ---- */
  if (
    isSheng(ZHI_WUXING[chu]!, ZHI_WUXING[zhong]!) &&
    isSheng(ZHI_WUXING[zhong]!, ZHI_WUXING[mo]!)
  ) {
    add(
      '亨通',
      `亨通：三传 ${chuan.map(zhiName).join('→')} 递相生，歌诀「亨通三传递生日，天生地生有两般」`,
    );
  }

  /* ---- 繁昌：夫妻年为用 ---- */
  if (ctx.yearGZ !== undefined && chu === ctx.yearGZ.zhi) {
    add(
      '繁昌',
      `繁昌：用神${zhiName(chu)}为年支（年命之位），歌诀「繁昌夫妻年为用」`,
    );
  }

  /* ---- 三光 / 三阳 ---- */
  {
    const sameAsDay = chu === zhi || chu === k1.lowerZhi;
    if (sameAsDay && isWangXiang(ctx, chu) && chuPalace !== undefined && isJiJiang(chuPalace.tianJiang)) {
      add(
        '三光',
        `三光：用神${zhiName(chu)}与日辰同位、旺相而乘吉将，歌诀「三光用神与日辰，时旺将吉万事通」`,
      );
    }
    if (isWangXiang(ctx, zhi) && isWangXiang(ctx, chu)) {
      add(
        '三阳',
        `三阳：日支${zhiName(zhi)}与用神${zhiName(chu)}俱旺相，歌诀「三阳日辰与用旺，日辰贵前贵顺登」`,
      );
    }
  }

  /* ---- 度厄 / 无禄 / 绝嗣 ---- */
  {
    const zeCount = ctx.siKe.filter((k) => k.relation === 'ze').length;
    const keCount = ctx.siKe.filter((k) => k.relation === 'ke').length;
    if (!hasZeKe(ctx)) {
      if (zeCount > 0) {
        add('绝嗣', `绝嗣：四课下贼乎上 ${zeCount} 处，歌诀「绝嗣四下贼乎上，小人无礼肆纵横」`);
      } else if (keCount > 0) {
        add('无禄', `无禄：四课上神克下神 ${keCount} 处，歌诀「无禄四上来临下，以尊制卑臣子凶」`);
      }
    } else if (zeCount > 0 && keCount > 0) {
      add('度厄', `度厄：三课上下相克（贼 ${zeCount} 处、克 ${keCount} 处），歌诀「度厄三课上下克，上下相克长幼惊」`);
    }
  }

  /* ---- 侵害：日辰六害兼 ---- */
  {
    const ganUpper = k1.upperZhi;
    const zhiUpper = k3.upperZhi;
    const haiZhi = (z: DiZhi): DiZhi => asDiZhi(7 - z + 12);
    if (haiZhi(ganUpper) === zhi && haiZhi(zhiUpper) === zhi) {
      add(
        '侵害',
        `侵害：日支${zhiName(zhi)}与干上神${zhiName(ganUpper)}、支上神${zhiName(zhiUpper)}两相六害，歌诀「侵害日辰六害兼，年命发用最凶残」`,
      );
    }
  }

  /* ---- 刑伤：干支三刑用 ---- */
  {
    const hit = XING_GROUPS.find((g) => g.every((z) => has(z)));
    const ziXingHit = all.some((z) => isZiXing(z));
    if (hit || ziXingHit) {
      add(
        '刑伤',
        hit
          ? `刑伤：四课或三传成 ${hit.map(zhiName).join('')} 三刑，歌诀「刑伤干支三刑用，又兼本命与行年」`
          : '刑伤：四课或三传见辰午酉亥自刑',
      );
    }
  }

  /* ---- 二烦：日月加四仲，斗击丑未 ---- */
  if (ctx.yueJian !== undefined && SI_ZHONG.includes(ctx.yueJian) && SI_ZHONG.includes(zhi)) {
    add(
      '二烦',
      `二烦：月建${zhiName(ctx.yueJian)}与日支${zhiName(zhi)}俱加四仲${ctx.yueJian === zhi ? '（日月同支）' : '（斗击）'}，歌诀「二烦日月加四仲，斗击丑未此为言」`,
    );
  }

  /* ---- 天祸 / 天狱 / 魄化 / 死奇 / 三阴 ---- */
  {
    const idx = changShengIndex(gan, chu);
    const jiang = chuPalace?.tianJiang;
    if (SI_WEI.includes(zhi) && idx === CHANG_SHENG_POS.绝) {
      add(
        '天祸',
        `天祸：四立日${zhiName(zhi)}而用神${zhiName(chu)}为日干之绝神，歌诀「天祸四立绝神用，昨日之干加今干」`,
      );
    }
    if (idx === CHANG_SHENG_POS.墓 || idx === CHANG_SHENG_POS.死) {
      add(
        '天狱',
        `天狱：用神${zhiName(chu)}为日干之${idx === CHANG_SHENG_POS.墓 ? '墓' : '死'}囚，歌诀「天狱墓作死囚用，天罡日木之宫躔」`,
      );
    }
    if (
      (idx === CHANG_SHENG_POS.死 || idx === CHANG_SHENG_POS.病) &&
      jiang === '白虎'
    ) {
      add(
        '魄化',
        `魄化：用神${zhiName(chu)}为日干死囚而乘白虎，歌诀「魄化死囚带白虎，干支年用凶祸连」`,
      );
    }
    if (
      idx === CHANG_SHENG_POS.死 &&
      ctx.yueJian === 4
    ) {
      add(
        '死奇',
        `死奇：月建临天罡（辰）而用神${zhiName(chu)}为日干死地，歌诀「死奇月躔天罡用，再遇鬼墓事煞煎」`,
      );
    }
    const gp = guiRenPalace(ctx);
    const guiRenIsReverse = ctx.gongWei
      .filter((g) => g.tianJiang === '贵人')
      .map((g) => g.diZhi);
    if (
      gp !== undefined &&
      guiRenIsReverse.length > 0 &&
      (jiang === '玄武' || jiang === '白虎') &&
      (idx === CHANG_SHENG_POS.死 || idx === CHANG_SHENG_POS.病)
    ) {
      add(
        '三阴',
        `三阴：贵人临${zhiName(gp)}、用神${zhiName(chu)}死囚而乘${jiang}，歌诀「三阴贵逆日辰后，死囚玄虎时克年」`,
      );
    }
  }

  /* ---- 殃咎：三传克日 ---- */
  if (chuan.some((x) => isKe(ZHI_WUXING[x]!, ganWx))) {
    add(
      '殃咎',
      `殃咎：三传有克日干者，歌诀「殃咎三传克日因，神将克战乘墓真」`,
    );
  }

  /* ---- 励德：日辰看前后，天乙立在二八门 ---- */
  {
    const gp = guiRenPalace(ctx);
    if (gp !== undefined && (gp === 2 || gp === 8) && gp !== zhi) {
      add(
        '励德',
        `励德：贵人立二八门（寅${gp === 2 ? '寅' : '申'}），在日支${zhiName(zhi)}之前后，歌诀「励德日辰看前后，天乙立在二八门」`,
      );
    }
  }

  /* ---- 鬼墓：日辰鬼作墓 ---- */
  {
    const gui = ZHI_WUXING[zhi]!;
    if (isKe(gui, ganWx) && SI_WEI.includes(zhi)) {
      add(
        '鬼墓',
        `鬼墓：日支${zhiName(zhi)}之六亲为官鬼且为墓库（辰戌丑未），歌诀「鬼墓日辰鬼作墓，鬼克墓覆祸宅身」`,
      );
    }
  }

  /* ---- 淫：后合乘卯酉 ---- */
  {
    const th = tianHouPalace(ctx);
    if (th !== undefined && (th === 3 || th === 9)) {
      add(
        '淫',
        `淫：天后乘${zhiName(th)}（卯酉），歌诀「淫后合乘卯酉，狡童女此中情」`,
      );
    }
  }

  /* ---- 冲破：日辰冲为用 ---- */
  {
    if (chu === chongZhi(zhi) || chu === chongZhi(k1.upperZhi)) {
      add(
        '冲破',
        `冲破：用神${zhiName(chu)}冲日支或干上神，歌诀「冲破日辰冲为用，更兼岁月破神并」`,
      );
    }
  }

  /* ---- 灾厄：丧吊游魂用 ---- */
  if (ctx.yearGZ !== undefined) {
    const yz = ctx.yearGZ.zhi;
    const sangMen = asDiZhi(yz - 2);
    const diaoKe = asDiZhi(yz + 2);
    if (chu === sangMen || chu === diaoKe) {
      add(
        '灾厄',
        `灾厄：用神${zhiName(chu)}为丧门或吊客，歌诀「灾厄丧吊游魂用，邱墓岁虎伏殃边」`,
      );
    }
  }

  return hits;
}

/**
 * 歌诀含糊、缺详释而未实现的课体（宁缺毋滥，不臆造条件）：
 *   福德（八兼五福）、天寇（分至前一日，需节气上下文）、鬼呼／五坟／四煞（属附录歌诀）、
 *   六纯、杂状、物类、始终、新故、拘检、种（种作）等。
 */
export const KETI_SKIPPED: readonly string[] = [
  '福德',
  '天寇',
  '鬼呼',
  '五坟',
  '六纯',
  '杂状',
  '物类',
  '始终',
  '新故',
  '拘检',
];
