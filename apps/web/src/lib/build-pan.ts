import {
  compute,
  type DiZhi,
  type GanZhi,
  type NianMingInput,
  type Pan,
  type PanInput,
  type RulePack,
} from '@daliuren/core';
import {
  createCalendarPort,
  resolveByNumber,
  toPanCore,
  type CalendarGeo,
  type CalendarResolution,
} from '@daliuren/calendar';
import { GAN_ZHI_60, WALL_ISO_RE } from './ui-state.js';
import type { UiState } from './ui-state.js';

export const port = createCalendarPort();

export interface BuildResult {
  pan?: Pan;
  resolution?: CalendarResolution;
  error?: string;
}

function parseNumbers(text: string): number[] {
  const parts = text.split(/[\s,，、;；]+/).filter(Boolean);
  if (parts.length === 0) throw new RangeError('请输入至少一个报数（正整数）');
  return parts.map((p) => {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 1) throw new RangeError(`报数必须为正整数：${p}`);
    return n;
  });
}

function geoOf(state: UiState): CalendarGeo | undefined {
  const geo: CalendarGeo = {};
  if (state.lng.trim() !== '') {
    const lng = Number(state.lng);
    if (!Number.isFinite(lng)) throw new RangeError('经度必须是数值（东经正、西经负）');
    geo.lng = lng;
  }
  if (state.lat.trim() !== '') {
    const lat = Number(state.lat);
    if (!Number.isFinite(lat)) throw new RangeError('纬度必须是数值（北纬正、南纬负）');
    geo.lat = lat;
  }
  return geo.lng === undefined && geo.lat === undefined ? undefined : geo;
}

function nianMingOf(state: UiState): NianMingInput | undefined {
  const age = Number(state.nominalAge);
  if (state.gender === 'none' || state.nominalAge.trim() === '' || !Number.isInteger(age) || age < 1) {
    return undefined;
  }
  return { gender: state.gender, nominalAge: age };
}

export function buildPan(state: UiState, nowMs: number): BuildResult {
  const pack: RulePack = state.rulepack;
  try {
    const geo = geoOf(state);
    const nianMing = nianMingOf(state);

    if (state.mode === 'manual-ganzhi') {
      const dayGZ = GAN_ZHI_60[state.gzIndex];
      if (!dayGZ) throw new RangeError('日干支序号越界');
      const hasGan = state.manualYearGan >= 0;
      const hasZhi = state.manualYearZhi >= 0;
      if (hasGan !== hasZhi) throw new RangeError('年干支必须成对填写');
      if (
        hasGan &&
        hasZhi &&
        (state.manualYearGan % 2 !== state.manualYearZhi % 2 ||
          !GAN_ZHI_60.some((g) => g.gan === state.manualYearGan && g.zhi === state.manualYearZhi))
      ) {
        throw new RangeError('年干支不在六十甲子中（干支阴阳必须相配），请重新选择');
      }
      const core: PanInput['core'] = {
        dayGZ,
        yueJiang: state.manualYueJiang,
        hourBranch: state.manualHour,
        isDay: state.manualIsDay,
        ...(state.manualYueJian >= 0 ? { yueJian: state.manualYueJian as DiZhi } : {}),
        ...(state.manualYearGan >= 0 && state.manualYearZhi >= 0
          ? {
              yearGZ: {
                gan: state.manualYearGan as PanInput['core']['dayGZ']['gan'],
                zhi: state.manualYearZhi as DiZhi,
              },
            }
          : {}),
        ...(nianMing ? { nianMing } : {}),
      };
      return { pan: compute({ mode: 'manual-ganzhi', core }, pack) };
    }

    let instant = nowMs;
    if (state.mode === 'manual-instant') {
      const m = WALL_ISO_RE.exec(state.wall);
      if (!m) throw new RangeError('请输入完整的指定时刻（YYYY-MM-DDTHH:mm）');
      const year = Number(m[1]);
      if (year < port.minYear || year > port.maxYear) {
        throw new RangeError(`年份 ${year} 超出历法支持范围 ${port.minYear}–${port.maxYear}`);
      }
      instant = port.localToUTC(
        {
          year,
          month: Number(m[2]),
          day: Number(m[3]),
          hour: Number(m[4]),
          minute: Number(m[5]),
          second: Number(m[6] ?? 0),
        },
        state.tz,
      );
    }

    let resolution: CalendarResolution;
    let input: PanInput;
    if (state.mode === 'number') {
      const numbers = parseNumbers(state.numbersText);
      resolution = resolveByNumber(port, instant, state.tz, pack, numbers, {
        ...(state.isDayOverride === 'auto' ? {} : { isDayOverride: state.isDayOverride === 'day' }),
        ...(geo ? { geo } : {}),
      });
      input = {
        mode: 'number',
        instantUTC: instant,
        tz: state.tz,
        ...(geo?.lng !== undefined ? { lng: geo.lng } : {}),
        ...(geo?.lat !== undefined ? { lat: geo.lat } : {}),
        numbers,
        core: { ...toPanCore(resolution), ...(nianMing ? { nianMing } : {}) },
      };
    } else {
      resolution = port.resolveInstant(instant, state.tz, pack, geo);
      input = {
        mode: state.mode,
        instantUTC: instant,
        tz: state.tz,
        ...(geo?.lng !== undefined ? { lng: geo.lng } : {}),
        ...(geo?.lat !== undefined ? { lat: geo.lat } : {}),
        core: { ...toPanCore(resolution), ...(nianMing ? { nianMing } : {}) },
      };
    }
    return { pan: compute(input, pack), resolution };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}
