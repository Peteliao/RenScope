export type TianGan = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9; // 甲..癸
export type DiZhi = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11; // 子..亥
export type WuXing = '木' | '火' | '土' | '金' | '水';
export type YinYang = 1 | -1; // 1 阳, -1 阴
export type LiuQin = '父母' | '子孙' | '官鬼' | '妻财' | '兄弟';
export type WangXiang = '旺' | '相' | '休' | '囚' | '死';

export type TianJiangName =
  | '贵人'
  | '螣蛇'
  | '朱雀'
  | '六合'
  | '勾陈'
  | '青龙'
  | '天空'
  | '白虎'
  | '太常'
  | '玄武'
  | '太阴'
  | '天后';

export interface GanZhi {
  gan: TianGan;
  zhi: DiZhi;
}

export interface NianMingInput {
  gender?: 'male' | 'female';
  birthYear?: number;
  /** 虚岁；与 gender 一起用于推算行年（§5.4.4） */
  nominalAge?: number;
  benMing?: DiZhi;
  xingNian?: GanZhi;
}

export type InputMode = 'now' | 'manual-instant' | 'number' | 'manual-ganzhi';

export interface PanInput {
  mode: InputMode;
  instantUTC?: number;
  tz?: string;
  lng?: number;
  lat?: number;
  numbers?: number[];
  core: {
    dayGZ: GanZhi;
    /** 月将（按中气） */
    yueJiang: DiZhi;
    /** 占时地支 */
    hourBranch: DiZhi;
    isDay: boolean;
    /** 月建（按节令），用于旺相休囚与月煞 */
    yueJian?: DiZhi;
    /**
     * 年干支（按立春换年）。
     * 由 CalendarPort 在 now / manual-instant / number 模式下填入；
     * manual-ganzhi 模式可选填，缺省则略过岁煞族并在 shenSha.skipped 中注明。
     */
    yearGZ?: GanZhi;
    nianMing?: NianMingInput;
  };
}

export interface RulePack {
  id: string;
  version: string;
  label: string;
  yueJiangSwitch: 'zhongqi-instant' | 'zhongqi-day-start';
  zishiDay: '23:00' | '00:00';
  solarTime: 'clock' | 'true-solar';
  dayNight: 'branch' | 'sun-altitude';
  guiRen: 'jia-wu-geng-niu-yang' | 'jia-yang-wu-geng-niu';
  /** 'allow-chen-xu'：主流照排，贵人临辰戌论「怀怒/入狱」；'chong-wei-shen'：《六壬大全》异说「以冲为神」 */
  guiRenChenXu: 'allow-chen-xu' | 'chong-wei-shen';
  sheHai: {
    /** 'victim-only': 无论贼克一律计受克；'matched-dir': 贼计受克，克计去克 */
    countMode: 'victim-only' | 'matched-dir';
    includeJiGong: boolean;
    includeStartPalace: boolean;
    includeEndPalace: boolean;
    tieBreak: ('depth' | 'meng' | 'zhong' | 'gan-yang-zhi-yin')[];
  };
  baZhuanStep: 3 | 2;
  fanYinBaZhuan: 'ba-zhuan' | 'yi-ma';
  wangXiangMode: 'four-seasons' | 'siji-earth';
  numberCastBase: '1-based-zi';
  sources: {
    core: string;
    shenSha: string;
  };
}

export interface KeItem {
  index: 1 | 2 | 3 | 4;
  lowerKind: 'gan' | 'zhi';
  lowerGan?: TianGan;
  /** 物理查找宫位（课一为日干寄宫） */
  lowerZhi: DiZhi;
  upperZhi: DiZhi;
  /** ze=下克上(贼), ke=上克下(克) */
  relation: 'ze' | 'ke' | 'none';
  isDuplicateOf?: 1 | 2 | 3;
}

export interface ChuanItem {
  order: 1 | 2 | 3;
  zhi: DiZhi;
  dunGan: TianGan | null;
  isKong: boolean;
  tianJiang: TianJiangName;
  wuXing: WuXing;
  liuQin: LiuQin;
  wangXiang: WangXiang | null;
}

export interface GongWei {
  diZhi: DiZhi;
  tianZhi: DiZhi;
  tianJiang: TianJiangName;
  dunGan: TianGan | null;
  isKong: boolean;
  changSheng: string;
  shenSha: string[];
}

export interface TraceStep {
  rule: string;
  matched: boolean;
  reason: string;
  candidates?: DiZhi[];
}

/** 神煞族：岁煞（年支）、干煞（日干）、支煞（日支）、月煞（节令月建） */
export type ShenShaFamily = 'year' | 'gan' | 'zhi' | 'month';

export interface ShenShaPalace {
  diZhi: DiZhi;
  /** 该宫所落神煞名（顺序稳定：年 → 干 → 支 → 月） */
  names: string[];
}

export interface ShenShaSummary {
  /** 12 宫（子..亥）所落神煞名 */
  palaces: ShenShaPalace[];
  /** 各族命中数 */
  counts: { year: number; gan: number; zhi: number; month: number };
  /** 未计算的族及原因 */
  skipped: string[];
}

export interface PanResult {
  tianPanOffset: number;
  isFuYin: boolean;
  isFanYin: boolean;
  xunShouZhi: DiZhi;
  kongWang: [DiZhi, DiZhi];
  guiRenZhi: DiZhi;
  isJiangClockwise: boolean;
  /** 固定按子(0)..亥(11)地盘顺序排列的 12 宫 */
  gongWei: GongWei[];
  siKe: [KeItem, KeItem, KeItem, KeItem];
  sanChuan: [ChuanItem, ChuanItem, ChuanItem];
  zongMen: string;
  /** 九宗门 + 扩展课体（识别结果，顺序稳定） */
  keTi: string[];
  /** 神煞落宫汇总 */
  shenSha?: ShenShaSummary;
  nianMing?: { benMing?: DiZhi; xingNian?: GanZhi };
}

export interface Pan {
  schema: 'pan/1';
  input: PanInput;
  rulepack: Pick<RulePack, 'id' | 'version'> & {
    params: RulePack;
    /** 口径参数指纹；自定义口径随盘记录，供审计追溯（旧导出可缺省） */
    paramsHash?: string;
  };
  result: PanResult;
  trace: TraceStep[];
  /** sha256(canonical({ schema, input, rulepack, result })) */
  hash: string;
}

export interface CaseRecord {
  id: string;
  panId: string;
  panHash: string;
  createdAt: number;
  updatedAt: number;
  question: string;
  tags: string[];
  notes: string;
  feedback?: 'accurate' | 'partial' | 'miss' | 'pending';
}
