import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { DAQUAN_STANDARD, compute, type Pan, type RulePack } from '@daliuren/core';
import { RenScopeDatabase } from '../src/store/db.js';
import {
  TamperedImportError,
  importLibraryData,
  listHistory,
  repanCase,
  saveCase,
  writeParsedImport,
} from '../src/store/archive.js';
import { parseImportJson, type ParsedImport } from '../src/store/sanitize.js';

function makePan(): Pan {
  return compute(
    {
      mode: 'manual-ganzhi',
      core: { dayGZ: { gan: 6, zhi: 8 }, yueJiang: 2, hourBranch: 7, isDay: true, yueJian: 0 },
    },
    DAQUAN_STANDARD,
  );
}

const ALT_PACK: RulePack = {
  ...DAQUAN_STANDARD,
  id: 'test-alt',
  version: '0.0.1',
  label: '测试替代口径',
  guiRen: 'jia-yang-wu-geng-niu',
};

let counter = 0;
const opened: RenScopeDatabase[] = [];
function makeDb(): RenScopeDatabase {
  const d = new RenScopeDatabase(`renscope-test-${Date.now()}-${counter++}`);
  opened.push(d);
  return d;
}

afterEach(async () => {
  while (opened.length > 0) {
    const d = opened.pop()!;
    await d.delete();
  }
});

function tamperedLibrary(pan: Pan): unknown {
  const cloned = structuredClone(pan);
  cloned.result.gongWei[1]!.tianZhi = ((cloned.result.gongWei[1]!.tianZhi + 1) % 12) as 0;
  return {
    format: 'renscope-export/1',
    pans: [{ hash: cloned.hash, savedAt: 1, pan: cloned }],
    cases: [
      {
        id: 'c1',
        panId: cloned.hash,
        panHash: cloned.hash,
        createdAt: 1,
        updatedAt: 1,
        question: '篡改样本',
        tags: [],
        notes: '',
        feedback: 'pending',
      },
    ],
  };
}

describe('Dexie 分表与不可变快照', () => {
  it('同盘多条记录共享一份 pans 快照；更新记录不改 Pan.hash', async () => {
    const db = makeDb();
    const pan = makePan();
    const rec1 = await saveCase(
      db,
      pan,
      { question: 'Q1', tags: ['a'], notes: 'n1', feedback: 'pending' },
      { caseId: null, now: 1000 },
    );
    await saveCase(
      db,
      pan,
      { question: 'Q2', tags: [], notes: '', feedback: 'pending' },
      { caseId: null, now: 2000 },
    );
    expect(await db.pans.count()).toBe(1);
    expect(await db.cases.count()).toBe(2);

    const updated = await saveCase(
      db,
      pan,
      { question: 'Q1b', tags: ['b'], notes: 'n2', feedback: 'accurate' },
      { caseId: rec1.id, now: 3000 },
    );
    expect(updated.id).toBe(rec1.id);
    expect(updated.question).toBe('Q1b');
    expect(updated.panHash).toBe(pan.hash);
    expect(await db.cases.count()).toBe(2);
    const row = await db.pans.get(pan.hash);
    expect(row!.pan.hash).toBe(pan.hash);
    expect(row!.pan.result).toEqual(pan.result);
  });

  it('保存时超长事由被截断到上限', async () => {
    const db = makeDb();
    const pan = makePan();
    const rec = await saveCase(
      db,
      pan,
      { question: '问'.repeat(2500), tags: [], notes: '', feedback: 'pending' },
      { caseId: null, now: 1 },
    );
    expect(rec.question.length).toBe(2000);
  });

  it('按当前口径重排：新增快照与记录，旧快照/旧记录完整保留', async () => {
    const db = makeDb();
    const pan = makePan();
    const rec = await saveCase(
      db,
      pan,
      { question: '重排样本', tags: ['x'], notes: '旧笔记', feedback: 'pending' },
      { caseId: null, now: 1000 },
    );

    const entry = await repanCase(db, rec.id, ALT_PACK, 2000);
    expect(entry.pan.hash).not.toBe(pan.hash);
    expect(entry.pan.rulepack.params.label).toBe('测试替代口径');
    expect(entry.record.question).toBe('重排样本');
    expect(entry.record.panHash).toBe(entry.pan.hash);

    const oldRow = await db.pans.get(pan.hash);
    expect(oldRow!.pan).toEqual(pan);
    const oldRec = await db.cases.get(rec.id);
    expect(oldRec!.panHash).toBe(pan.hash);
    expect(oldRec!.question).toBe('重排样本');
    expect(await db.pans.count()).toBe(2);
    expect(await db.cases.count()).toBe(2);

    const history = await listHistory(db);
    expect(history).toHaveLength(2);
    expect(history[0]!.record.id).toBe(entry.record.id);
    expect(history[1]!.record.id).toBe(rec.id);
  });

  it('切换口径只影响新算盘，不触碰已存取快照', async () => {
    const db = makeDb();
    const pan = makePan();
    await saveCase(db, pan, { question: '', tags: [], notes: '', feedback: 'pending' }, { caseId: null, now: 1 });
    const before = structuredClone((await db.pans.get(pan.hash))!.pan);
    const other = compute(pan.input, ALT_PACK);
    expect(other.hash).not.toBe(pan.hash);
    const after = (await db.pans.get(pan.hash))!.pan;
    expect(after).toEqual(before);
  });

  it('同 hash 再次保存保留首次 savedAt', async () => {
    const db = makeDb();
    const pan = makePan();
    await saveCase(db, pan, { question: '首次', tags: [], notes: '', feedback: 'pending' }, { caseId: null, now: 1000 });
    await saveCase(db, pan, { question: '再次', tags: [], notes: '', feedback: 'pending' }, { caseId: null, now: 2000 });
    expect((await db.pans.get(pan.hash))!.savedAt).toBe(1000);
    expect(await db.pans.count()).toBe(1);
  });
});

