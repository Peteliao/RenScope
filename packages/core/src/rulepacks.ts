import { canonicalize, sha256Hex } from './canonical.js';
import type { RulePack } from './types.js';

/**
 * 默认口径（v1.2.0：自 v1.1.0 起向 PanResult 填入完整神煞与扩展课体，故 Pan.hash 口径升级）。
 * 涉害计数方向与起止宫口径取自《六壬大全》原文与《图解六壬大全》四个带计数的课例：
 * 贼课计受克、克课计去克；上神所临之宫计入、本家宫不计。
 * 八专步长默认含本位（step=2），依据《六壬大全》三处课例（甲寅日辰时丑将取丑、子顺数子丑寅取寅、
 * 丁未返吟取巳），与《大六壬指南》《御定六壬直指》一致；不含本位（step=3）保留为可切换口径。
 */
export const DAQUAN_STANDARD: RulePack = {
  id: 'daquan-standard',
  version: '1.2.0',
  label: '《六壬大全》标准口径',
  yueJiangSwitch: 'zhongqi-instant',
  zishiDay: '23:00',
  solarTime: 'clock',
  dayNight: 'branch',
  guiRen: 'jia-wu-geng-niu-yang',
  guiRenChenXu: 'allow-chen-xu',
  sheHai: {
    countMode: 'matched-dir',
    includeJiGong: true,
    includeStartPalace: true,
    includeEndPalace: false,
    tieBreak: ['depth', 'meng', 'zhong', 'gan-yang-zhi-yin'],
  },
  baZhuanStep: 2,
  fanYinBaZhuan: 'ba-zhuan',
  wangXiangMode: 'four-seasons',
  numberCastBase: '1-based-zi',
  sources: {
    core: '《六壬大全》（明·郭载騋辑）',
    shenSha:
      '《六壬大全》卷一岁煞/干煞/支煞/逐月神煞诸表与歌诀、卷四德煞口诀；天干型神煞依十干寄宫映射，四维卦代支（乾=亥、艮=寅、巽=巳、坤=申）',
  },
};

/**
 * 见机直取参照口径：涉害俱比时不数深浅，直接按上神所临「四孟→四仲→干阳支阴」裁决。
 * 实测该口径可清零对拍库与 DAQUAN_STANDARD 的全部 20 个差异盘（120 条）；
 * 仅剩 3 盘残余，系对拍库三传为 60×12 硬编码查表且自身不一致
 * （丁卯/己卯、辛卯/癸卯 等四课相同却取不同初传），非口径问题。
 * 仅供需要「见机/察微直取」流派的用户切换，不作为默认。
 */
export const JIANJI_DIRECT: RulePack = {
  ...DAQUAN_STANDARD,
  id: 'jianji-direct',
  version: '1.1.0',
  label: '见机直取参照口径（涉害按孟仲季）',
  sheHai: {
    ...DAQUAN_STANDARD.sheHai,
    tieBreak: ['meng', 'zhong', 'gan-yang-zhi-yin'],
  },
};

export const BUILTIN_RULEPACKS: readonly RulePack[] = [DAQUAN_STANDARD, JIANJI_DIRECT];

/** 口径参数指纹：排除 id / version / label / sources 等非计算语义字段。 */
export function rulePackParamsHash(pack: RulePack): string {
  const { id: _id, version: _version, label: _label, sources: _sources, ...params } = pack;
  return sha256Hex(canonicalize(params));
}

const clonePack = (p: RulePack): RulePack => ({
  ...p,
  sheHai: { ...p.sheHai, tieBreak: [...p.sheHai.tieBreak] },
  sources: { ...p.sources },
});

/**
 * 修改口径时重新派生 version：同一 id 下不同参数必须对应不同版本，
 * 避免「id v1.2.0」在审计中对应多组参数。参数回到预设时恢复预设版本。
 */
export function deriveRulePack(pack: RulePack, patch: Partial<RulePack>): RulePack {
  const builtin = BUILTIN_RULEPACKS.find((p) => p.id === pack.id);
  const base = builtin ?? pack;
  const next: RulePack = {
    ...pack,
    ...patch,
    sheHai: patch.sheHai ? { ...pack.sheHai, ...patch.sheHai } : { ...pack.sheHai },
    sources: patch.sources ? { ...pack.sources, ...patch.sources } : { ...pack.sources },
  };
  if (builtin && rulePackParamsHash(next) === rulePackParamsHash(builtin)) return clonePack(builtin);
  const shortHash = rulePackParamsHash(next).slice(0, 8);
  const baseVersion = base.version.split('+p')[0] ?? base.version;
  return {
    ...next,
    version: `${baseVersion}+p${shortHash}`,
    label: `${base.label}（自定义 p${shortHash}）`,
  };
}
