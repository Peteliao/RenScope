import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/* 1. 收集应用实际用字 */
const chars = new Set();
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts')) {
      for (const ch of readFileSync(p, 'utf8')) {
        const code = ch.codePointAt(0);
        if (code >= 0x4e00 && code <= 0x9fff) chars.add(ch);
      }
    }
  }
}
walk('apps/web/src');
walk('packages/core/src');

/* 2. 解析 OpenCC 单字表（Apache-2.0），取首选 */
const table = new Map();
for (const line of readFileSync('scripts/vendor/OpenCC-STCharacters.txt', 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const [k, v] = line.split('\t');
  if (k && v) table.set(k, v.split(' ')[0]);
}

/* 3. 领域例外：避免单字映射错误（六壬术语与常见多形字） */
const OVERRIDES = new Map([
  ['干', '干'], // 天干、日干、干支、干上：传统不作「乾/幹」
  ['占', '占'], // 占问、占时：传统不作「佔」
  ['征', '征'], // 征行：行程义，保留征；吉征另词例外
  ['云', '雲'], // 应用内「云」皆云雾义（乘云、游江乘云）
  ['斗', '鬥'], // 争斗、斗讼、斗口角
  ['松', '鬆'], // 松动、偏松
  ['冲', '沖'], // 六冲、相冲（六壬通用沖）
  ['里', '裡'],
  ['钟', '鐘'],
  ['账', '帳'],
  ['签', '簽'], // 标签以词例外处理
  ['台', '臺'],
  ['只', '只'],
  ['向', '向'],
  ['才', '才'],
  ['舍', '舍'],
  ['卷', '卷'],
  ['别', '別'],
  ['历', '歷'], // 农历/公历以词例外处理
  ['发', '發'],
  ['复', '復'], // 复制/重复以词例外处理
  ['后', '後'], // 天后以词例外保护
]);

const keys = [];
const vals = [];
for (const ch of [...chars].sort((a, b) => a.codePointAt(0) - b.codePointAt(0))) {
  const preferred = OVERRIDES.has(ch) ? OVERRIDES.get(ch) : table.get(ch);
  if (!preferred || preferred === ch) continue;
  if ([...preferred].length !== 1) throw new Error('非单字映射: ' + ch + ' -> ' + preferred);
  keys.push(ch);
  vals.push(preferred);
}

const header = `/**
 * 简→繁单字映射（自动生成，勿手改）。
 * 来源：OpenCC STCharacters（Apache-2.0, https://github.com/BYVoid/OpenCC），
 * 已裁剪至本应用实际用字，并叠加六壬术语与多形字的人工例外（见 scripts/_gen-trad-map.mjs）。
 * 多字词例外另见 lib/trad.ts 的 PHRASES。
 */
`;

const body =
  header +
  `export const S2T_FROM = '${keys.join('')}';\n` +
  `export const S2T_TO = '${vals.join('')}';\n`;

const target = 'apps/web/src/lib/trad-map.ts';
if (process.argv.includes('--check')) {
  const current = readFileSync(target, 'utf8');
  if (current !== body) {
    process.stderr.write('繁简映射已过期：请运行 node scripts/make-trad-map.mjs 重新生成\n');
    process.exit(1);
  }
  console.log('繁简映射校验通过：entries:', keys.length);
} else {
  writeFileSync(target, body, 'utf8');
  console.log('entries:', keys.length, '; file bytes:', Buffer.byteLength(body));
}
