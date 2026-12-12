/** 导入零信任校验：白名单逐字段检验、剥离未知字段、上限约束、hash 重算（与 core 完全一致）。 */

import { canonicalize, compute, rulePackParamsHash, sha256Hex } from '@daliuren/core';
import type {
  CaseRecord,
  ChuanItem,
  DiZhi,
  GanZhi,
  GongWei,
  KeItem,
  Pan,
  PanInput,
  PanResult,
  RulePack,
  ShenShaSummary,
  TianGan,
  TraceStep,
} from '@daliuren/core';

export const IMPORT_LIMITS = {
  fileChars: 8 * 1024 * 1024,
  maxPans: 2000,
  maxCases: 2000,
  question: 2000,
  notes: 20000,
  tags: 32,
  tagLen: 64,
  tzLen: 64,
  shortText: 2000,
  traceSteps: 200,
  shenShaLen: 40,
  keTiLen: 40,
  keTiCount: 64,
  gongWeiShenShaCount: 48,
  shenShaPalaceCount: 48,
} as const;

export class SchemaError extends Error {
  readonly path: string;
  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = 'SchemaError';
    this.path = path;
  }
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function reqObj(v: unknown, path: string): Obj {
  if (!isObj(v)) throw new SchemaError(path, '应为对象');
  return v;
}

function reqStr(v: unknown, path: string, max: number): string {
  if (typeof v !== 'string') throw new SchemaError(path, '应为字符串');
  if (v.length > max) throw new SchemaError(path, `长度超过上限 ${max}`);
  return v;
}

function optStr(v: unknown, path: string, max: number): string | undefined {
  return v === undefined ? undefined : reqStr(v, path, max);
}

function reqBool(v: unknown, path: string): boolean {
  if (typeof v !== 'boolean') throw new SchemaError(path, '应为布尔值');
  return v;
}

function reqInt(v: unknown, path: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) throw new SchemaError(path, '应为整数');
  if (v < min || v > max) throw new SchemaError(path, `超出范围 ${min}–${max}`);
  return v;
}

function optInt(v: unknown, path: string, min: number, max: number): number | undefined {
  return v === undefined ? undefined : reqInt(v, path, min, max);
}

function reqZhi(v: unknown, path: string): DiZhi {
  return reqInt(v, path, 0, 11) as DiZhi;
}

function reqGan(v: unknown, path: string): TianGan {
  return reqInt(v, path, 0, 9) as TianGan;
}

function reqArr(v: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(v)) throw new SchemaError(path, '应为数组');
  if (v.length > max) throw new SchemaError(path, `元素数超过上限 ${max}`);
  return v;
}

function reqEnum<T extends string>(v: unknown, path: string, values: readonly T[]): T {
  if (typeof v !== 'string' || !values.includes(v as T)) {
    throw new SchemaError(path, `应为 ${values.join('|')}`);
  }
  return v as T;
}

const TIAN_JIANG = [
  '贵人', '螣蛇', '朱雀', '六合', '勾陈', '青龙',
  '天空', '白虎', '太常', '玄武', '太阴', '天后',
] as const;
const WU_XING = ['木', '火', '土', '金', '水'] as const;
const LIU_QIN = ['父母', '子孙', '官鬼', '妻财', '兄弟'] as const;
const WANG_XIANG = ['旺', '相', '休', '囚', '死'] as const;
const INPUT_MODES = ['now', 'manual-instant', 'number', 'manual-ganzhi'] as const;
const FEEDBACK = ['accurate', 'partial', 'miss', 'pending'] as const;
const KE_RELATION = ['ze', 'ke', 'none'] as const;
const LOWER_KIND = ['gan', 'zhi'] as const;
const YUE_JIANG_SWITCH = ['zhongqi-instant', 'zhongqi-day-start'] as const;
const ZISHI_DAY = ['23:00', '00:00'] as const;
const SOLAR_TIME = ['clock', 'true-solar'] as const;
const DAY_NIGHT = ['branch', 'sun-altitude'] as const;
const GUI_REN = ['jia-wu-geng-niu-yang', 'jia-yang-wu-geng-niu'] as const;
const GUI_REN_CHEN_XU = ['allow-chen-xu', 'chong-wei-shen'] as const;
const SHE_HAI_MODE = ['victim-only', 'matched-dir'] as const;
const TIE_BREAK = ['depth', 'meng', 'zhong', 'gan-yang-zhi-yin'] as const;
const FAN_YIN_BA_ZHUAN = ['ba-zhuan', 'yi-ma'] as const;
const WANG_XIANG_MODE = ['four-seasons', 'siji-earth'] as const;
const NUMBER_CAST_BASE = ['1-based-zi'] as const;

