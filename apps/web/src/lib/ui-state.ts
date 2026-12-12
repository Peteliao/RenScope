import {
  DAQUAN_STANDARD,
  TIAN_GAN,
  DI_ZHI,
  type DiZhi,
  type GanZhi,
  type InputMode,
  type RulePack,
} from '@daliuren/core';

export type DayOverride = 'auto' | 'day' | 'night';

export interface UiState {
  mode: InputMode;
  tz: string;
  /** datetime-local 形式：YYYY-MM-DDTHH:mm */
  wall: string;
  numbersText: string;
  isDayOverride: DayOverride;
  gzIndex: number;
  manualYueJiang: DiZhi;
  manualHour: DiZhi;
  manualIsDay: boolean;
  /** 手动年干（可选，-1 = 不填；填则启用岁煞族） */
  manualYearGan: number;
  /** 手动年支（可选，-1 = 不填） */
  manualYearZhi: number;
  /** 手动月建（节令，可选，-1 = 不填；供月煞族使用） */
  manualYueJian: number;
  gender: 'male' | 'female' | 'none';
  nominalAge: string;
  lng: string;
  lat: string;
  rulepack: RulePack;
}

export const cloneRulePack = (p: RulePack): RulePack => ({
  ...p,
  sheHai: { ...p.sheHai, tieBreak: [...p.sheHai.tieBreak] },
  sources: { ...p.sources },
});

const pad2 = (n: number): string => String(n).padStart(2, '0');

function nowWallInShanghai(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}

export function createInitialState(): UiState {
  return {
    mode: 'now',
    tz: 'Asia/Shanghai',
    wall: nowWallInShanghai(),
    numbersText: '1',
    isDayOverride: 'auto',
    gzIndex: 0,
    manualYueJiang: 0,
    manualHour: 0,
    manualIsDay: true,
    manualYearGan: -1,
    manualYearZhi: -1,
    manualYueJian: -1,
    gender: 'none',
    nominalAge: '',
    lng: '',
    lat: '',
    rulepack: cloneRulePack(DAQUAN_STANDARD),
  };
}

export const GAN_ZHI_60: GanZhi[] = Array.from({ length: 60 }, (_, i) => ({
  gan: (i % 10) as GanZhi['gan'],
  zhi: (i % 12) as DiZhi,
}));

export const gzText = (g: { gan: number; zhi: number }): string =>
  `${TIAN_GAN[g.gan] ?? ''}${DI_ZHI[g.zhi] ?? ''}`;

export const WALL_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
export { pad2 };
