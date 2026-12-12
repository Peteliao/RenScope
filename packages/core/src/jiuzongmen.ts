import {
  DI_ZHI,
  GAN_WUXING,
  JI_GONG,
  PALACE_JI_GANS,
  TIAN_GAN,
  XING_MAP,
  YI_MA,
  ZHI_WUXING,
  ZI_XING_SET,
  asDiZhi,
  chongZhi,
  ganYinYang,
  sanHeNext,
  wuHeGan,
  zhiYinYang,
} from './constants.js';
import { isKe } from './relations.js';
import { invLookUp, lookUp, type SiKeResult } from './sike.js';
import type { DiZhi, KeItem, RulePack, TianGan, TraceStep, WuXing } from './types.js';

export interface SanChuanContext {
  dayGan: TianGan;
  dayZhi: DiZhi;
  yueJiang: DiZhi;
  hourBranch: DiZhi;
  siKe: SiKeResult;
  rulepack: RulePack;
}

export interface SanChuanResult {
  chuan: [DiZhi, DiZhi, DiZhi];
  zongMen: string;
  keTi: string[];
  trace: TraceStep[];
}

export interface Candidate {
  upper: DiZhi;
  /** 上神所临的地盘宫（涉害起点） */
  lower: DiZhi;
  relation: 'ze' | 'ke';
  source: string;
}

const zhiName = (z: DiZhi): string => DI_ZHI[z]!;

function keCandidates(active: readonly KeItem[]): Candidate[] {
  const withKe = active.filter((k) => k.relation !== 'none');
  const ze = withKe.filter((k) => k.relation === 'ze');
  const pool = ze.length > 0 ? ze : withKe;
  return pool.map((k) => ({
    upper: k.upperZhi,
    lower: k.lowerZhi,
    relation: k.relation as 'ze' | 'ke',
    source: `第${k.index}课`,
  }));
}

function countPalace(
  palace: DiZhi,
  upperWuXing: WuXing,
  relation: 'ze' | 'ke',
  rulepack: RulePack,
): number {
  const { countMode, includeJiGong } = rulepack.sheHai;
  let n = 0;
  const test = (wx: WuXing): void => {
    if (countMode === 'matched-dir') {
      // 贼计受克（地盘克上神），克计去克（上神克地盘）
      if (relation === 'ze' ? isKe(wx, upperWuXing) : isKe(upperWuXing, wx)) n++;
    } else if (isKe(wx, upperWuXing)) {
      n++;
    }
  };
  test(ZHI_WUXING[palace]!);
  if (includeJiGong) {
    for (const g of PALACE_JI_GANS[palace]!) test(GAN_WUXING[g]!);
  }
  return n;
}

/** 涉害深浅：自上神所临地盘宫顺行至上神本家宫，统计途中克数 */
export function sheHaiDepth(c: Candidate, rulepack: RulePack): number {
  const { includeStartPalace, includeEndPalace } = rulepack.sheHai;
  const upperWuXing = ZHI_WUXING[c.upper]!;
  let depth = 0;
  for (let i = 0; i < 12; i++) {
    const p = asDiZhi(c.lower + i);
    const isStart = i === 0;
    const isEnd = p === c.upper;
    if (isEnd && !includeEndPalace) break;
    if (isStart && !includeStartPalace) continue;
    depth += countPalace(p, upperWuXing, c.relation, rulepack);
    if (isEnd) break;
  }
  return depth;
}