const HEX64 = /^[0-9a-f]{64}$/;

export interface StoredPan {
  hash: string;
  savedAt: number;
  pan: Pan;
  /** 用户显式确认后导入的 hash 校验失败快照，只读标记 */
  tampered?: boolean;
  /** 盘面语义与本程序重算结果是否一致；不一致仅标注，不拒绝导入 */
  semantics?: 'verified' | 'unverified';
}

export interface StoredCase extends CaseRecord {
  tampered?: boolean;
}

export interface TamperedItem {
  hash: string;
  stored: string;
  recomputed: string;
}

export interface ParsedImport {
  pans: StoredPan[];
  cases: StoredCase[];
  tampered: TamperedItem[];
}

function sanitizeGanZhi(v: unknown, path: string): GanZhi {
  const o = reqObj(v, path);
  return { gan: reqGan(o['gan'], `${path}.gan`), zhi: reqZhi(o['zhi'], `${path}.zhi`) };
}

function sanitizeNianMingInput(v: unknown, path: string): NonNullable<PanInput['core']['nianMing']> {
  const o = reqObj(v, path);
  const out: NonNullable<PanInput['core']['nianMing']> = {};
  if (o['gender'] !== undefined) out.gender = reqEnum(o['gender'], `${path}.gender`, ['male', 'female'] as const);
  const birthYear = optInt(o['birthYear'], `${path}.birthYear`, 1000, 3000);
  if (birthYear !== undefined) out.birthYear = birthYear;
  const nominalAge = optInt(o['nominalAge'], `${path}.nominalAge`, 1, 150);
  if (nominalAge !== undefined) out.nominalAge = nominalAge;
  if (o['benMing'] !== undefined) out.benMing = reqZhi(o['benMing'], `${path}.benMing`);
  if (o['xingNian'] !== undefined) out.xingNian = sanitizeGanZhi(o['xingNian'], `${path}.xingNian`);
  return out;
}

function sanitizeInput(v: unknown, path: string): PanInput {
  const o = reqObj(v, path);
  const core = reqObj(o['core'], `${path}.core`);
  const input: PanInput = {
    mode: reqEnum(o['mode'], `${path}.mode`, INPUT_MODES),
    core: {
      dayGZ: sanitizeGanZhi(core['dayGZ'], `${path}.core.dayGZ`),
      yueJiang: reqZhi(core['yueJiang'], `${path}.core.yueJiang`),
      hourBranch: reqZhi(core['hourBranch'], `${path}.core.hourBranch`),
      isDay: reqBool(core['isDay'], `${path}.core.isDay`),
    },
  };
  const instantUTC = o['instantUTC'] === undefined ? undefined : reqInt(o['instantUTC'], `${path}.instantUTC`, 0, 8.64e15);
  if (instantUTC !== undefined) input.instantUTC = instantUTC;
  const tz = optStr(o['tz'], `${path}.tz`, IMPORT_LIMITS.tzLen);
  if (tz !== undefined) input.tz = tz;
  if (o['lng'] !== undefined) {
    const lng = o['lng'];
    if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new SchemaError(`${path}.lng`, '应为 -180–180 的数值');
    }
    input.lng = lng;
  }
  if (o['lat'] !== undefined) {
    const lat = o['lat'];
    if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new SchemaError(`${path}.lat`, '应为 -90–90 的数值');
    }
    input.lat = lat;
  }
  if (o['numbers'] !== undefined) {
    const arr = reqArr(o['numbers'], `${path}.numbers`, 20);
    input.numbers = arr.map((n, i) => reqInt(n, `${path}.numbers[${i}]`, 1, 1_000_000_000));
  }
  if (core['yueJian'] !== undefined) input.core.yueJian = reqZhi(core['yueJian'], `${path}.core.yueJian`);
  if (core['yearGZ'] !== undefined) {
    const yearGZ = sanitizeGanZhi(core['yearGZ'], `${path}.core.yearGZ`);
    if (yearGZ.gan % 2 !== yearGZ.zhi % 2) {
      throw new SchemaError(`${path}.core.yearGZ`, '年干支不在六十甲子中（干支阴阳不相配）');
    }
    input.core.yearGZ = yearGZ;
  }
  if (core['nianMing'] !== undefined) {
    input.core.nianMing = sanitizeNianMingInput(core['nianMing'], `${path}.core.nianMing`);
  }
  return input;
}

