import { useEffect, useMemo, useState } from 'react';
import type { DiZhi, Pan } from '@daliuren/core';
import { BrandMark } from './components/BrandMark.js';
import { RuleBadge } from './components/RuleBadge.js';
import { RulePanel } from './components/RulePanel.js';
import { InputPanel } from './components/InputPanel.js';
import { InfoBlock } from './components/InfoBlock.js';
import { SquarePan, type Layers } from './components/SquarePan.js';
import { RelationPanel } from './components/RelationPanel.js';
import { TraceDrawer } from './components/TraceDrawer.js';
import { ArchivePanel } from './components/ArchivePanel.js';
import { LexiconDrawer } from './components/LexiconDrawer.js';
import { ReadingDrawer } from './components/ReadingDrawer.js';
import { PrivacyModal } from './components/PrivacyModal.js';
import { db } from './store/db.js';
import { repanCase } from './store/archive.js';
import type { StoredCase } from './store/sanitize.js';
import { buildPan } from './lib/build-pan.js';
import { computeClickRelations } from './lib/relations.js';
import { createInitialState, type UiState } from './lib/ui-state.js';
import {
  applyLanguage,
  getLangMode,
  setLangMode as persistLangMode,
  watchSystemLanguage,
  type LangMode,
} from './lib/trad.js';

