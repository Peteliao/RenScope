import { compute, type Pan, type RulePack } from '@daliuren/core';
import type { RenScopeDatabase } from './db.js';
import { db as defaultDb } from './db.js';
import {
  IMPORT_LIMITS,
  parseImportJson,
  type ParsedImport,
  type StoredCase,
  type StoredPan,
  type TamperedItem,
} from './sanitize.js';

export type Feedback = NonNullable<StoredCase['feedback']>;

export interface CaseDraft {
  question: string;
  tags: string[];
  notes: string;
  feedback: Feedback;
}

export class TamperedImportError extends Error {
  readonly items: TamperedItem[];
  constructor(items: TamperedItem[]) {
    super(`有 ${items.length} 条快照 hash 校验失败，可能经过编辑或篡改`);
    this.name = 'TamperedImportError';
    this.items = items;
  }
}

function normalizeDraft(d: CaseDraft): CaseDraft {
  return {
    question: d.question.slice(0, IMPORT_LIMITS.question),
    tags: d.tags
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, IMPORT_LIMITS.tags)
      .map((t) => t.slice(0, IMPORT_LIMITS.tagLen)),
    notes: d.notes.slice(0, IMPORT_LIMITS.notes),
    feedback: d.feedback,
  };
}

function newId(): string {
  return crypto.randomUUID();
}

export interface ImportWriteResult {
  pans: number;
  cases: number;
  skippedPans: number;
  skippedCases: number;
}

/** 事务内写入解析结果；任何一条失败都会整体回滚。已有同 id 记录一律跳过，绝不静默覆盖用户笔记。 */
export async function writeParsedImport(
  database: RenScopeDatabase,
  parsed: ParsedImport,
  tamperedHashes: ReadonlySet<string>,
): Promise<ImportWriteResult> {
  const pans = parsed.pans.map((p) => (tamperedHashes.has(p.hash) ? { ...p, tampered: true } : p));
  const cases = parsed.cases.map((c) =>
    tamperedHashes.has(c.panHash) ? { ...c, tampered: true } : c,
  );
  const result: ImportWriteResult = { pans: 0, cases: 0, skippedPans: 0, skippedCases: 0 };
  await database.transaction('rw', database.pans, database.cases, async () => {
    for (const p of pans) {
      // Pan 快照按 hash 不可变：已有同 hash 行绝不覆盖，避免篡改载荷污染已存盘面。
      if (await database.pans.get(p.hash)) {
        result.skippedPans++;
        continue;
      }
      await database.pans.put(p);
      result.pans++;
    }
    for (const c of cases) {
      if (await database.cases.get(c.id)) {
        result.skippedCases++;
        continue;
      }
      await database.cases.put(c);
      result.cases++;
    }
  });
  return result;
}

export interface ImportResult extends ImportWriteResult {
  tampered: number;
  unverified: number;
}

/** 零信任导入：结构非法抛 SchemaError（零写入）；hash 不符且未确认时抛 TamperedImportError（零写入）。 */
export async function importLibraryData(
  database: RenScopeDatabase,
  raw: unknown,
  options: { allowTampered: boolean; now: number },
): Promise<ImportResult> {
  const parsed = parseImportJson(raw, options.now);
  if (parsed.tampered.length > 0 && !options.allowTampered) {
    throw new TamperedImportError(parsed.tampered);
  }
  const tamperedHashes = new Set(parsed.tampered.map((t) => t.hash));
  const written = await writeParsedImport(database, parsed, tamperedHashes);
  return {
    ...written,
    tampered: parsed.tampered.length,
    unverified: parsed.pans.filter((p) => p.semantics === 'unverified').length,
  };
}

export interface LibraryExport {
  format: 'renscope-export/1';
  exportedAt: number;
  app: { name: 'RenScope'; version: string };
  pans: StoredPan[];
  cases: StoredCase[];
}

export async function buildLibraryExport(
  database: RenScopeDatabase,
  now: number,
): Promise<LibraryExport> {
  const pans = await database.pans.toArray();
  const cases = await database.cases.toArray();
  return {
    format: 'renscope-export/1',
    exportedAt: now,
    app: { name: 'RenScope', version: '0.1.0' },
    pans,
    cases,
  };
}