function sheHaiPick(
  cands: Candidate[],
  ctx: SanChuanContext,
  trace: TraceStep[],
): { chu: DiZhi; zongMen: string; keTi: string[] } {
  const { rulepack, dayGan, siKe } = ctx;
  const isYang = ganYinYang(dayGan) === 1;
  let pool = cands;

  for (const tie of rulepack.sheHai.tieBreak) {
    if (tie === 'depth') {
      const depths = pool.map((c) => sheHaiDepth(c, rulepack));
      const max = Math.max(...depths);
      const winners = pool.filter((_, i) => depths[i] === max);
      trace.push({
        rule: '涉害-深浅',
        matched: winners.length === 1,
        reason:
          `涉害计数：${pool
            .map((c, i) => `${zhiName(c.upper)}加${zhiName(c.lower)}受克${depths[i]}重`)
            .join('，')}`,
        candidates: pool.map((c) => c.upper),
      });
      pool = winners;
      if (pool.length === 1) {
        return { chu: pool[0]!.upper, zongMen: '涉害-深浅', keTi: ['涉害'] };
      }
    } else if (tie === 'meng') {
      const m = pool.filter((c) => c.lower % 3 === 2);
      trace.push({
        rule: '涉害-见机',
        matched: m.length === 1,
        reason:
          m.length === 0
            ? '无临四孟（寅申巳亥）者'
            : `临四孟者：${m.map((c) => `${zhiName(c.upper)}加${zhiName(c.lower)}`).join('，')}`,
        candidates: pool.map((c) => c.upper),
      });
      if (m.length === 1) return { chu: m[0]!.upper, zongMen: '涉害-见机', keTi: ['见机'] };
      if (m.length > 1) pool = m;
    } else if (tie === 'zhong') {
      const z = pool.filter((c) => c.lower % 3 === 0);
      trace.push({
        rule: '涉害-察微',
        matched: z.length === 1,
        reason:
          z.length === 0
            ? '无临四仲（子午卯酉）者'
            : `临四仲者：${z.map((c) => `${zhiName(c.upper)}加${zhiName(c.lower)}`).join('，')}`,
        candidates: pool.map((c) => c.upper),
      });
      if (z.length === 1) return { chu: z[0]!.upper, zongMen: '涉害-察微', keTi: ['察微'] };
      if (z.length > 1) pool = z;
    } else {
      const target = isYang ? siKe.siKe[0].upperZhi : siKe.siKe[2].upperZhi;
      const hit = pool.find((c) => c.upper === target);
      const chu = (hit ?? pool[0]!).upper;
      const name = isYang ? '缀瑕' : '复等';
      trace.push({
        rule: `涉害-${name}`,
        matched: true,
        reason: isYang
          ? `仍并列，阳日取干上神${zhiName(target)}`
          : `仍并列，阴日取支上神${zhiName(target)}`,
        candidates: pool.map((c) => c.upper),
      });
      return { chu, zongMen: `涉害-${name}`, keTi: [name] };
    }
  }

  return { chu: pool[0]!.upper, zongMen: '涉害-复等', keTi: ['复等'] };
}

/** 贼克 → 比用 → 涉害，返回初传及宗门 */
function pickInitial(
  cands: Candidate[],
  ctx: SanChuanContext,
  trace: TraceStep[],
): { chu: DiZhi; zongMen: string; keTi: string[] } {
  const { dayGan } = ctx;

  if (cands.length === 1) {
    const c = cands[0]!;
    const isZe = c.relation === 'ze';
    trace.push({
      rule: '贼克',
      matched: true,
      reason: `${c.source}${zhiName(c.lower)}${isZe ? '下贼上' : '上克下'}${zhiName(c.upper)}，取${zhiName(c.upper)}发用（${isZe ? '重审' : '元首'}）`,
      candidates: [c.upper],
    });
    return {
      chu: c.upper,
      zongMen: isZe ? '贼克-重审' : '贼克-元首',
      keTi: [isZe ? '重审' : '元首'],
    };
  }

  const sameYinYang = cands.filter((c) => zhiYinYang(c.upper) === ganYinYang(dayGan));
  trace.push({
    rule: '比用',
    matched: sameYinYang.length === 1,
    reason:
      sameYinYang.length === 0
        ? `候选${cands.map((c) => zhiName(c.upper)).join('、')}与日干俱不比，入涉害`
        : `候选${cands.map((c) => zhiName(c.upper)).join('、')}中与日干比者：${sameYinYang
            .map((c) => zhiName(c.upper))
            .join('、')}`,
    candidates: cands.map((c) => c.upper),
  });

  if (sameYinYang.length === 1) {
    return { chu: sameYinYang[0]!.upper, zongMen: '比用-知一', keTi: ['知一'] };
  }

  return sheHaiPick(sameYinYang.length >= 2 ? sameYinYang : cands, ctx, trace);
}

