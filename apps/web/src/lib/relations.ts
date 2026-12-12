import {
  DI_ZHI,
  XING_MAP,
  ZI_XING_SET,
  chongZhi,
  haiZhi,
  heZhi,
  poZhi,
  type DiZhi,
} from '@daliuren/core';

export interface RelationRow {
  label: string;
  value: string;
}

export interface ClickRelations {
  /** 以地盘支为键的关系标签（用于宫位角标） */
  tags: Map<number, string[]>;
  rows: RelationRow[];
  highlight: Set<number>;
}

const SAN_HE: readonly (readonly DiZhi[])[] = [
  [0, 4, 8], // 申子辰
  [11, 3, 7], // 亥卯未
  [2, 6, 10], // 寅午戌
  [5, 9, 1], // 巳酉丑
];
const HE_NAMES = ['水局', '木局', '火局', '金局'] as const;

const zhi = (z: DiZhi): string => DI_ZHI[z]!;

export function computeClickRelations(selected: DiZhi, kongWang: readonly [DiZhi, DiZhi]): ClickRelations {
  const tags = new Map<number, string[]>();
  const add = (z: DiZhi, tag: string): void => {
    const list = tags.get(z) ?? [];
    list.push(tag);
    tags.set(z, list);
  };
  const highlight = new Set<number>();

  const chong = chongZhi(selected);
  add(chong, '冲');
  highlight.add(chong);

  const he = heZhi(selected);
  add(he, '合');
  highlight.add(he);

  const groupIdx = SAN_HE.findIndex((g) => g.includes(selected));
  const group = groupIdx >= 0 ? SAN_HE[groupIdx]! : [];
  for (const z of group) {
    if (z !== selected) add(z, '三合');
    highlight.add(z);
  }

  const xingOut = XING_MAP[selected]!;
  const xingIn: DiZhi[] = [];
  for (let i = 0; i < 12; i++) {
    if (XING_MAP[i] === selected) xingIn.push(i as DiZhi);
  }
  add(xingOut, '刑');
  highlight.add(xingOut);
  for (const z of xingIn) {
    add(z, '刑');
    highlight.add(z);
  }
  if (ZI_XING_SET.has(selected)) {
    add(selected, '自刑');
  }

  const po = poZhi(selected);
  add(po, '破');
  highlight.add(po);

  const hai = haiZhi(selected);
  add(hai, '害');
  highlight.add(hai);

  const xingText =
    ZI_XING_SET.has(selected)
      ? `${zhi(selected)}自刑（并刑${zhi(xingOut)}${xingIn.length > 0 ? `，受${xingIn.map(zhi).join('、')}刑` : ''}）`
      : `刑${zhi(xingOut)}${xingIn.length > 0 ? `，受${xingIn.map(zhi).join('、')}刑` : ''}`;

  const rows: RelationRow[] = [
    { label: '六冲', value: zhi(chong) },
    { label: '六合', value: zhi(he) },
    {
      label: '三合',
      value: groupIdx >= 0 ? `${group.map(zhi).join('')}（${HE_NAMES[groupIdx]}）` : '—',
    },
    { label: '三刑', value: xingText },
    { label: '六破', value: zhi(po) },
    { label: '六害', value: zhi(hai) },
    { label: '旬空', value: `${zhi(kongWang[0])}${zhi(kongWang[1])}（天盘/三传）` },
  ];

  return { tags, rows, highlight };
}
