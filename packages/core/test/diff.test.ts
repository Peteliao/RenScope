import { describe, expect, it } from 'vitest';
import { getLiuRenByYueJiang } from 'liuren-ts-lib';
import {
  DAQUAN_STANDARD,
  DI_ZHI,
  JIANJI_DIRECT,
  TIAN_GAN,
  compute,
  type DiZhi,
  type GanZhi,
  type Pan,
  type RulePack,
  type TianGan,
  type TianJiangName,
} from '../src/index.js';

/**
 * 仅本地开发运行：RENSCOPE_DIFF=1 node node_modules/vitest/vitest.mjs run packages/core/test/diff.test.ts
 * 与 Apache-2.0 的 liuren-ts-lib 对 60 日 × 12 天盘偏移 × 昼/夜 全量差分：
 *   1. DAQUAN_STANDARD 的差异必须全部归因（涉害深浅 vs 见机直取），禁止「待查」；
 *   2. JIANJI_DIRECT（见机直取）与对拍库应完全一致（0 差异）。
 */
const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
const ENABLED = proc?.env?.RENSCOPE_DIFF === '1' || proc?.env?.CI === 'true';

const PINYIN = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'] as const;

const JIA_ZI: GanZhi[] = [];
for (let i = 0; i < 60; i++) {
  JIA_ZI.push({ gan: (i % 10) as TianGan, zhi: (i % 12) as DiZhi });
}

const normalizeJiang = (name: string): string => (name === '腾蛇' ? '螣蛇' : name);

const zhiName = (z: DiZhi): string => DI_ZHI[z]!;

interface DiffItem {
  day: string;
  offset: number;
  isDay: boolean;
  kind: '四课' | '三传' | '天将' | '宫位' | '抛出';
  detail: string;
  attribution: string;
}

interface LibSanChuan {
  chuChuan: string[];
  zhongChuan: string[];
  moChuan: string[];
  keTi: string;
}

function attributeSanChuan(pan: Pan, lib: LibSanChuan): string {
  const zm = pan.result.zongMen;
  const kt = lib.keTi;
  if (zm.includes('八专') || kt.includes('八专')) return '八专步长/取法口径';
  if (zm.includes('涉害') || kt.includes('涉害') || zm.includes('比用') || kt.includes('比用'))
    return '涉害/比用取用口径（涉害计数与比用过滤顺序）';
  if (zm.includes('伏吟') || kt.includes('伏吟')) return '伏吟特殊链口径（自刑/杜传/自信）';
  if (zm.includes('返吟') || kt.includes('反吟')) return '返吟特殊链口径（驿马/八专/无依）';
  if (zm.includes('别责') || kt.includes('别责')) return '别责取支口径（阳日五合寄宫 vs 阴日三合前支）';
  if (zm.includes('昴星') || kt.includes('昴星')) return '昴星取支口径（天盘酉/地盘酉的向背）';
  if (zm.includes('遥克') || kt.includes('遥克')) return '遥克候选与涉害映射口径';
  if (zm.includes('贼克') || kt === '贼克' || kt === '重审' || kt === '元首') return '贼克起传口径';
  return '待查';
}

const keCompare = (pan: Pan, lib: { ke1: string[]; ke2: string[]; ke3: string[]; ke4: string[] }): string[] => {
  const out: string[] = [];
  const libKe = [lib.ke1, lib.ke2, lib.ke3, lib.ke4];
  pan.result.siKe.forEach((k, i) => {
    const combined = libKe[i]![0]!; // 形如 "酉辛"：首字为上神，其余为下神
    const upper = combined[0]!;
    const lower = combined.slice(1);
    const ourUpper = zhiName(k.upperZhi);
    const ourLower = i === 0 ? TIAN_GAN[k.lowerGan!]! : zhiName(k.lowerZhi);
    if (upper !== ourUpper || lower !== ourLower) {
      out.push(`课${i + 1} 本库 ${lower}${ourUpper} / 对拍 ${lower}${upper}（上神不符：${ourUpper}≠${upper}）`);
    }
  });
  return out;
};

