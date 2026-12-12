import type { PanInput } from '@daliuren/core';
import type { CalendarResolution } from './port.js';

export * from './port.js';
export * from './solar.js';
export * from './tz.js';
export * from './tyme-adapter.js';
export * from './number-cast.js';

/** CalendarResolution → compute() 所需的最小确定参数 */
export function toPanCore(res: CalendarResolution): PanInput['core'] {
  return {
    dayGZ: res.dayGZ,
    yueJiang: res.yueJiang,
    hourBranch: res.hourBranch,
    isDay: res.isDay,
    yueJian: res.yueJian,
    yearGZ: res.yearGZ,
  };
}