function sanitizeSheHai(v: unknown, path: string): RulePack['sheHai'] {
  const o = reqObj(v, path);
  const tieBreakRaw = reqArr(o['tieBreak'], `${path}.tieBreak`, 4);
  const tieBreak = tieBreakRaw.map((t, i) => reqEnum(t, `${path}.tieBreak[${i}]`, TIE_BREAK));
  return {
    countMode: reqEnum(o['countMode'], `${path}.countMode`, SHE_HAI_MODE),
    includeJiGong: reqBool(o['includeJiGong'], `${path}.includeJiGong`),
    includeStartPalace: reqBool(o['includeStartPalace'], `${path}.includeStartPalace`),
    includeEndPalace: reqBool(o['includeEndPalace'], `${path}.includeEndPalace`),
    tieBreak,
  };
}

function sanitizeRulepack(v: unknown, path: string): Pan['rulepack'] {
  const o = reqObj(v, path);
  const params = reqObj(o['params'], `${path}.params`);
  const sources = reqObj(params['sources'], `${path}.params.sources`);
  const rulepack: Pan['rulepack'] = {
    id: reqStr(o['id'], `${path}.id`, 80),
    version: reqStr(o['version'], `${path}.version`, 40),
    params: {
      id: reqStr(params['id'], `${path}.params.id`, 80),
      version: reqStr(params['version'], `${path}.params.version`, 40),
      label: reqStr(params['label'], `${path}.params.label`, 120),
      yueJiangSwitch: reqEnum(params['yueJiangSwitch'], `${path}.params.yueJiangSwitch`, YUE_JIANG_SWITCH),
      zishiDay: reqEnum(params['zishiDay'], `${path}.params.zishiDay`, ZISHI_DAY),
      solarTime: reqEnum(params['solarTime'], `${path}.params.solarTime`, SOLAR_TIME),
      dayNight: reqEnum(params['dayNight'], `${path}.params.dayNight`, DAY_NIGHT),
      guiRen: reqEnum(params['guiRen'], `${path}.params.guiRen`, GUI_REN),
      guiRenChenXu: reqEnum(params['guiRenChenXu'], `${path}.params.guiRenChenXu`, GUI_REN_CHEN_XU),
      sheHai: sanitizeSheHai(params['sheHai'], `${path}.params.sheHai`),
      baZhuanStep: reqInt(params['baZhuanStep'], `${path}.params.baZhuanStep`, 2, 3) as 2 | 3,
      fanYinBaZhuan: reqEnum(params['fanYinBaZhuan'], `${path}.params.fanYinBaZhuan`, FAN_YIN_BA_ZHUAN),
      wangXiangMode: reqEnum(params['wangXiangMode'], `${path}.params.wangXiangMode`, WANG_XIANG_MODE),
      numberCastBase: reqEnum(params['numberCastBase'], `${path}.params.numberCastBase`, NUMBER_CAST_BASE),
      sources: {
        core: reqStr(sources['core'], `${path}.params.sources.core`, 200),
        shenSha: reqStr(sources['shenSha'], `${path}.params.sources.shenSha`, 200),
      },
    },
  };
  if (rulepack.id !== rulepack.params.id || rulepack.version !== rulepack.params.version) {
    throw new SchemaError(path, '外层 id/version 与参数快照不一致');
  }
  if (o['paramsHash'] !== undefined) {
    const recorded = reqStr(o['paramsHash'], `${path}.paramsHash`, 64);
    if (!HEX64.test(recorded)) throw new SchemaError(`${path}.paramsHash`, '应为 64 位小写十六进制');
    if (recorded !== rulePackParamsHash(rulepack.params)) {
      throw new SchemaError(`${path}.paramsHash`, '口径参数指纹与参数快照不一致');
    }
    rulepack.paramsHash = recorded;
  }
  return rulepack;
}