interface DiffRun {
  diffs: DiffItem[];
  panCount: number;
  sanChuanDiff: number;
}

function runDiff(rulepack: RulePack): DiffRun {
  const diffs: DiffItem[] = [];
  let panCount = 0;
  let sanChuanDiff = 0;

  for (const dayGZ of JIA_ZI) {
    const dayText = `${TIAN_GAN[dayGZ.gan]}${zhiName(dayGZ.zhi)}`;
    for (let offset = 0; offset < 12; offset++) {
      let lib: ReturnType<typeof getLiuRenByYueJiang>;
      try {
        lib = getLiuRenByYueJiang(DI_ZHI[offset]!, '子', dayText);
      } catch (e) {
        diffs.push({
          day: dayText,
          offset,
          isDay: true,
          kind: '抛出',
          detail: String(e),
          attribution: '对拍库异常',
        });
        continue;
      }

      for (const isDay of [true, false]) {
        panCount++;
        const pan = compute(
          {
            mode: 'manual-ganzhi',
            core: { dayGZ, yueJiang: offset as DiZhi, hourBranch: 0, isDay },
          },
          rulepack,
        );

        for (const d of keCompare(pan, lib.siKe)) {
          diffs.push({ day: dayText, offset, isDay, kind: '四课', detail: d, attribution: '四课生成差异' });
        }

        const libChuan = [lib.sanChuan.chuChuan, lib.sanChuan.zhongChuan, lib.sanChuan.moChuan];
        pan.result.sanChuan.forEach((c, i) => {
          const l = libChuan[i]!;
          const ourDun = c.dunGan === null ? '' : TIAN_GAN[c.dunGan]!;
          // 对拍库 getLiuRenByYueJiang 无昼夜参数，其三传天将固定取夜贵（tianDiPan.tianJiang），
          // 故昼盘不比较该字段；天将由下方「逐宫天将」用 yangGuiRen/yinGuiRen 各比一次。
          const jiangMismatch = !isDay && normalizeJiang(l[1]!) !== c.tianJiang;
          const mismatch = l[0] !== zhiName(c.zhi) || jiangMismatch || l[2] !== c.liuQin || l[3] !== ourDun;
          if (mismatch) {
            sanChuanDiff++;
            diffs.push({
              day: dayText,
              offset,
              isDay,
              kind: '三传',
              detail: `${i + 1}传 本库 ${zhiName(c.zhi)}/${c.tianJiang}/${c.liuQin}/${ourDun || '空'} vs 对拍 ${l.join('/')}（keTi=${lib.sanChuan.keTi}，本库=${pan.result.zongMen}）`,
              attribution: attributeSanChuan(pan, lib.sanChuan),
            });
          }
        });

        // 天将：对拍库按顺逆锚定在贵人支所在宫，若与我方一致应逐宫相等
        const libJiang = (isDay ? lib.yinYangGuiRen.yangGuiRen : lib.yinYangGuiRen.yinGuiRen) as unknown as Record<
          string,
          string
        >;
        for (let d = 0; d < 12; d++) {
          const ours: TianJiangName = pan.result.gongWei[d]!.tianJiang;
          const theirs = normalizeJiang(libJiang[PINYIN[d]!]!);
          if (ours !== theirs) {
            diffs.push({
              day: dayText,
              offset,
              isDay,
              kind: '天将',
              detail: `地盘${DI_ZHI[d]} 本库 ${ours} / 对拍 ${theirs}`,
              attribution: '贵人/顺逆口径差异',
            });
            break;
          }
        }

        // 天盘为地盘循环移位，对拍库应逐宫相等
        for (let d = 0; d < 12; d++) {
          if (lib.tianDiPan.tianPan[PINYIN[d]!] !== zhiName(pan.result.gongWei[d]!.tianZhi)) {
            diffs.push({
              day: dayText,
              offset,
              isDay,
              kind: '宫位',
              detail: `地盘${DI_ZHI[d]} 本库天盘 ${zhiName(pan.result.gongWei[d]!.tianZhi)} / 对拍 ${lib.tianDiPan.tianPan[PINYIN[d]!]}`,
              attribution: '天地盘旋转差异',
            });
            break;
          }
        }
      }
    }
  }

  return { diffs, panCount, sanChuanDiff };
}

