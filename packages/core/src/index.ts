import { canonicalize, sha256Hex } from './canonical.js';
import { ZHI_WUXING, getChangSheng } from './constants.js';
import { resolveSanChuan } from './jiuzongmen.js';
import {
  getDunGan,
  getKongWang,
  getLiuQin,
  getWangXiang,
  getXingNian,
  getXunShou,
  isKong,
} from './relations.js';
import { DAQUAN_STANDARD, rulePackParamsHash } from './rulepacks.js';
import { buildSiKe, invLookUp, lookUp } from './sike.js';
import { detectKeTi } from './keti.js';
import { computeShenSha } from './shensha.js';
import { anTianJiang } from './tianjiang.js';
import type { ChuanItem, DiZhi, GongWei, Pan, PanInput, PanResult, RulePack } from './types.js';

export * from './types.js';
export * from './constants.js';
export * from './relations.js';
export * from './sike.js';
export * from './jiuzongmen.js';
export * from './tianjiang.js';
export * from './canonical.js';
export * from './rulepacks.js';
export * from './shensha.js';
export * from './keti.js';
export * from './reading.js';

/** 排盘主入口：纯函数，无 DOM、无随机、无 Date.now() */
export function compute(input: PanInput, rulepack: RulePack = DAQUAN_STANDARD): Pan {
  const { dayGZ, yueJiang, hourBranch, isDay, yueJian, nianMing } = input.core;

  const siKe = buildSiKe(dayGZ.gan, dayGZ.zhi, yueJiang, hourBranch);
  const sanChuanResult = resolveSanChuan({
    dayGan: dayGZ.gan,
    dayZhi: dayGZ.zhi,
    yueJiang,
    hourBranch,
    siKe,
    rulepack,
  });

  const xunShouZhi = getXunShou(dayGZ.gan, dayGZ.zhi);
  const kongWang = getKongWang(xunShouZhi);
  const tianJiang = anTianJiang(dayGZ.gan, isDay, siKe.offset, rulepack);

  // 神煞：年（岁煞）/干（干煞）/支（支煞）/月（月煞）四族，均落宫到地盘十二宫。
  const shenShaResult = computeShenSha({
    dayGZ: input.core.dayGZ,
    ...(input.core.yearGZ !== undefined ? { yearGZ: input.core.yearGZ } : {}),
    ...(input.core.yueJian !== undefined ? { yueJian: input.core.yueJian } : {}),
  });

  const gongWei: GongWei[] = [];
  for (let d = 0; d < 12; d++) {
    const diZhi = d as DiZhi;
    const tianZhi = lookUp(diZhi, siKe.offset);
    gongWei.push({
      diZhi,
      tianZhi,
      tianJiang: tianJiang.byDiZhi[d]!,
      dunGan: getDunGan(tianZhi, xunShouZhi),
      isKong: isKong(tianZhi, xunShouZhi),
      changSheng: getChangSheng(dayGZ.gan, tianZhi),
      shenSha: shenShaResult.summary.palaces[d]!.names,
    });
  }

  const sanChuan = sanChuanResult.chuan.map((zhi, i) => ({
    order: (i + 1) as 1 | 2 | 3,
    zhi,
    dunGan: getDunGan(zhi, xunShouZhi),
    isKong: isKong(zhi, xunShouZhi),
    tianJiang: tianJiang.byDiZhi[invLookUp(zhi, siKe.offset)]!,
    wuXing: ZHI_WUXING[zhi]!,
    liuQin: getLiuQin(dayGZ.gan, zhi),
    wangXiang:
      yueJian === undefined
        ? null
        : getWangXiang(ZHI_WUXING[zhi]!, yueJian, rulepack.wangXiangMode),
  })) as [ChuanItem, ChuanItem, ChuanItem];

  // 扩展课体：继九宗门之后的六十四课目识别（只识别，不改四课三传）。
  const extraKeTi = detectKeTi({
    dayGZ: input.core.dayGZ,
    yueJiang: input.core.yueJiang,
    hourBranch: input.core.hourBranch,
    ...(input.core.yueJian !== undefined ? { yueJian: input.core.yueJian } : {}),
    ...(input.core.yearGZ !== undefined ? { yearGZ: input.core.yearGZ } : {}),
    ...(input.core.nianMing !== undefined
      ? {
          nianMing: {
            ...(input.core.nianMing.benMing !== undefined
              ? { benMing: input.core.nianMing.benMing }
              : {}),
            ...(input.core.nianMing.xingNian !== undefined
              ? { xingNian: input.core.nianMing.xingNian }
              : {}),
          },
        }
      : {}),
    siKe: siKe.siKe,
    sanChuan: sanChuanResult.chuan,
    gongWei,
    offset: siKe.offset,
    xunShouZhi,
    kongWang,
    wangXiangMode: rulepack.wangXiangMode,
  });

  const keTi: string[] = [];
  for (const name of [...sanChuanResult.keTi, ...extraKeTi.map((h) => h.name)]) {
    if (!keTi.includes(name)) keTi.push(name);
  }

  const result: PanResult = {
    tianPanOffset: siKe.offset,
    isFuYin: siKe.isFuYin,
    isFanYin: siKe.isFanYin,
    xunShouZhi,
    kongWang,
    guiRenZhi: tianJiang.guiRenZhi,
    isJiangClockwise: tianJiang.isClockwise,
    gongWei,
    siKe: siKe.siKe,
    sanChuan,
    zongMen: sanChuanResult.zongMen,
    keTi,
    shenSha: shenShaResult.summary,
  };

  if (nianMing) {
    const nm: NonNullable<PanResult['nianMing']> = {};
    if (nianMing.benMing !== undefined) nm.benMing = nianMing.benMing;
    if (nianMing.xingNian) {
      nm.xingNian = nianMing.xingNian;
    } else if (nianMing.gender && nianMing.nominalAge !== undefined) {
      nm.xingNian = getXingNian(nianMing.gender, nianMing.nominalAge);
    }
    if (nm.benMing !== undefined || nm.xingNian !== undefined) result.nianMing = nm;
  }

  const pan: Pan = {
    schema: 'pan/1',
    input,
    rulepack: {
      id: rulepack.id,
      version: rulepack.version,
      params: rulepack,
      paramsHash: rulePackParamsHash(rulepack),
    },
    result,
    trace: sanChuanResult.trace,
    hash: '',
  };
  pan.hash = sha256Hex(
    canonicalize({ schema: pan.schema, input: pan.input, rulepack: pan.rulepack, result: pan.result }),
  );
  return pan;
}
