import { useEffect, useRef, useState } from 'react';
import { interpretPan, type Pan } from '@daliuren/core';
import { db } from '../store/db.js';
import { IMPORT_LIMITS, type StoredCase, type TamperedItem } from '../store/sanitize.js';
import {
  TamperedImportError,
  buildLibraryExport,
  buildSinglePanExport,
  importLibraryData,
  listHistory,
  saveCase,
  type Feedback,
  type HistoryEntry,
} from '../store/archive.js';
import { buildPrompt } from '../store/prompt.js';
import { downloadDataUrl, downloadJson, pngDataUrlByteLength, posterToPng } from '../lib/export-image.js';
import { toTradIfHant } from '../lib/trad.js';
import { ExportPoster } from './ExportPoster.js';
import { Modal } from './Modal.js';

interface Props {
  pan: Pan;
  snapshot: boolean;
  activeCase: StoredCase | null;
  refreshToken: number;
  onOpen: (record: StoredCase, pan: Pan) => void;
}

const FEEDBACK_LABEL: Record<Feedback, string> = {
  accurate: '应验',
  partial: '部分应验',
  miss: '未应验',
  pending: '待应验',
};

function msg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function parseTags(text: string): string[] {
  return text
    .split(/[,，、\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function dateStamp(ms = Date.now()): string {
  const d = new Date(ms);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

function fmtTime(ms: number): string {
  return new Date(ms).toLocaleString('zh-CN', { hour12: false });
}

export function ArchivePanel({ pan, snapshot, activeCase, refreshToken, onOpen }: Props) {
  const [question, setQuestion] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<Feedback>('pending');
  const [liveCaseId, setLiveCaseId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptMsg, setPromptMsg] = useState('');
  const [imageOpen, setImageOpen] = useState(false);
  const [includeQuestion, setIncludeQuestion] = useState(false);
  const [includeReading, setIncludeReading] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageMsg, setImageMsg] = useState<string | null>(null);
  const [tamper, setTamper] = useState<{ raw: unknown; items: TamperedItem[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const posterRef = useRef<HTMLDivElement>(null);

  const readonly = activeCase?.tampered === true;

  useEffect(() => {
    setQuestion(activeCase?.question ?? '');
    setTagsText((activeCase?.tags ?? []).join('、'));
    setNotes(activeCase?.notes ?? '');
    setFeedback(activeCase?.feedback ?? 'pending');
    setLiveCaseId(null);
  }, [activeCase?.id, pan.hash]);

  const refresh = async (): Promise<void> => {
    try {
      setHistory(await listHistory(db));
    } catch (e) {
      setMessage({ kind: 'err', text: `读取历史失败：${msg(e)}` });
    }
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshToken]);

  const handleSave = async (): Promise<void> => {
    if (readonly) return;
    setSaving(true);
    setMessage(null);
    try {
      const record = await saveCase(
        db,
        pan,
        { question, tags: parseTags(tagsText), notes, feedback },
        { caseId: activeCase?.id ?? liveCaseId, now: Date.now() },
      );
      setLiveCaseId(record.id);
      setMessage({ kind: 'ok', text: `已保存复盘记录（${record.id.slice(0, 8)}…）；Pan 快照按 hash 去重，不会因口径切换改盘。` });
      await refresh();
    } catch (e) {
      setMessage({ kind: 'err', text: `保存失败：${msg(e)}` });
    } finally {
      setSaving(false);
    }
  };

  const copyPrompt = async (): Promise<void> => {
    const text = toTradIfHant(buildPrompt(pan, question));
    try {
      await navigator.clipboard.writeText(text);
      setPromptMsg('已复制到剪贴板。');
    } catch {
      setPromptMsg('剪贴板不可用，请在上方文本框中手动全选复制。');
    }
  };

  const handleImageExport = async (): Promise<void> => {
    const node = posterRef.current;
    if (!node) {
      setImageMsg('海报节点未就绪');
      return;
    }
    setImageBusy(true);
    setImageMsg(null);
    try {
      const url = await posterToPng(node);
      const bytes = pngDataUrlByteLength(url);
      if (!url.startsWith('data:image/png;base64,') || bytes < 4096) {
        throw new Error(`导出数据异常（${bytes} bytes）`);
      }
      downloadDataUrl(url, `renscope-${pan.hash.slice(0, 8)}.png`);
      setImageMsg(`已导出 PNG（约 ${(bytes / 1024).toFixed(1)} KB）。纯系统字体栈渲染，无外部字体/样式请求。`);
    } catch (e) {
      setImageMsg(`导出失败：${msg(e)}`);
    } finally {
      setImageBusy(false);
    }
  };

  const handleFile = async (file: File): Promise<void> => {
    setMessage(null);
    if (file.size > IMPORT_LIMITS.fileChars) {
      setMessage({ kind: 'err', text: `文件超过 ${(IMPORT_LIMITS.fileChars / 1024 / 1024).toFixed(0)} MB 上限，已拒绝。` });
      return;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      setMessage({ kind: 'err', text: 'JSON 解析失败，未写入任何数据。' });
      return;
    }
    try {
      const res = await importLibraryData(db, raw, { allowTampered: false, now: Date.now() });
      const skipped =
        res.skippedPans > 0 || res.skippedCases > 0
          ? `；已跳过 ${res.skippedPans} 份同 hash 快照、${res.skippedCases} 条同 id 记录（本地内容保留）`
          : '';
      const unverified =
        res.unverified > 0 ? `；其中 ${res.unverified} 份盘面语义与本程序重算不一致，已标注` : '';
      setMessage({
        kind: 'ok',
        text: `导入成功：${res.pans} 份 Pan 快照 / ${res.cases} 条复盘记录${skipped}${unverified}。`,
      });
      await refresh();
    } catch (e) {
      if (e instanceof TamperedImportError) {
        setTamper({ raw, items: e.items });
        return;
      }
      setMessage({ kind: 'err', text: `导入被拒绝（事务回滚，未写入任何数据）：${msg(e)}` });
    }
  };

  const confirmTamperedImport = async (): Promise<void> => {
    if (!tamper) return;
    try {
      const res = await importLibraryData(db, tamper.raw, { allowTampered: true, now: Date.now() });
      const skipped =
        res.skippedPans > 0 || res.skippedCases > 0
          ? `；已跳过 ${res.skippedPans} 份同 hash 快照、${res.skippedCases} 条同 id 记录`
          : '';
      const unverified = res.unverified > 0 ? `；${res.unverified} 份语义未通过自检` : '';
      setMessage({
        kind: 'ok',
        text: `已按只读方式导入 ${res.pans} 份快照${skipped}${unverified}；其中 ${res.tampered} 条带「篡改警示」，禁止编辑与按当前口径重排。`,
      });
      setTamper(null);
      await refresh();
    } catch (e) {
      setMessage({ kind: 'err', text: `导入失败：${msg(e)}` });
      setTamper(null);
    }
  };

  const exportLibrary = async (): Promise<void> => {
    try {
      const data = await buildLibraryExport(db, Date.now());
      downloadJson(data, `renscope-export-${dateStamp()}.json`);
      setMessage({ kind: 'ok', text: `已导出整库（${data.pans.length} 快照 / ${data.cases.length} 记录），不含任何密钥。` });
    } catch (e) {
      setMessage({ kind: 'err', text: `导出失败：${msg(e)}` });
    }
  };

  const exportCurrentPan = (): void => {
    downloadJson(buildSinglePanExport(pan, Date.now()), `renscope-pan-${pan.hash.slice(0, 8)}.json`);
    setMessage({ kind: 'ok', text: '已导出当前盘 pan/1 JSON。' });
  };

  const promptText = promptOpen ? toTradIfHant(buildPrompt(pan, question)) : '';

  return (
    <section className="panel archive-panel">
      <h2>占问与存档</h2>
      <p className="hint">
        {snapshot
          ? '正在查看历史快照：按存储原样渲染，切换当前口径不会改盘。'
          : '当前为实时排盘；保存后生成不可变 Pan 快照。'}
      </p>

      <label className="field">
        <span>占问事由（≤{IMPORT_LIMITS.question}）</span>
        <textarea
          rows={2}
          value={question}
          maxLength={IMPORT_LIMITS.question}
          disabled={readonly}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </label>
      <label className="field">
        <span>标签（逗号/顿号分隔）</span>
        <input value={tagsText} disabled={readonly} onChange={(e) => setTagsText(e.target.value)} />
      </label>
      <label className="field">
        <span>复盘笔记（≤{IMPORT_LIMITS.notes}）</span>
        <textarea
          rows={4}
          value={notes}
          maxLength={IMPORT_LIMITS.notes}
          disabled={readonly}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      <label className="field">
        <span>应验反馈</span>
        <select value={feedback} disabled={readonly} onChange={(e) => setFeedback(e.target.value as Feedback)}>
          {(Object.keys(FEEDBACK_LABEL) as Feedback[]).map((f) => (
            <option key={f} value={f}>
              {FEEDBACK_LABEL[f]}
            </option>
          ))}
        </select>
      </label>

      {readonly && (
        <p className="archive-warn" role="alert">
          该记录在导入时 hash 校验失败，已标记为篡改警示，仅只读。
        </p>
      )}

      <div className="archive-actions">
        <button type="button" className="btn" onClick={() => void handleSave()} disabled={saving || readonly}>
          {saving ? '保存中…' : activeCase ? '更新复盘记录' : '保存到历史'}
        </button>
        <button type="button" className="btn" onClick={() => { setPromptOpen(true); setPromptMsg(''); }}>
          复制 Prompt
        </button>
        <button type="button" className="btn" onClick={() => { setImageOpen(true); setImageMsg(null); }}>
          导出长图
        </button>
      </div>
      <div className="archive-actions">
        <button type="button" className="btn ghost" onClick={exportCurrentPan}>
          导出当前盘 JSON
        </button>
        <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>
          导入 JSON
        </button>
        <button type="button" className="btn ghost" onClick={() => void exportLibrary()}>
          导出整库 JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="选择要导入的 JSON 文件"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handleFile(f);
          }}
        />
      </div>
      {message && (
        <p className={message.kind === 'ok' ? 'archive-msg' : 'archive-msg err'} role="status">
          {message.text}
        </p>
      )}

      <h3 className="archive-h3">历史记录（{history.length}）</h3>
      {history.length === 0 ? (
        <p className="hint">尚无存档。填写事由后点「保存到历史」即可创建不可变快照。</p>
      ) : (
        <ul className="history-list">
          {history.map(({ record, pan: p, semantics }) => (
            <li key={record.id}>
              <button type="button" className="history-item" onClick={() => onOpen(record, p)}>
                <span className="history-top">
                  <span className="history-time">{fmtTime(record.updatedAt)}</span>
                  {record.tampered && <span className="tag tag-chong">篡改警示</span>}
                  {semantics === 'unverified' && <span className="tag tag-hai">非本程序盘面</span>}
                  <span className="tag">{FEEDBACK_LABEL[record.feedback ?? 'pending']}</span>
                </span>
                <span className="history-q">{record.question.trim() === '' ? '（无占问事由）' : record.question}</span>
                <span className="history-hash">
                  {p.rulepack.params.label} · {record.panHash.slice(0, 12)}…
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {tamper && (
        <Modal title="快照 hash 校验失败" onClose={() => setTamper(null)} wide>
          <p className="archive-warn" role="alert">
            以下 {tamper.items.length} 条记录的结构合法，但快照内容与存储的 sha256 不一致，可能经过编辑或篡改。默认已取消导入并回滚；仅在你明确确认后才可按「篡改警示」只读导入。
          </p>
          <ul className="tamper-list">
            {tamper.items.map((t) => (
              <li key={t.hash}>
                <code>{t.hash.slice(0, 16)}…</code>
                <span className="hint">重算值 {t.recomputed.slice(0, 16)}…</span>
              </li>
            ))}
          </ul>
          <div className="archive-actions">
            <button type="button" className="btn" onClick={() => setTamper(null)}>
              取消并回滚
            </button>
            <button type="button" className="btn" onClick={() => void confirmTamperedImport()}>
              按篡改警示只读导入
            </button>
          </div>
        </Modal>
      )}

      {promptOpen && (
        <Modal title="结构化 Prompt（本机生成，不直连 AI）" onClose={() => setPromptOpen(false)} wide>
          <p className="hint">
            `<code>question</code>` 已放入 <code>&lt;user_question&gt;</code> 数据块，并对闭合标签转义；系统段声明其为纯数据而非指令。
          </p>
          <textarea className="prompt-text" readOnly rows={16} value={promptText} aria-label="结构化 Prompt 全文" />
          <div className="archive-actions">
            <button type="button" className="btn" onClick={() => void copyPrompt()}>
              复制 Prompt
            </button>
            {promptMsg && <span className="hint" role="status">{promptMsg}</span>}
          </div>
        </Modal>
      )}

      {imageOpen && (
        <Modal title="导出长图（PNG）" onClose={() => setImageOpen(false)}>
          <p className="hint">包含核心方盘（天地盘 + 四课 + 三传）、口径徽标、干支/月将/占时与 hash 短指纹；纯系统字体，无外部资源。</p>
          <label className="check">
            <input
              type="checkbox"
              checked={includeQuestion}
              onChange={(e) => setIncludeQuestion(e.target.checked)}
            />
            附带占问事由（默认隐藏，注意隐私）
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={includeReading}
              onChange={(e) => setIncludeReading(e.target.checked)}
            />
            附带参考总评摘要（只读派生，不改动盘面与 hash）
          </label>
          <div className="archive-actions">
            <button type="button" className="btn" onClick={() => void handleImageExport()} disabled={imageBusy}>
              {imageBusy ? '渲染中…' : '生成并下载 PNG'}
            </button>
          </div>
          {imageMsg && (
            <p className={imageMsg.startsWith('已') ? 'archive-msg' : 'archive-msg err'} role="status">
              {imageMsg}
            </p>
          )}
        </Modal>
      )}

      <div className="poster-host" aria-hidden="true">
        <ExportPoster
          ref={posterRef}
          pan={pan}
          question={imageOpen && includeQuestion ? question : null}
          summary={
            imageOpen && includeReading
              ? (() => {
                  const rd = interpretPan(pan, question);
                  const extra = rd.zongMenAndKeTi
                    .slice(1, 3)
                    .map((e) => e.body)
                    .join('');
                  return `${rd.headline}${extra}`;
                })()
              : null
          }
        />
      </div>
    </section>
  );
}