function sanitizeGongWei(v: unknown, path: string): GongWei {
  const o = reqObj(v, path);
  const shenSha = reqArr(o['shenSha'], `${path}.shenSha`, IMPORT_LIMITS.gongWeiShenShaCount).map(
    (s, i) => reqStr(s, `${path}.shenSha[${i}]`, IMPORT_LIMITS.shenShaLen),
  );
  return {
    diZhi: reqZhi(o['diZhi'], `${path}.diZhi`),
    tianZhi: reqZhi(o['tianZhi'], `${path}.tianZhi`),
    tianJiang: reqEnum(o['tianJiang'], `${path}.tianJiang`, TIAN_JIANG),
    dunGan: o['dunGan'] === null ? null : reqGan(o['dunGan'], `${path}.dunGan`),
    isKong: reqBool(o['isKong'], `${path}.isKong`),
    changSheng: reqStr(o['changSheng'], `${path}.changSheng`, 20),
    shenSha,
  };
}

function sanitizeKeItem(v: unknown, path: string): KeItem {
  const o = reqObj(v, path);
  const item: KeItem = {
    index: reqInt(o['index'], `${path}.index`, 1, 4) as KeItem['index'],
    lowerKind: reqEnum(o['lowerKind'], `${path}.lowerKind`, LOWER_KIND),
    lowerZhi: reqZhi(o['lowerZhi'], `${path}.lowerZhi`),
    upperZhi: reqZhi(o['upperZhi'], `${path}.upperZhi`),
    relation: reqEnum(o['relation'], `${path}.relation`, KE_RELATION),
  };
  if (o['lowerGan'] !== undefined) item.lowerGan = reqGan(o['lowerGan'], `${path}.lowerGan`);
  if (o['isDuplicateOf'] !== undefined) {
    item.isDuplicateOf = reqInt(o['isDuplicateOf'], `${path}.isDuplicateOf`, 1, 3) as KeItem['isDuplicateOf'];
  }
  return item;
}

function sanitizeChuanItem(v: unknown, path: string): ChuanItem {
  const o = reqObj(v, path);
  return {
    order: reqInt(o['order'], `${path}.order`, 1, 3) as ChuanItem['order'],
    zhi: reqZhi(o['zhi'], `${path}.zhi`),
    dunGan: o['dunGan'] === null ? null : reqGan(o['dunGan'], `${path}.dunGan`),
    isKong: reqBool(o['isKong'], `${path}.isKong`),
    tianJiang: reqEnum(o['tianJiang'], `${path}.tianJiang`, TIAN_JIANG),
    wuXing: reqEnum(o['wuXing'], `${path}.wuXing`, WU_XING),
    liuQin: reqEnum(o['liuQin'], `${path}.liuQin`, LIU_QIN),
    wangXiang: o['wangXiang'] === null ? null : reqEnum(o['wangXiang'], `${path}.wangXiang`, WANG_XIANG),
  };
}

