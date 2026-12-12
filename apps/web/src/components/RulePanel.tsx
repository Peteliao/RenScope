import { BUILTIN_RULEPACKS, deriveRulePack, type RulePack } from '@daliuren/core';
import { cloneRulePack } from '../lib/ui-state.js';

interface Props {
  pack: RulePack;
  onChange: (p: RulePack) => void;
  onClose: () => void;
}

export function RulePanel({ pack, onChange, onClose }: Props) {
  // 每次偏离预设都重新派生 version，保证同一 id/version 永远对应同一组参数。
  const set = (patch: Partial<RulePack>): void => onChange(deriveRulePack(pack, patch));

  return (
    <section className="panel rule-panel" aria-label="RulePack 口径参数">
      <div className="panel-head">
        <h2>口径参数（RulePack） · v{pack.version}</h2>
        <button type="button" className="btn ghost" onClick={onClose}>
          收起
        </button>
      </div>
      <div className="rule-grid">
        <label className="field">
          <span>预设</span>
          <select
            value={pack.id}
            onChange={(e) => {
              const next = BUILTIN_RULEPACKS.find((p) => p.id === e.target.value);
              if (next) onChange(cloneRulePack(next));
            }}
          >
            {BUILTIN_RULEPACKS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} v{p.version}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>子时换日</span>
          <select value={pack.zishiDay} onChange={(e) => set({ zishiDay: e.target.value as RulePack['zishiDay'] })}>
            <option value="23:00">23:00 换日（早子时）</option>
            <option value="00:00">00:00 换日（晚子时）</option>
          </select>
        </label>

        <label className="field">
          <span>交节换将</span>
          <select
            value={pack.yueJiangSwitch}
            onChange={(e) => set({ yueJiangSwitch: e.target.value as RulePack['yueJiangSwitch'] })}
          >
            <option value="zhongqi-instant">中气即时换将</option>
            <option value="zhongqi-day-start">中气当日 00:00 换将</option>
          </select>
        </label>

        <label className="field">
          <span>时间基准</span>
          <select
            value={pack.solarTime}
            onChange={(e) => set({ solarTime: e.target.value as RulePack['solarTime'] })}
          >
            <option value="clock">钟表时</option>
            <option value="true-solar">真太阳时（需经度）</option>
          </select>
        </label>

        <label className="field">
          <span>昼夜判定</span>
          <select value={pack.dayNight} onChange={(e) => set({ dayNight: e.target.value as RulePack['dayNight'] })}>
            <option value="branch">地支法（卯—申昼）</option>
            <option value="sun-altitude">太阳高度角（需经纬度）</option>
          </select>
        </label>

        <label className="field">
          <span>贵人表</span>
          <select value={pack.guiRen} onChange={(e) => set({ guiRen: e.target.value as RulePack['guiRen'] })}>
            <option value="jia-wu-geng-niu-yang">甲戊庚牛羊（甲戊庚昼丑）</option>
            <option value="jia-yang-wu-geng-niu">甲羊戊庚牛（甲昼未）</option>
          </select>
        </label>

        <label className="field">
          <span>贵人临辰戌</span>
          <select
            value={pack.guiRenChenXu}
            onChange={(e) => set({ guiRenChenXu: e.target.value as RulePack['guiRenChenXu'] })}
          >
            <option value="allow-chen-xu">照排（怀怒/入狱）</option>
            <option value="chong-wei-shen">以冲为神（临辰→申、临戌→寅）</option>
          </select>
        </label>

        <label className="field">
          <span>八专步长</span>
          <select
            value={pack.baZhuanStep}
            onChange={(e) => set({ baZhuanStep: Number(e.target.value) as RulePack['baZhuanStep'] })}
          >
            <option value={2}>含本位（步 2，默认）</option>
            <option value={3}>不含本位（步 3）</option>
          </select>
        </label>

        <label className="field">
          <span>涉害口径</span>
          <select
            value={pack.sheHai.tieBreak[0] === 'depth' ? 'depth' : 'jianji'}
            onChange={(e) =>
              set({
                sheHai: {
                  ...pack.sheHai,
                  tieBreak:
                    e.target.value === 'depth'
                      ? ['depth', 'meng', 'zhong', 'gan-yang-zhi-yin']
                      : ['meng', 'zhong', 'gan-yang-zhi-yin'],
                },
              })
            }
          >
            <option value="depth">先比深浅（《大全》默认）</option>
            <option value="jianji">见机直取（孟→仲→季）</option>
          </select>
        </label>
      </div>
      <p className="hint">
        自定义参数会自动派生新版本号并记录参数指纹；所有口径均随盘记录于哈希。真太阳时与太阳高度角需在左侧填写经纬度。
      </p>
    </section>
  );
}
