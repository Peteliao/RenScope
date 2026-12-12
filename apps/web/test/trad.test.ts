import { describe, expect, it } from 'vitest';
import { hantFromLanguages, toTrad } from '../src/lib/trad.js';

describe('简→繁转换', () => {
  it('常用界面词', () => {
    expect(toTrad('宗门与课体')).toBe('宗門與課體');
    expect(toTrad('参考批语')).toBe('參考批語');
    expect(toTrad('推演轨迹')).toBe('推演軌跡');
    expect(toTrad('导出长图')).toBe('導出長圖');
    expect(toTrad('数据')).toBe('數據');
  });

  it('六壬术语例外：干支、占、天后、游子', () => {
    expect(toTrad('天干')).toBe('天干');
    expect(toTrad('日干与干支')).toBe('日干與干支');
    expect(toTrad('占时')).toBe('占時');
    expect(toTrad('天后')).toBe('天后');
    expect(toTrad('游子')).toBe('遊子');
    expect(toTrad('斗讼')).toBe('鬥訟');
    expect(toTrad('冲克')).toBe('沖克');
    expect(toTrad('松动')).toBe('鬆動');
  });

  it('多形字词例外：复制/关系/历法/标签', () => {
    expect(toTrad('复制 Prompt')).toBe('複製 Prompt');
    expect(toTrad('关系')).toBe('關係');
    expect(toTrad('历法')).toBe('曆法');
    expect(toTrad('农历')).toBe('農曆');
    expect(toTrad('标签')).toBe('標籤');
    expect(toTrad('之后')).toBe('之後');
  });

  it('空串、英文、数字与标点保持原样', () => {
    expect(toTrad('')).toBe('');
    expect(toTrad('RenScope 1.2.0')).toBe('RenScope 1.2.0');
    expect(toTrad('（甲）→（乙）')).toBe('（甲）→（乙）');
  });

  it('转换幂等（繁体结果再转不变）', () => {
    for (const s of ['参考批语', '宗门与课体', '复制与关系', '历法占时']) {
      const once = toTrad(s);
      expect(toTrad(once)).toBe(once);
    }
  });
});

describe('繁体自动检测', () => {
  it('zh-TW/HK/MO/Hant → 繁体；zh-CN/SG、非中文 → 简体', () => {
    expect(hantFromLanguages(['zh-TW'])).toBe(true);
    expect(hantFromLanguages(['zh-HK'])).toBe(true);
    expect(hantFromLanguages(['zh-MO'])).toBe(true);
    expect(hantFromLanguages(['zh-Hant'])).toBe(true);
    expect(hantFromLanguages(['zh-CN'])).toBe(false);
    expect(hantFromLanguages(['zh-SG'])).toBe(false);
    expect(hantFromLanguages(['en-US'])).toBe(false);
    expect(hantFromLanguages([])).toBe(false);
    expect(hantFromLanguages(['en-US', 'zh-TW'])).toBe(true);
  });
});