function sanitizeResult(v: unknown, path: string): PanResult {
  const o = reqObj(v, path);
  const gongWeiRaw = reqArr(o['gongWei'], `${path}.gongWei`, 12);
  if (gongWeiRaw.length !== 12) throw new SchemaError(`${path}.gongWei`, '必须为 12 宫');
  const siKeRaw = reqArr(o['siKe'], `${path}.siKe`, 4);
  if (siKeRaw.length !== 4) throw new SchemaError(`${path}.siKe`, '必须为 4 课');
  const sanChuanRaw = reqArr(o['sanChuan'], `${path}.sanChuan`, 3);
  if (sanChuanRaw.length !== 3) throw new SchemaError(`${path}.sanChuan`, '必须为 3 传');
  const kongWangRaw = reqArr(o['kongWang'], `${path}.kongWang`, 2);
  if (kongWangRaw.length !== 2) throw new SchemaError(`${path}.kongWang`, '必须为 2 支');
  const keTi = reqArr(o['keTi'], `${path}.keTi`, IMPORT_LIMITS.keTiCount).map((t, i) =>
    reqStr(t, `${path}.keTi[${i}]`, IMPORT_LIMITS.keTiLen),
  );
  const result: PanResult = {
    tianPanOffset: reqInt(o['tianPanOffset'], `${path}.tianPanOffset`, 0, 11),
    isFuYin: reqBool(o['isFuYin'], `${path}.isFuYin`),
    isFanYin: reqBool(o['isFanYin'], `${path}.isFanYin`),
    xunShouZhi: reqZhi(o['xunShouZhi'], `${path}.xunShouZhi`),
    kongWang: [
      reqZhi(kongWangRaw[0], `${path}.kongWang[0]`),
      reqZhi(kongWangRaw[1], `${path}.kongWang[1]`),
    ],
    guiRenZhi: reqZhi(o['guiRenZhi'], `${path}.guiRenZhi`),
    isJiangClockwise: reqBool(o['isJiangClockwise'], `${path}.isJiangClockwise`),
    gongWei: gongWeiRaw.map((g, i) => sanitizeGongWei(g, `${path}.gongWei[${i}]`)),
    siKe: siKeRaw.map((k, i) => sanitizeKeItem(k, `${path}.siKe[${i}]`)) as PanResult['siKe'],
    sanChuan: sanChuanRaw.map((c, i) => sanitizeChuanItem(c, `${path}.sanChuan[${i}]`)) as PanResult['sanChuan'],
    zongMen: reqStr(o['zongMen'], `${path}.zongMen`, 100),
    keTi,
  };
  if (o['shenSha'] !== undefined) {
    result.shenSha = sanitizeShenSha(o['shenSha'], `${path}.shenSha`);
  }
  if (o['nianMing'] !== undefined) {
    const nm = reqObj(o['nianMing'], `${path}.nianMing`);
    const out: NonNullable<PanResult['nianMing']> = {};
    if (nm['benMing'] !== undefined) out.benMing = reqZhi(nm['benMing'], `${path}.nianMing.benMing`);
    if (nm['xingNian'] !== undefined) out.xingNian = sanitizeGanZhi(nm['xingNian'], `${path}.nianMing.xingNian`);
    result.nianMing = out;
  }
  const seen = new Set<number>();
  for (const [i, g] of result.gongWei.entries()) {
    if (seen.has(g.diZhi)) throw new SchemaError(`${path}.gongWei[${i}].diZhi`, '地盘宫重复');
    seen.add(g.diZhi);
  }
  return result;
}

function sanitizeShenSha(v: unknown, path: string): ShenShaSummary {
  const o = reqObj(v, path);
  const palacesRaw = reqArr(o['palaces'], `${path}.palaces`, 12);
  if (palacesRaw.length !== 12) throw new SchemaError(`${path}.palaces`, '必须为 12 宫');
  const countsRaw = reqObj(o['counts'], `${path}.counts`);
  const skipped = reqArr(o['skipped'], `${path}.skipped`, 8).map((s, i) =>
    reqStr(s, `${path}.skipped[${i}]`, IMPORT_LIMITS.shortText),
  );
  const seen = new Set<number>();
  const palaces = palacesRaw.map((p, i) => {
    const po = reqObj(p, `${path}.palaces[${i}]`);
    const diZhi = reqZhi(po['diZhi'], `${path}.palaces[${i}].diZhi`);
    if (seen.has(diZhi)) throw new SchemaError(`${path}.palaces[${i}].diZhi`, '地盘宫重复');
    seen.add(diZhi);
    const names = reqArr(po['names'], `${path}.palaces[${i}].names`, IMPORT_LIMITS.shenShaPalaceCount).map(
      (s, j) => reqStr(s, `${path}.palaces[${i}].names[${j}]`, IMPORT_LIMITS.shenShaLen),
    );
    return { diZhi, names };
  });
  return {
    palaces,
    counts: {
      year: reqInt(countsRaw['year'], `${path}.counts.year`, 0, 999),
      gan: reqInt(countsRaw['gan'], `${path}.counts.gan`, 0, 999),
      zhi: reqInt(countsRaw['zhi'], `${path}.counts.zhi`, 0, 999),
      month: reqInt(countsRaw['month'], `${path}.counts.month`, 0, 999),
    },
    skipped,
  };
}