export function buildSinglePanExport(pan: Pan, now: number): {
  format: 'pan/1';
  exportedAt: number;
  pan: StoredPan;
} {
  return { format: 'pan/1', exportedAt: now, pan: { hash: pan.hash, savedAt: now, pan } };
}

/** 保存/更新一条复盘记录；历史 Pan 快照按 hash 去重，绝不因当前口径变化而改盘。 */
export async function saveCase(
  database: RenScopeDatabase,
  pan: Pan,
  draft: CaseDraft,
  options: { caseId: string | null; now: number },
): Promise<StoredCase> {
  const d = normalizeDraft(draft);
  return database.transaction('rw', database.pans, database.cases, async () => {
    // 不可变快照：同 hash 已存在时保留首次 savedAt，不因再次保存而改写元数据。
    if (!(await database.pans.get(pan.hash))) {
      await database.pans.put({ hash: pan.hash, savedAt: options.now, pan });
    }
    if (options.caseId !== null) {
      const existing = await database.cases.get(options.caseId);
      if (existing) {
        if (existing.tampered) throw new Error('该记录已标记为篡改警示，只读，禁止编辑');
        const updated: StoredCase = {
          ...existing,
          question: d.question,
          tags: d.tags,
          notes: d.notes,
          feedback: d.feedback,
          updatedAt: options.now,
        };
        await database.cases.put(updated);
        return updated;
      }
    }
    const record: StoredCase = {
      id: newId(),
      panId: pan.hash,
      panHash: pan.hash,
      createdAt: options.now,
      updatedAt: options.now,
      question: d.question,
      tags: d.tags,
      notes: d.notes,
      feedback: d.feedback,
    };
    await database.cases.put(record);
    return record;
  });
}

export interface HistoryEntry {
  record: StoredCase;
  pan: Pan;
  semantics?: StoredPan['semantics'];
}

export async function listHistory(
  database: RenScopeDatabase,
  limit = 80,
): Promise<HistoryEntry[]> {
  const records = await database.cases.orderBy('updatedAt').reverse().limit(limit).toArray();
  const panRows = await database.pans.bulkGet(records.map((r) => r.panId));
  const out: HistoryEntry[] = [];
  for (const [i, record] of records.entries()) {
    const row = panRows[i];
    if (row) out.push({ record, pan: row.pan, ...(row.semantics ? { semantics: row.semantics } : {}) });
  }
  return out;
}

export async function getCase(
  database: RenScopeDatabase,
  caseId: string,
): Promise<HistoryEntry | null> {
  const record = await database.cases.get(caseId);
  if (!record) return null;
  const row = await database.pans.get(record.panId);
  return row ? { record, pan: row.pan, ...(row.semantics ? { semantics: row.semantics } : {}) } : null;
}

/** 按当前口径重排：以快照内原 PanInput 生成全新 Pan，新增记录，旧快照与旧记录完整保留。 */
export async function repanCase(
  database: RenScopeDatabase,
  caseId: string,
  rulepack: RulePack,
  now: number,
): Promise<HistoryEntry> {
  const existing = await getCase(database, caseId);
  if (!existing) throw new Error('记录不存在');
  if (existing.record.tampered) throw new Error('该记录已标记为篡改警示，只读，禁止重排');
  const nextPan = compute(existing.pan.input, rulepack);
  return database.transaction('rw', database.pans, database.cases, async () => {
    if (!(await database.pans.get(nextPan.hash))) {
      await database.pans.put({ hash: nextPan.hash, savedAt: now, pan: nextPan });
    }
    const record: StoredCase = {
      id: newId(),
      panId: nextPan.hash,
      panHash: nextPan.hash,
      createdAt: now,
      updatedAt: now,
      question: existing.record.question,
      tags: existing.record.tags,
      notes: existing.record.notes,
      feedback: existing.record.feedback ?? 'pending',
    };
    await database.cases.put(record);
    return { record, pan: nextPan, semantics: 'verified' };
  });
}

export { defaultDb as db };
