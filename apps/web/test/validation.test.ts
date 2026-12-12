import { describe, expect, it } from 'vitest';
import { DAQUAN_STANDARD, compute, type Pan } from '@daliuren/core';
import { buildPan } from '../src/lib/build-pan.js';
import { createInitialState } from '../src/lib/ui-state.js';
import {
  IMPORT_LIMITS,
  SchemaError,
  parseImportJson,
  recomputePanHash,
} from '../src/store/sanitize.js';

function makePan(dayZhi = 8): Pan {
  return compute(
    {
      mode: 'manual-ganzhi',
      core: {
        dayGZ: { gan: 6, zhi: dayZhi as Pan['input']['core']['dayGZ']['zhi'] },
        yueJiang: 2,
        hourBranch: 7,
        isDay: true,
        yueJian: 0,
      },
    },
    DAQUAN_STANDARD,
  );
}

function libraryOf(pan: Pan, caseCount = 1): unknown {
  const cases = Array.from({ length: caseCount }, (_, i) => ({
    id: `case-${i}`,
    panId: pan.hash,
    panHash: pan.hash,
    createdAt: 1000 + i,
    updatedAt: 2000 + i,
    question: `占问${i}`,
    tags: ['测试'],
    notes: '笔记',
    feedback: 'pending',
  }));
  return {
    format: 'renscope-export/1',
    exportedAt: 123,
    app: { name: 'RenScope', version: '0.1.0' },
    pans: [{ hash: pan.hash, savedAt: 123, pan }],
    cases,
  };
}

describe('导入白名单校验', () => {
  it('合法单盘与整库通过，hash 重算一致', () => {
    const pan = makePan();
    expect(recomputePanHash(pan)).toBe(pan.hash);

    const single = parseImportJson({ format: 'pan/1', exportedAt: 1, pan: { hash: pan.hash, savedAt: 1, pan } });
    expect(single.pans).toHaveLength(1);
    expect(single.tampered).toHaveLength(0);
    expect(single.pans[0]!.pan.hash).toBe(pan.hash);

    const bare = parseImportJson(pan);
    expect(bare.pans).toHaveLength(1);
    expect(bare.tampered).toHaveLength(0);

    const lib = parseImportJson(libraryOf(pan, 3));
    expect(lib.pans).toHaveLength(1);
    expect(lib.cases).toHaveLength(3);
  });

  it('结构篡改（改天盘支）→ 结构合法但 hash 校验失败', () => {
    const pan = makePan();
    const cloned = structuredClone(pan);
    cloned.result.gongWei[0]!.tianZhi = ((cloned.result.gongWei[0]!.tianZhi + 1) % 12) as 0;
    const parsed = parseImportJson({ format: 'pan/1', pan: { hash: cloned.hash, savedAt: 1, pan: cloned } });
    expect(parsed.tampered).toHaveLength(1);
    expect(parsed.tampered[0]!.recomputed).not.toBe(parsed.tampered[0]!.stored);
  });

  it('类型非法 → SchemaError 且路径明确', () => {
    const pan = makePan();
    const bad = structuredClone(pan) as unknown as { input: { core: { dayGZ: { gan: number } } } };
    bad.input.core.dayGZ.gan = 12;
    expect(() => parseImportJson({ format: 'pan/1', pan: { hash: pan.hash, savedAt: 1, pan: bad } })).toThrow(
      SchemaError,
    );
    expect(() => parseImportJson({ format: 'pan/1', pan: { hash: pan.hash, savedAt: 1, pan: bad } })).toThrow(
      /input\.core\.dayGZ\.gan/,
    );
  });

  it('未知字段被剥离，__proto__ 不污染原型链', () => {
    const pan = makePan();
    const raw = JSON.parse(
      JSON.stringify({ format: 'pan/1', pan: { hash: pan.hash, savedAt: 1, pan } }).replace(
        '"result":{',
        '"result":{"evil":"x","__proto__":{"polluted":true},',
      ),
    );
    const parsed = parseImportJson(raw);
    expect((parsed.pans[0]!.pan.result as unknown as Record<string, unknown>)['evil']).toBeUndefined();
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
  });

  it('记录字段上限：question / notes / tags 超限拒绝', () => {
    const pan = makePan();
    const lib = libraryOf(pan, 1) as { cases: Record<string, unknown>[] };
    lib.cases[0]!['question'] = '问'.repeat(IMPORT_LIMITS.question + 1);
    expect(() => parseImportJson(lib)).toThrow(/question/);

    const lib2 = libraryOf(pan, 1) as { cases: Record<string, unknown>[] };
    lib2.cases[0]!['notes'] = '记'.repeat(IMPORT_LIMITS.notes + 1);
    expect(() => parseImportJson(lib2)).toThrow(/notes/);

    const lib3 = libraryOf(pan, 1) as { cases: Record<string, unknown>[] };
    lib3.cases[0]!['tags'] = Array.from({ length: IMPORT_LIMITS.tags + 1 }, (_, i) => `t${i}`);
    expect(() => parseImportJson(lib3)).toThrow(/tags/);
  });

  it('条数上限与重复快照拒绝', () => {
    const pan = makePan();
    const panRow = { hash: pan.hash, savedAt: 1, pan };
    expect(() =>
      parseImportJson({ format: 'renscope-export/1', pans: Array(IMPORT_LIMITS.maxPans + 1).fill(panRow), cases: [] }),
    ).toThrow(/pans/);
    expect(() =>
      parseImportJson({ format: 'renscope-export/1', pans: [panRow, panRow], cases: [] }),
    ).toThrow(/重复/);
    expect(() =>
      parseImportJson({ format: 'renscope-export/1', pans: [panRow], cases: [{ ...libraryOfCase(), panHash: 'f'.repeat(64), panId: 'f'.repeat(64) }] }),
    ).toThrow(/引用/);
  });

  it('手动年干支非法（甲丑）在排盘与导入时均被拒绝', () => {
    const state = {
      ...createInitialState(),
      mode: 'manual-ganzhi' as const,
      manualYearGan: 0,
      manualYearZhi: 1,
    };
    expect(buildPan(state, 0).error).toMatch(/六十甲子/);

    const pan = makePan();
    const bad = structuredClone(pan) as unknown as { input: { core: { yearGZ: { gan: number; zhi: number } } } };
    bad.input.core.yearGZ = { gan: 0, zhi: 1 };
    expect(() => parseImportJson({ format: 'pan/1', pan: { hash: pan.hash, savedAt: 1, pan: bad } })).toThrow(
      /六十甲子/,
    );
  });

  it('hash 自洽但盘面语义不自洽时标注为非本程序盘面', () => {
    const pan = makePan();
    const cloned = structuredClone(pan);
    cloned.result.gongWei[0]!.tianZhi = ((cloned.result.gongWei[0]!.tianZhi + 1) % 12) as 0;
    cloned.hash = recomputePanHash(cloned);
    const parsed = parseImportJson(cloned);
    expect(parsed.tampered).toHaveLength(0);
    expect(parsed.pans[0]!.semantics).toBe('unverified');
  });
});

function libraryOfCase(): Record<string, unknown> {
  return {
    id: 'c1',
    panId: 'a'.repeat(64),
    panHash: 'a'.repeat(64),
    createdAt: 1,
    updatedAt: 2,
    question: '',
    tags: [],
    notes: '',
  };
}