export default function App() {
  const [state, setState] = useState<UiState>(() => createInitialState());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [layers, setLayers] = useState<Layers>({
    dunGan: false,
    changSheng: false,
    xingNian: true,
    shenSha: false,
  });
  const [selected, setSelected] = useState<DiZhi | null>(null);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<Pan | null>(null);
  const [activeCase, setActiveCase] = useState<StoredCase | null>(null);
  const [snapshotMsg, setSnapshotMsg] = useState<string | null>(null);
  const [archiveVersion, setArchiveVersion] = useState(0);
  const [lexiconOpen, setLexiconOpen] = useState(false);
  const [readingOpen, setReadingOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [langMode, setLangMode] = useState<LangMode>(() => getLangMode());

  useEffect(() => {
    applyLanguage(langMode);
    persistLangMode(langMode);
  }, [langMode]);

  useEffect(() => watchSystemLanguage(() => applyLanguage('auto')), []);

  const { pan, resolution, error } = useMemo(() => buildPan(state, nowMs), [state, nowMs]);
  const activePan = snapshot ?? pan;
  const relations = useMemo(
    () =>
      selected !== null && activePan
        ? computeClickRelations(selected, activePan.result.kongWang)
        : null,
    [selected, activePan],
  );

  const handleRepan = async (): Promise<void> => {
    if (!activeCase) return;
    setSnapshotMsg(null);
    try {
      const entry = await repanCase(db, activeCase.id, state.rulepack, Date.now());
      setSnapshot(entry.pan);
      setActiveCase(entry.record);
      setSnapshotMsg(
        `已按当前口径生成新快照 ${entry.pan.hash.slice(0, 10)}…；旧快照与该记录完整保留。`,
      );
      setArchiveVersion((v) => v + 1);
    } catch (e) {
      setSnapshotMsg(`重排失败：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const patch = (p: Partial<UiState>): void => setState((s) => ({ ...s, ...p }));

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          <span className="brand-name">
            观壬<span className="brand-sub">RenScope</span>
          </span>
        </div>
        <RuleBadge pack={state.rulepack} />
        <div className="top-actions">
          <label className="lang-pick">
            <span className="sr-only">界面语言</span>
            <select
              value={langMode}
              onChange={(e) => setLangMode(e.target.value as LangMode)}
              aria-label="界面语言：自动 / 简体 / 繁体"
            >
              <option value="auto">自动</option>
              <option value="sans">简体</option>
              <option value="hant">繁体</option>
            </select>
          </label>
          <button
            type="button"
            className="btn"
            aria-expanded={ruleOpen}
            onClick={() => setRuleOpen((v) => !v)}
          >
            口径参数
          </button>
          <button
            type="button"
            className="btn"
            aria-expanded={traceOpen}
            onClick={() => setTraceOpen((v) => !v)}
            disabled={!activePan}
          >
            推演轨迹
          </button>
          <button
            type="button"
            className="btn ghost"
            aria-expanded={lexiconOpen}
            onClick={() => setLexiconOpen((v) => !v)}
          >
            类象百科
          </button>
          <button
            type="button"
            className="btn"
            aria-expanded={readingOpen}
            onClick={() => setReadingOpen((v) => !v)}
            disabled={!activePan}
          >
            参考批语
          </button>
          <button type="button" className="btn ghost" onClick={() => setPrivacyOpen(true)}>
            隐私与声明
          </button>
        </div>
      </header>

      {ruleOpen && (
        <RulePanel
          pack={state.rulepack}
          onChange={(p) => patch({ rulepack: p })}
          onClose={() => setRuleOpen(false)}
        />
      )}

      <main>
        <InputPanel
          state={state}
          {...(resolution ? { resolution } : {})}
          onChange={patch}
          onRefreshNow={() => {
            setNowMs(Date.now());
            setState((s) => ({ ...s, mode: 'now' }));
          }}
        />

        {error && (
          <div className="error" role="alert">
            排盘失败：{error}
          </div>
        )}

        {snapshot && (
          <div className="snapshot-banner" role="status">
            <span>
              历史快照 {snapshot.rulepack.params.label} v{snapshot.rulepack.version} · hash{' '}
              <code>{snapshot.hash.slice(0, 12)}…</code>
              {activeCase?.tampered ? '（篡改警示，只读）' : ''}
            </span>
            <span className="snapshot-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setSnapshot(null);
                  setActiveCase(null);
                  setSnapshotMsg(null);
                }}
              >
                返回当前盘
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void handleRepan()}
                disabled={!activeCase || activeCase.tampered === true}
                title={activeCase?.tampered ? '篡改警示记录禁止重排' : '以快照内原输入按当前口径生成新盘'}
              >
                按当前口径重排
              </button>
            </span>
            {snapshotMsg && <span className="snapshot-msg">{snapshotMsg}</span>}
          </div>
        )}

        {activePan && (
          <div className="layout">
            <div className="board-wrap">
              <div className="layer-bar">
                <fieldset>
                  <legend>显示层（开关不改变方盘坐标）</legend>
                  {(
                    [
                      ['dunGan', '遁干'],
                      ['changSheng', '十二长生'],
                      ['xingNian', '行年'],
                      ['shenSha', '神煞'],
                    ] as const
                  ).map(([key, label]) => (
                    <label className="check" key={key}>
                      <input
                        type="checkbox"
                        checked={layers[key]}
                        onChange={(e) => setLayers((l) => ({ ...l, [key]: e.target.checked }))}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
              </div>

              <article className="board" aria-label="天地盘方盘（上南午、下北子、左东卯、右西酉）">
                <InfoBlock pan={activePan} />
                <SquarePan
                  pan={activePan}
                  layers={layers}
                  selected={selected}
                  relations={relations}
                  onSelect={(z) => setSelected((prev) => (prev === z ? null : z))}
                />
              </article>
            </div>

            <aside className="side">
              <RelationPanel selected={selected} relations={relations} pan={activePan} />
              <section className="panel hash-panel">
                <h2>盘面哈希</h2>
                <p>
                  <code>{activePan.hash.slice(0, 20)}…</code>
                </p>
                <p className="hint">完整 sha256 与推演步骤见「推演轨迹」。</p>
              </section>
              <ArchivePanel
                pan={activePan}
                snapshot={snapshot !== null}
                activeCase={activeCase}
                refreshToken={archiveVersion}
                onOpen={(record, p) => {
                  setSnapshot(p);
                  setActiveCase(record);
                  setSnapshotMsg(null);
                }}
              />
            </aside>
          </div>
        )}
      </main>

      <TraceDrawer open={traceOpen} pan={activePan ?? null} onClose={() => setTraceOpen(false)} />
      <LexiconDrawer open={lexiconOpen} onClose={() => setLexiconOpen(false)} />
      <ReadingDrawer open={readingOpen} pan={activePan ?? null} onClose={() => setReadingOpen(false)} />
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}