describe('导入事务与篡改拦截', () => {
  it('结构合法但写库中途失败 → 整体回滚，一条都不写入', async () => {
    const db = makeDb();
    const pan = makePan();
    const parsed = parseImportJson({ format: 'pan/1', pan: { hash: pan.hash, savedAt: 1, pan } });
    const poisoned: ParsedImport = {
      pans: parsed.pans,
      cases: [
        {
          id: undefined as unknown as string,
          panId: pan.hash,
          panHash: pan.hash,
          createdAt: 1,
          updatedAt: 1,
          question: '',
          tags: [],
          notes: '',
        },
      ],
      tampered: [],
    };
    await expect(writeParsedImport(db, poisoned, new Set())).rejects.toBeTruthy();
    expect(await db.pans.count()).toBe(0);
    expect(await db.cases.count()).toBe(0);
  });

  it('结构畸形 → 拒绝且零写入（事务未开始）', async () => {
    const db = makeDb();
    const pan = makePan();
    const raw = {
      format: 'renscope-export/1',
      pans: [{ hash: pan.hash, savedAt: 1, pan }],
      cases: [
        {
          id: 'c1',
          panId: pan.hash,
          panHash: pan.hash,
          createdAt: 1,
          updatedAt: 1,
          question: 'x'.repeat(2001),
          tags: [],
          notes: '',
        },
      ],
    };
    await expect(importLibraryData(db, raw, { allowTampered: false, now: 1 })).rejects.toThrow(/question/);
    expect(await db.pans.count()).toBe(0);
    expect(await db.cases.count()).toBe(0);
  });

  it('hash 被篡改：默认拒绝并回滚；显式确认后只读导入并阻止编辑/重排', async () => {
    const db = makeDb();
    const pan = makePan();
    const raw = tamperedLibrary(pan);
    const badHash = (raw as { pans: { hash: string }[] }).pans[0]!.hash;

    await expect(importLibraryData(db, raw, { allowTampered: false, now: 1 })).rejects.toBeInstanceOf(
      TamperedImportError,
    );
    expect(await db.pans.count()).toBe(0);
    expect(await db.cases.count()).toBe(0);

    const res = await importLibraryData(db, raw, { allowTampered: true, now: 2 });
    expect(res.tampered).toBe(1);
    expect((await db.pans.get(badHash))!.tampered).toBe(true);
    expect((await db.cases.get('c1'))!.tampered).toBe(true);

    await expect(
      saveCase(db, (await db.pans.get(badHash))!.pan, { question: '改', tags: [], notes: '', feedback: 'pending' }, { caseId: 'c1', now: 3 }),
    ).rejects.toThrow(/只读/);
    await expect(repanCase(db, 'c1', ALT_PACK, 4)).rejects.toThrow(/只读/);
    expect(await db.pans.count()).toBe(1);
    expect(await db.cases.count()).toBe(1);
  });

  it('同 id 记录与同 hash 快照导入时跳过，绝不覆盖本地笔记', async () => {
    const db = makeDb();
    const pan = makePan();
    const record = (notes: string) => ({
      id: 'same-id',
      panId: pan.hash,
      panHash: pan.hash,
      createdAt: 1,
      updatedAt: 1,
      question: '占问',
      tags: [],
      notes,
      feedback: 'pending',
    });
    const raw = {
      format: 'renscope-export/1',
      pans: [{ hash: pan.hash, savedAt: 1, pan }],
      cases: [record('本地笔记')],
    };
    const first = await importLibraryData(db, raw, { allowTampered: false, now: 1 });
    expect(first.pans).toBe(1);
    expect(first.cases).toBe(1);

    const incoming = structuredClone(raw) as { cases: { notes: string }[] };
    incoming.cases[0]!.notes = '外来覆盖';
    const second = await importLibraryData(db, incoming, { allowTampered: false, now: 2 });
    expect(second.skippedPans).toBe(1);
    expect(second.skippedCases).toBe(1);
    expect((await db.cases.get('same-id'))!.notes).toBe('本地笔记');
    expect((await db.pans.get(pan.hash))!.savedAt).toBe(1);
  });

  it('篡改导入不覆盖同 hash 的既有合法快照（快照不可变）', async () => {
    const db = makeDb();
    const pan = makePan();
    await importLibraryData(db, { format: 'pan/1', pan: { hash: pan.hash, savedAt: 1, pan } }, {
      allowTampered: false,
      now: 1,
    });
    const raw = tamperedLibrary(pan);
    const res = await importLibraryData(db, raw, { allowTampered: true, now: 2 });
    expect(res.tampered).toBe(1);
    const row = await db.pans.get(pan.hash);
    expect(row!.tampered).toBeUndefined();
    expect(row!.pan.result).toEqual(pan.result);
    expect((await db.cases.get('c1'))!.tampered).toBe(true);
    expect(await db.pans.count()).toBe(1);
  });
});