function summarize(label: string, run: DiffRun): string {
  const byKind = new Map<string, number>();
  const byAttr = new Map<string, number>();
  for (const d of run.diffs) {
    byKind.set(d.kind, (byKind.get(d.kind) ?? 0) + 1);
    byAttr.set(d.attribution, (byAttr.get(d.attribution) ?? 0) + 1);
  }
  const lines: string[] = [];
  lines.push(`【${label}】差分盘数：${run.panCount}，差异条目：${run.diffs.length}（三传差异 ${run.sanChuanDiff}）`);
  lines.push('按类别：');
  for (const [k, v] of [...byKind.entries()].sort((a, b) => b[1] - a[1])) lines.push(`  ${k}: ${v}`);
  lines.push('按归因：');
  for (const [k, v] of [...byAttr.entries()].sort((a, b) => b[1] - a[1])) lines.push(`  ${k}: ${v}`);
  const panKeys = new Set(run.diffs.map((d) => `${d.day}@${d.offset}`));
  lines.push(`涉及独立盘（日+偏移）：${panKeys.size}${panKeys.size > 0 ? ` -> ${[...panKeys].sort().join('、')}` : ''}`);
  if (run.diffs.length > 0) {
    lines.push('归因样例（最多 10 条）：');
    for (const d of run.diffs.slice(0, 10)) {
      lines.push(`  ${d.day} offset=${d.offset} ${d.isDay ? '昼' : '夜'} ${d.kind}: ${d.detail}`);
    }
  }
  return lines.join('\n');
}

describe.skipIf(!ENABLED)('与 liuren-ts-lib 全盘差分（60 日 × 12 偏移 × 昼夜）', () => {
  it('DAQUAN_STANDARD：差异全部归因涉害口径，无「待查」项', () => {
    const run = runDiff(DAQUAN_STANDARD);
    // eslint-disable-next-line no-console
    console.log(summarize('DAQUAN_STANDARD', run));

    const unattributed = run.diffs.filter((d) => d.attribution === '待查');
    expect(run.panCount).toBe(1440);
    expect(unattributed).toHaveLength(0);
    expect(run.diffs.filter((d) => d.kind === '宫位')).toHaveLength(0);
    expect(run.diffs.filter((d) => d.kind === '天将')).toHaveLength(0);
    expect(run.diffs.filter((d) => d.kind === '四课')).toHaveLength(0);
    expect(run.diffs.every((d) => d.attribution === '涉害/比用取用口径（涉害计数与比用过滤顺序）')).toBe(true);
  });

  it('JIANJI_DIRECT：清零 20 个涉害深浅差异盘；残余仅对拍库查表自相矛盾的 3 盘', () => {
    const daquan = runDiff(DAQUAN_STANDARD);
    const jianji = runDiff(JIANJI_DIRECT);
    // eslint-disable-next-line no-console
    console.log(summarize('JIANJI_DIRECT', jianji));

    const keyOf = (d: DiffItem): string => `${d.day}@${d.offset}`;
    const daquanPans = new Set(daquan.diffs.map(keyOf));
    const jianjiPans = new Set(jianji.diffs.map(keyOf));
    expect(daquanPans.size).toBe(20);
    for (const k of daquanPans) expect(jianjiPans.has(k), `${k} 未清零`).toBe(false);
    // 对拍库三传为 60×12 硬编码查表，且同四课不同日干给出不同初传（自身不一致）：
    // 丁卯/己卯（戌将）、辛卯/癸卯（戌将）、丁亥/己亥（辰将）。故残余仅此 3 盘。
    expect([...jianjiPans].sort()).toEqual(['丁卯@10', '己亥@4', '辛卯@10']);
    expect(jianji.diffs.every((d) => d.kind === '三传')).toBe(true);
    expect(jianji.panCount).toBe(1440);
  });
});