function sanitizeTrace(v: unknown, path: string): TraceStep[] {
  const arr = reqArr(v, path, IMPORT_LIMITS.traceSteps);
  return arr.map((s, i) => {
    const o = reqObj(s, `${path}[${i}]`);
    const step: TraceStep = {
      rule: reqStr(o['rule'], `${path}[${i}].rule`, 120),
      matched: reqBool(o['matched'], `${path}[${i}].matched`),
      reason: reqStr(o['reason'], `${path}[${i}].reason`, IMPORT_LIMITS.shortText),
    };
    if (o['candidates'] !== undefined) {
      const c = reqArr(o['candidates'], `${path}[${i}].candidates`, 12);
      step.candidates = c.map((z, j) => reqZhi(z, `${path}[${i}].candidates[${j}]`));
    }
    return step;
  });
}

export function recomputePanHash(pan: Pick<Pan, 'schema' | 'input' | 'rulepack' | 'result'>): string {
  return sha256Hex(canonicalize({ schema: pan.schema, input: pan.input, rulepack: pan.rulepack, result: pan.result }));
}

/** 语义自检：按快照内输入与口径重算，比对结果（不比对 trace 文案版本差异）。 */
function semanticsMatch(pan: Pan): boolean {
  try {
    return canonicalize(compute(pan.input, pan.rulepack.params).result) === canonicalize(pan.result);
  } catch {
    return false;
  }
}

function sanitizePan(
  v: unknown,
  path: string,
): { pan: Pan; hashOk: boolean; recomputed: string; semanticsOk: boolean } {
  const o = reqObj(v, path);
  if (o['schema'] !== 'pan/1') throw new SchemaError(`${path}.schema`, '必须为 pan/1');
  const storedHash = reqStr(o['hash'], `${path}.hash`, 64);
  if (!HEX64.test(storedHash)) throw new SchemaError(`${path}.hash`, '应为 64 位小写十六进制');
  const input = sanitizeInput(o['input'], `${path}.input`);
  const rulepack = sanitizeRulepack(o['rulepack'], `${path}.rulepack`);
  const result = sanitizeResult(o['result'], `${path}.result`);
  const trace = sanitizeTrace(o['trace'], `${path}.trace`);
  const recomputed = recomputePanHash({ schema: 'pan/1', input, rulepack, result });
  const pan: Pan = { schema: 'pan/1', input, rulepack, result, trace, hash: storedHash };
  return {
    pan,
    hashOk: recomputed === storedHash,
    recomputed,
    semanticsOk: semanticsMatch(pan),
  };
}

function sanitizeStoredPan(v: unknown, path: string, nowFallback: number): { row: StoredPan; item?: TamperedItem } {
  const o = reqObj(v, path);
  const rowHash = reqStr(o['hash'], `${path}.hash`, 64);
  if (!HEX64.test(rowHash)) throw new SchemaError(`${path}.hash`, '应为 64 位小写十六进制');
  const { pan, hashOk, recomputed, semanticsOk } = sanitizePan(o['pan'], `${path}.pan`);
  if (pan.hash !== rowHash) throw new SchemaError(`${path}.hash`, '索引 hash 与快照 hash 不一致');
  const savedAt = o['savedAt'] === undefined ? nowFallback : reqInt(o['savedAt'], `${path}.savedAt`, 0, 8.64e15);
  const row: StoredPan = { hash: rowHash, savedAt, pan, semantics: semanticsOk ? 'verified' : 'unverified' };
  if (o['tampered'] === true) row.tampered = true;
  return hashOk ? { row } : { row, item: { hash: rowHash, stored: pan.hash, recomputed } };
}

