import { utcFieldsOf } from './tz.js';

const DEG = Math.PI / 180;

const norm360 = (deg: number): number => ((deg % 360) + 360) % 360;

function dayOfYearUTC(ms: number): number {
  const d = new Date(ms);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.floor((ms - start) / 86_400_000) + 1;
}

/**
 * Spencer 1971 均时差（分钟）。gamma 为年角，N 为一年第几天，h 为 UTC 小时小数。
 * 误差 < 3 秒。正值为太阳时快于平太阳时。
 */
export function equationOfTimeMinutes(instantUTC: number): number {
  const d = new Date(instantUTC);
  const n = dayOfYearUTC(instantUTC);
  const h = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const gamma = ((2 * Math.PI) / 365) * (n - 1 + (h - 12) / 24);
  return (
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma))
  );
}

/**
 * 真太阳时毫秒：地方平太阳时（UTC + 经度修正）+ 均时差。
 * 返回值按「UTC 字段即真太阳时墙上时间」使用（不做任何时区/夏令时换算）。
 */
export function trueSolarMs(instantUTC: number, lng: number): number {
  const localMeanMs = instantUTC + (lng / 15) * 3_600_000;
  return localMeanMs + equationOfTimeMinutes(instantUTC) * 60_000;
}

export interface TrueSolarResolution {
  trueSolarMs: number;
  wall: ReturnType<typeof utcFieldsOf>;
  equationOfTimeMinutes: number;
  localMeanMs: number;
}

export function resolveTrueSolar(instantUTC: number, lng: number): TrueSolarResolution {
  const localMeanMs = instantUTC + (lng / 15) * 3_600_000;
  const eot = equationOfTimeMinutes(instantUTC);
  const ms = localMeanMs + eot * 60_000;
  return { trueSolarMs: ms, wall: utcFieldsOf(ms), equationOfTimeMinutes: eot, localMeanMs };
}

/**
 * 太阳地平高度角（度）。标准低精度太阳位置（NOAA 简化式，误差约 0.02°）。
 * 用于 dayNight === 'sun-altitude'：h >= -0.833°（含大气折射与日面半径）判昼。
 */
export function sunAltitudeDeg(instantUTC: number, lat: number, lng: number): number {
  const jd = instantUTC / 86_400_000 + 2_440_587.5;
  const n = jd - 2_451_545.0;
  const L = norm360(280.46 + 0.9856474 * n);
  const g = norm360(357.528 + 0.9856003 * n);
  const lambda = (L + 1.915 * Math.sin(g * DEG) + 0.02 * Math.sin(2 * g * DEG)) * DEG;
  const eps = (23.439 - 0.0000004 * n) * DEG;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const gmst = norm360(280.46061837 + 360.98564736629 * n);
  const hourAngle = norm360(gmst + lng - ra / DEG) * DEG;
  const phi = lat * DEG;
  const alt = Math.asin(
    Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hourAngle),
  );
  return alt / DEG;
}

export const SUN_ALTITUDE_DAY_THRESHOLD = -0.833;
