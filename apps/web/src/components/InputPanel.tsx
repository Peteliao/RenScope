import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  DI_ZHI,
  YUE_JIANG_NAMES,
  type DiZhi,
  type InputMode,
} from '@daliuren/core';
import type { CalendarResolution } from '@daliuren/calendar';
import { GAN_ZHI_60, gzText, type UiState } from '../lib/ui-state.js';

const MODES: { id: InputMode; label: string; hint: string }[] = [
  { id: 'now', label: '当前时刻', hint: '以此刻钟表时间起课' },
  { id: 'manual-instant', label: '指定时刻', hint: '按指定时区与钟表时间起课' },
  { id: 'number', label: '报数活时', hint: '日柱/月将取当前时刻，占时取报数和' },
  { id: 'manual-ganzhi', label: '手动干支', hint: '直接指定日干支、月将、占时与昼夜' },
];

const TZ_SUGGESTIONS = ['Asia/Shanghai', 'Asia/Tokyo', 'America/New_York', 'Europe/London', 'UTC'];

interface Props {
  state: UiState;
  resolution?: CalendarResolution;
  onChange: (patch: Partial<UiState>) => void;
  onRefreshNow: () => void;
}

export function InputPanel({ state, resolution, onChange, onRefreshNow }: Props) {
  const yearIndex =
    state.manualYearGan >= 0 && state.manualYearZhi >= 0
      ? GAN_ZHI_60.findIndex((g) => g.gan === state.manualYearGan && g.zhi === state.manualYearZhi)
      : -1;
  const onTabKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    const current = MODES.findIndex((m) => m.id === state.mode);
    let next = current;
    if (e.key === 'ArrowRight') next = (current + 1) % MODES.length;
    else if (e.key === 'ArrowLeft') next = (current - 1 + MODES.length) % MODES.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = MODES.length - 1;
    else return;
    e.preventDefault();
    const mode = MODES[next]!;
    onChange({ mode: mode.id });
    requestAnimationFrame(() => document.getElementById(`tab-${mode.id}`)?.focus());
  };
  return (
    <section className="panel input-panel" aria-label="起课输入">
      <div className="mode-tabs" role="tablist" aria-label="起课方式" onKeyDown={onTabKeyDown}>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            id={`tab-${m.id}`}
            aria-selected={state.mode === m.id}
            aria-controls={`panel-${m.id}`}
            className={`mode-tab${state.mode === m.id ? ' active' : ''}`}
            onClick={() => onChange({ mode: m.id })}
            title={m.hint}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div
        className="mode-body"
        role="tabpanel"
        id={`panel-${state.mode}`}
        aria-labelledby={`tab-${state.mode}`}
      >
        {state.mode === 'now' && (
          <div className="row wrap">
            <p className="mode-note">
              当前时刻起课{resolution ? `：${resolution.effectiveLocalISO}` : ''}
            </p>
            <button type="button" className="btn" onClick={onRefreshNow}>
              刷新为当前时刻
            </button>
          </div>
        )}

        {state.mode === 'manual-instant' && (
          <div className="row wrap">
            <label className="field">
              <span>当地钟表时间</span>
              <input
                type="datetime-local"
                value={state.wall}
                step={60}
                onChange={(e) => onChange({ wall: e.target.value })}
              />
            </label>
            <label className="field">
              <span>时区（IANA）</span>
              <input
                type="text"
                list="tz-list"
                value={state.tz}
                onChange={(e) => onChange({ tz: e.target.value })}
                spellCheck={false}
              />
              <datalist id="tz-list">
                {TZ_SUGGESTIONS.map((t) => (
                  <option value={t} key={t} />
                ))}
              </datalist>
            </label>
          </div>
        )}

        {state.mode === 'number' && (
          <div className="row wrap">
            <label className="field grow">
              <span>报数（可多个，逗号/空格分隔）</span>
              <input
                type="text"
                inputMode="numeric"
                value={state.numbersText}
                onChange={(e) => onChange({ numbersText: e.target.value })}
                placeholder="如 3 或 1,2,3"
              />
            </label>
            <label className="field">
              <span>昼夜</span>
              <select
                value={state.isDayOverride}
                onChange={(e) => onChange({ isDayOverride: e.target.value as UiState['isDayOverride'] })}
              >
                <option value="auto">按占时地支自动</option>
                <option value="day">覆写为昼</option>
                <option value="night">覆写为夜</option>
              </select>
            </label>
          </div>
        )}

        {state.mode === 'manual-ganzhi' && (
          <div className="row wrap">
            <label className="field">
              <span>日干支</span>
              <select value={state.gzIndex} onChange={(e) => onChange({ gzIndex: Number(e.target.value) })}>
                {GAN_ZHI_60.map((g, i) => (
                  <option value={i} key={i}>
                    {gzText(g)}日
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>月将</span>
              <select
                value={state.manualYueJiang}
                onChange={(e) => onChange({ manualYueJiang: Number(e.target.value) as DiZhi })}
              >
                {DI_ZHI.map((z, i) => (
                  <option value={i} key={z}>
                    {z}（{YUE_JIANG_NAMES[i]}）
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>占时</span>
              <select
                value={state.manualHour}
                onChange={(e) => onChange({ manualHour: Number(e.target.value) as DiZhi })}
              >
                {DI_ZHI.map((z, i) => (
                  <option value={i} key={z}>
                    {z}时
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>昼夜</span>
              <select
                value={state.manualIsDay ? 'day' : 'night'}
                onChange={(e) => onChange({ manualIsDay: e.target.value === 'day' })}
              >
                <option value="day">昼（用昼贵）</option>
                <option value="night">夜（用夜贵）</option>
              </select>
            </label>
            <label className="field">
              <span>年干支（可选，六十甲子联动）</span>
              <select
                value={yearIndex}
                onChange={(e) => {
                  const index = Number(e.target.value);
                  const gz = GAN_ZHI_60[index];
                  onChange(
                    gz
                      ? { manualYearGan: gz.gan, manualYearZhi: gz.zhi }
                      : { manualYearGan: -1, manualYearZhi: -1 },
                  );
                }}
              >
                <option value={-1}>不填（略过岁煞）</option>
                {GAN_ZHI_60.map((g, i) => (
                  <option value={i} key={i}>
                    {gzText(g)}年
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>月建（节令，可选）</span>
              <select
                value={state.manualYueJian}
                onChange={(e) => onChange({ manualYueJian: Number(e.target.value) })}
              >
                <option value={-1}>不填（略过月煞）</option>
                {DI_ZHI.map((z, i) => (
                  <option value={i} key={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      <div className="row wrap secondary">
        <label className="field small">
          <span>经度（东经正）</span>
          <input
            type="number"
            step="0.01"
            value={state.lng}
            onChange={(e) => onChange({ lng: e.target.value })}
            placeholder="如 116.4"
          />
        </label>
        <label className="field small">
          <span>纬度（北纬正）</span>
          <input
            type="number"
            step="0.01"
            value={state.lat}
            onChange={(e) => onChange({ lat: e.target.value })}
            placeholder="如 39.9"
          />
        </label>
        <details className="nianming">
          <summary>行年（可选）</summary>
          <div className="row wrap">
            <label className="field small">
              <span>性别</span>
              <select
                value={state.gender}
                onChange={(e) => onChange({ gender: e.target.value as UiState['gender'] })}
              >
                <option value="none">不填</option>
                <option value="male">男</option>
                <option value="female">女</option>
              </select>
            </label>
            <label className="field small">
              <span>虚岁</span>
              <input
                type="number"
                min={1}
                step={1}
                value={state.nominalAge}
                onChange={(e) => onChange({ nominalAge: e.target.value })}
                placeholder="如 36"
              />
            </label>
          </div>
        </details>
      </div>

      <div className="status-row">
        <p className="hint">
          历法支持 1900–2100 年；1986–1991 年中国夏令时按 IANA 时区实际折算并提示；所有排盘为纯本地计算，无任何外部请求。
        </p>
        {resolution && <p className="status-line">排盘时刻：{resolution.effectiveLocalISO}</p>}
        {resolution && resolution.warnings.length > 0 && (
          <ul className="warnings" role="status" aria-live="polite">
            {resolution.warnings.map((w, i) => (
              <li key={i}>⚠ {w}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