export function sanitizeCaseRecord(v: unknown, path: string): StoredCase {
  const o = reqObj(v, path);
  const id = reqStr(o['id'], `${path}.id`, 64);
  if (id.length < 1) throw new SchemaError(`${path}.id`, '不能为空');
  const panId = reqStr(o['panId'], `${path}.panId`, 128);
  const panHash = reqStr(o['panHash'], `${path}.panHash`, 64);
  if (!HEX64.test(panHash)) throw new SchemaError(`${path}.panHash`, '应为 64 位小写十六进制');
  if (panId !== panHash) throw new SchemaError(`${path}.panId`, 'panId 必须等于 panHash');
  const tagsRaw = reqArr(o['tags'], `${path}.tags`, IMPORT_LIMITS.tags);
  const tags = tagsRaw.map((t, i) => {
    const s = reqStr(t, `${path}.tags[${i}]`, IMPORT_LIMITS.tagLen).trim();
    if (s === '') throw new SchemaError(`${path}.tags[${i}]`, '标签不能为空');
    return s;
  });
  const rec: StoredCase = {
    id,
    panId,
    panHash,
    createdAt: reqInt(o['createdAt'], `${path}.createdAt`, 0, 8.64e15),
    updatedAt: reqInt(o['updatedAt'], `${path}.updatedAt`, 0, 8.64e15),
    question: reqStr(o['question'], `${path}.question`, IMPORT_LIMITS.question),
    tags,
    notes: reqStr(o['notes'], `${path}.notes`, IMPORT_LIMITS.notes),
  };
  if (o['feedback'] !== undefined) rec.feedback = reqEnum(o['feedback'], `${path}.feedback`, FEEDBACK);
  if (o['tampered'] === true) rec.tampered = true;
  return rec;
}

/** 解析任意导入 JSON（整库 renscope-export/1、单盘 pan/1 包或裸 Pan），结构非法即抛错。 */
export function parseImportJson(raw: unknown, nowFallback = 0): ParsedImport {
  const pans: StoredPan[] = [];
  const cases: StoredCase[] = [];
  const tampered: TamperedItem[] = [];
  const pushPan = (row: StoredPan, item?: TamperedItem) => {
    pans.push(row);
    if (item) tampered.push(item);
  };

  if (isObj(raw) && raw['format'] === 'renscope-export/1') {
    const pansRaw = reqArr(raw['pans'], 'pans', IMPORT_LIMITS.maxPans);
    const casesRaw = reqArr(raw['cases'], 'cases', IMPORT_LIMITS.maxCases);
    for (const [i, p] of pansRaw.entries()) {
      const r = sanitizeStoredPan(p, `pans[${i}]`, nowFallback);
      pushPan(r.row, r.item);
    }
    for (const [i, c] of casesRaw.entries()) cases.push(sanitizeCaseRecord(c, `cases[${i}]`));
  } else if (isObj(raw) && raw['format'] === 'pan/1') {
    if (raw['pan'] === undefined) throw new SchemaError('pan', '缺少 pan');
    const r = sanitizeStoredPan(raw['pan'], 'pan', nowFallback);
    pushPan(r.row, r.item);
    if (raw['case'] !== undefined) cases.push(sanitizeCaseRecord(raw['case'], 'case'));
  } else if (isObj(raw) && raw['schema'] === 'pan/1') {
    const { pan, hashOk, recomputed, semanticsOk } = sanitizePan(raw, 'pan');
    const row: StoredPan = {
      hash: pan.hash,
      savedAt: nowFallback,
      pan,
      semantics: semanticsOk ? 'verified' : 'unverified',
    };
    pushPan(row, hashOk ? undefined : { hash: pan.hash, stored: pan.hash, recomputed });
  } else {
    throw new SchemaError('$', '无法识别的文件格式（应为 renscope-export/1 或 pan/1）');
  }

  const hashSet = new Set<string>();
  for (const [i, p] of pans.entries()) {
    if (hashSet.has(p.hash)) throw new SchemaError(`pans[${i}].hash`, '快照 hash 重复');
    hashSet.add(p.hash);
  }
  const caseIds = new Set<string>();
  for (const [i, c] of cases.entries()) {
    if (caseIds.has(c.id)) throw new SchemaError(`cases[${i}].id`, '记录 id 重复');
    caseIds.add(c.id);
    if (!hashSet.has(c.panHash)) throw new SchemaError(`cases[${i}].panHash`, '引用的快照不在导入文件中');
  }
  return { pans, cases, tampered };
}
