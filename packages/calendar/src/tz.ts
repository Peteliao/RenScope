/** 本地墙上时间（无时区语义，仅年月日时分秒） */
export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatterCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(tz, f);
  }
  return f;
}

/** 校验 IANA 时区名是否可用（非法名会由 Intl 抛 RangeError） */
export function isValidTimeZone(tz: string): boolean {
  try {
    formatter(tz);
    return true;
  } catch {
    return false;
  }
}

/** instantUTC 在指定时区的墙上时间 */
export function wallOf(instantUTC: number, tz: string): WallTime {
  const parts = formatter(tz).formatToParts(new Date(instantUTC));
  const get = (type: string): number => {
    const p = parts.find((x) => x.type === type);
    if (!p) throw new RangeError(`时区 ${tz} 缺少字段 ${type}`);
    return Number(p.value);
  };
  let hour = get('hour');
  if (hour === 24) hour = 0;
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour,
    minute: get('minute'),
    second: get('second'),
  };
}

/** 把毫秒瞬时按 UTC 字段拆出（真太阳时结果复用此时刻语义） */
export function utcFieldsOf(ms: number): WallTime {
  const d = new Date(ms);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

/** 该瞬时在 tz 处相对 UTC 的偏移（毫秒）。取自时区数据库，因此自动包含历史夏令时。 */
export function offsetMsAt(instantUTC: number, tz: string): number {
  const w = wallOf(instantUTC, tz);
  const wallMs = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  const wholeSecond = Math.floor(instantUTC / 1000) * 1000;
  return wallMs - wholeSecond;
}

/**
 * 本地墙上时间 → UTC 毫秒。迭代求逆，兼容夏令时（重复/跳空小时取其一并收敛）。
 * 禁止使用 new Date('YYYY-MM-DD HH:mm') 之类依赖实现时区的解析。
 */
export function wallToUTC(w: WallTime, tz: string): number {
  const wallMs = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  let guess = wallMs - offsetMsAt(wallMs, tz);
  for (let i = 0; i < 4; i++) {
    const next = wallMs - offsetMsAt(guess, tz);
    if (next === guess) break;
    guess = next;
  }
  return guess;
}

/** 偏移量格式化为 +08:00 / -05:00 */
export function offsetLabel(offsetMs: number): string {
  const sign = offsetMs < 0 ? '-' : '+';
  const totalMin = Math.round(Math.abs(offsetMs) / 60000);
  const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

export const pad2 = (n: number): string => String(n).padStart(2, '0');