function baZhuan(
  ctx: SanChuanContext,
  trace: TraceStep[],
): { chuan: [DiZhi, DiZhi, DiZhi]; zongMen: string; keTi: string[] } {
  const { siKe, rulepack, dayGan } = ctx;
  const k1 = siKe.siKe[0];
  const k4 = siKe.siKe[3];
  const step = rulepack.baZhuanStep;
  const isYang = ganYinYang(dayGan) === 1;
  const chu = isYang ? asDiZhi(k1.upperZhi + step) : asDiZhi(k4.upperZhi - step);
  const duZu = chu === k1.upperZhi;
  trace.push({
    rule: '八专',
    matched: true,
    reason: `干支同位，${isYang ? '阳日自干上神' : '阴日自第四课上神'}${zhiName(
      isYang ? k1.upperZhi : k4.upperZhi,
    )}${isYang ? '顺' : '逆'}数${step}位取${zhiName(chu)}${duZu ? '，三传归一为独足' : ''}`,
    candidates: [chu],
  });
  return {
    chuan: [chu, k1.upperZhi, k1.upperZhi],
    zongMen: '八专',
    keTi: duZu ? ['八专', '独足'] : ['八专'],
  };
}

export function resolveSanChuan(ctx: SanChuanContext): SanChuanResult {
  const { siKe, rulepack, dayGan, dayZhi, yueJiang, hourBranch } = ctx;
  const { offset } = siKe;
  const k1 = siKe.siKe[0];
  const k3 = siKe.siKe[2];
  const isYang = ganYinYang(dayGan) === 1;
  const trace: TraceStep[] = [];

  // 1. 伏吟
  if (siKe.isFuYin) {
    trace.push({
      rule: '伏吟',
      matched: true,
      reason: `月将${zhiName(yueJiang)}加占时${zhiName(hourBranch)}，天地盘同位`,
    });
    const cands = keCandidates(siKe.active);
    if (cands.length > 0) {
      const chu = cands[0]!.upper;
      const chuZiXing = ZI_XING_SET.has(chu);
      const zhong = chuZiXing ? k3.upperZhi : XING_MAP[chu]!;
      const zhongZiXing = ZI_XING_SET.has(zhong);
      const xing = XING_MAP[zhong]!;
      const mo = zhongZiXing || xing === chu ? chongZhi(zhong) : xing;
      trace.push({
        rule: '伏吟-不虞',
        matched: true,
        reason: `${cands[0]!.source}${zhiName(cands[0]!.lower)}${
          cands[0]!.relation === 'ze' ? '下贼上' : '上克下'
        }${zhiName(chu)}，取${zhiName(chu)}发用；中取${chuZiXing ? '支上神' : '刑'}${zhiName(zhong)}，末取${
          zhongZiXing || xing === chu ? '冲' : '刑'
        }${zhiName(mo)}`,
        candidates: [chu],
      });
      return { chuan: [chu, zhong, mo], zongMen: '伏吟-不虞', keTi: ['不虞'], trace };
    }

    const chu = isYang ? k1.upperZhi : k3.upperZhi;
    const chuZiXing = ZI_XING_SET.has(chu);
    const zhong = chuZiXing ? (isYang ? k3.upperZhi : k1.upperZhi) : XING_MAP[chu]!;
    const zhongZiXing = ZI_XING_SET.has(zhong);
    const xing = XING_MAP[zhong]!;
    const mo = zhongZiXing || xing === chu ? chongZhi(zhong) : xing;
    const base = isYang ? '自任' : '自信';
    const duChuan = chuZiXing && zhongZiXing;
    trace.push({
      rule: duChuan ? '伏吟-杜传' : `伏吟-${base}`,
      matched: true,
      reason: `无贼克，${isYang ? '阳日取干上神' : '阴日取支上神'}${zhiName(chu)}发用${
        chuZiXing ? `（初传自刑，中传改取${isYang ? '支上神' : '干上神'}${zhiName(zhong)}）` : `，中取刑${zhiName(zhong)}`
      }，末取${zhongZiXing || xing === chu ? '冲' : '刑'}${zhiName(mo)}`,
      candidates: [chu],
    });
    return {
      chuan: [chu, zhong, mo],
      zongMen: duChuan ? '伏吟-杜传' : `伏吟-${base}`,
      keTi: duChuan ? ['杜传'] : [base],
      trace,
    };
  }
  trace.push({
    rule: '伏吟',
    matched: false,
    reason: `月将${zhiName(yueJiang)}加占时${zhiName(hourBranch)}，天地盘不同位`,
  });

  // 2. 返吟
  if (siKe.isFanYin) {
    trace.push({
      rule: '返吟',
      matched: true,
      reason: `月将${zhiName(yueJiang)}与占时${zhiName(hourBranch)}相冲，天地盘各临冲位`,
    });
    const cands = keCandidates(siKe.active);
    if (cands.length > 0) {
      const pick = pickInitial(cands, ctx, trace);
      const chu = pick.chu;
      const zhong = chongZhi(chu);
      const mo = chongZhi(zhong);
      trace.push({
        rule: '返吟-无依',
        matched: true,
        reason: `有贼克，初传${zhiName(chu)}，中取其冲${zhiName(zhong)}，末取中冲${zhiName(mo)}`,
        candidates: [chu],
      });
      return {
        chuan: [chu, zhong, mo],
        zongMen: '返吟-无依',
        keTi: ['无依', ...pick.keTi],
        trace,
      };
    }
    if (JI_GONG[dayGan] === dayZhi && rulepack.fanYinBaZhuan === 'ba-zhuan') {
      const bz = baZhuan(ctx, trace);
      return { ...bz, zongMen: '返吟-八专', keTi: ['返吟', ...bz.keTi], trace };
    }
    const chu = YI_MA[dayZhi]!;
    trace.push({
      rule: '返吟-井栏射',
      matched: true,
      reason: `无贼克，取日支${zhiName(dayZhi)}驿马${zhiName(chu)}发用，中取支上神${zhiName(k3.upperZhi)}，末取干上神${zhiName(k1.upperZhi)}`,
      candidates: [chu],
    });
    return {
      chuan: [chu, k3.upperZhi, k1.upperZhi],
      zongMen: '返吟-井栏射',
      keTi: ['井栏射', '无亲'],
      trace,
    };
  }
  trace.push({
    rule: '返吟',
    matched: false,
    reason: `月将${zhiName(yueJiang)}与占时${zhiName(hourBranch)}不相冲`,
  });

  // 3. 贼克 / 比用 / 涉害
  const keCands = keCandidates(siKe.active);
  if (keCands.length > 0) {
    const pick = pickInitial(keCands, ctx, trace);
    const chu = pick.chu;
    const zhong = lookUp(chu, offset);
    const mo = lookUp(zhong, offset);
    trace.push({
      rule: '相因传',
      matched: true,
      reason: `中传取初传所乘${zhiName(zhong)}，末传取中传所乘${zhiName(mo)}`,
      candidates: [zhong, mo],
    });
    return { chuan: [chu, zhong, mo], zongMen: pick.zongMen, keTi: pick.keTi, trace };
  }
  trace.push({
    rule: '贼克',
    matched: false,
    reason: `四课（去重后${siKe.active.length}课）无上下克贼`,
  });

  // 4. 八专
  if (JI_GONG[dayGan] === dayZhi) {
    const bz = baZhuan(ctx, trace);
    return { ...bz, trace };
  }
  trace.push({
    rule: '八专',
    matched: false,
    reason: `日干寄宫${zhiName(JI_GONG[dayGan]!)}与日支${zhiName(dayZhi)}不同位`,
  });

  // 5. 遥克
  const upperPool: DiZhi[] = [];
  for (const k of siKe.active) {
    if (k.index >= 2 && !upperPool.includes(k.upperZhi)) upperPool.push(k.upperZhi);
  }
  const ganWuXing = GAN_WUXING[dayGan]!;
  const haoShi = upperPool.filter((u) => isKe(ZHI_WUXING[u]!, ganWuXing));
  const tanShe = upperPool.filter((u) => isKe(ganWuXing, ZHI_WUXING[u]!));
  const yaoPool = haoShi.length > 0 ? haoShi : tanShe;
  if (yaoPool.length > 0) {
    const kind = haoShi.length > 0 ? '蒿矢' : '弹射';
    const relation: 'ze' | 'ke' = haoShi.length > 0 ? 'ke' : 'ze';
    const cands: Candidate[] = yaoPool.map((u) => ({
      upper: u,
      lower: invLookUp(u, offset),
      relation,
      source: '遥克',
    }));
    trace.push({
      rule: `遥克-${kind}`,
      matched: true,
      reason: `${haoShi.length > 0 ? '上神克日干' : '日干克上神'}：${yaoPool.map(zhiName).join('、')}`,
      candidates: yaoPool,
    });

    let chu: DiZhi;
    let keTi: string[] = [kind];
    if (cands.length === 1) {
      chu = cands[0]!.upper;
    } else {
      const same = cands.filter((c) => zhiYinYang(c.upper) === ganYinYang(dayGan));
      trace.push({
        rule: '比用',
        matched: same.length === 1,
        reason:
          same.length === 0
            ? '遥克候选与日干俱不比，入涉害'
            : `遥克候选中与日干比者：${same.map((c) => zhiName(c.upper)).join('、')}`,
        candidates: cands.map((c) => c.upper),
      });
      if (same.length === 1) {
        chu = same[0]!.upper;
        keTi = [kind, '知一'];
      } else {
        const pick = sheHaiPick(same.length >= 2 ? same : cands, ctx, trace);
        chu = pick.chu;
        keTi = [kind, ...pick.keTi];
      }
    }
    const zhong = lookUp(chu, offset);
    const mo = lookUp(zhong, offset);
    trace.push({
      rule: '相因传',
      matched: true,
      reason: `中传取初传所乘${zhiName(zhong)}，末传取中传所乘${zhiName(mo)}`,
      candidates: [zhong, mo],
    });
    return { chuan: [chu, zhong, mo], zongMen: `遥克-${kind}`, keTi, trace };
  }
  trace.push({
    rule: '遥克',
    matched: false,
    reason: `二三四课上神${upperPool.map(zhiName).join('、')}与日干互不相克`,
  });

  // 6. 昴星
  if (siKe.distinctCount === 4) {
    const chu = isYang ? lookUp(9, offset) : invLookUp(9, offset);
    const zhong = isYang ? k3.upperZhi : k1.upperZhi;
    const mo = isYang ? k1.upperZhi : k3.upperZhi;
    const name = isYang ? '虎视转蓬' : '冬蛇掩目';
    trace.push({
      rule: `昴星-${name}`,
      matched: true,
      reason: `四课全备且无克无遥克，${isYang ? '阳日取地盘酉上神' : '阴日取天盘酉下神'}${zhiName(chu)}发用，中取${
        isYang ? '支上神' : '干上神'
      }${zhiName(zhong)}，末取${isYang ? '干上神' : '支上神'}${zhiName(mo)}`,
      candidates: [chu],
    });
    return { chuan: [chu, zhong, mo], zongMen: `昴星-${name}`, keTi: [name], trace };
  }
  trace.push({
    rule: '昴星',
    matched: false,
    reason: `四课上神仅${siKe.distinctCount}个，不备，不取昴星`,
  });

  // 7. 别责
  if (siKe.distinctCount === 3) {
    const chu = isYang ? lookUp(JI_GONG[wuHeGan(dayGan)]!, offset) : sanHeNext(dayZhi);
    trace.push({
      rule: '别责',
      matched: true,
      reason: `三课不备且无克无遥克，${
        isYang
          ? `阳日取五合干${TIAN_GAN[wuHeGan(dayGan)]}寄宫上神`
          : `阴日取日支三合前一位`
      }${zhiName(chu)}发用，中末俱干上神${zhiName(k1.upperZhi)}`,
      candidates: [chu],
    });
    return {
      chuan: [chu, k1.upperZhi, k1.upperZhi],
      zongMen: '别责',
      keTi: ['芜淫'],
      trace,
    };
  }

  throw new Error(`排盘异常：四课上神数为 ${siKe.distinctCount}，既非四课全备也非三课不备`);
}
