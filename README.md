<div align="center">

# 观壬 · RenScope

**纯前端、离线单文件、可溯源与可复现的大六壬排盘与复盘工具**

[简体中文](README.md) · [繁體中文](README.zh-TW.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-9a3412.svg)](LICENSE)
[![Zero Backend](https://img.shields.io/badge/Backend-None%20(100%25%20Local)-1a7f37.svg)](#隐私安全与合规边界)
[![Single File](https://img.shields.io/badge/Dist-782.2%20KB%20index.html-0969da.svg)](#测试与体验网址)
[![Tests](https://img.shields.io/badge/Vitest-147%20passed%20%2B%202%20diff-1a7f37.svg)](#质量门禁与实测数据)
[![E2E](https://img.shields.io/badge/Chrome%20E2E-17%2F17%20(http%20%26%20file)-1a7f37.svg)](#质量门禁与实测数据)

</div>

> **一句话定义（TL;DR）**：**观壬（RenScope）** 是一款完全运行于浏览器本地的现代大六壬（Da Liu Ren）排盘、推演溯源与课例复盘系统。它不依赖任何后端服务器，最终构建为单个 **782.2 KB** 的离线 `index.html` 文件；内核算法 100% 自研并基于《六壬大全》等公有领域典籍建立参数化口径包（`RulePack`），每一张盘局均通过 `SHA-256` 不可变快照锁定，配有九宗门推演轨迹解释、原创离线参考批语、防篡改 IndexedDB 档案库与高清 PNG 长图导出能力。

---

## 目录

- [测试与体验网址](#测试与体验网址)
- [项目来龙去脉：为什么做「观壬 · RenScope」？](#项目来龙去脉为什么做观壬--renscope)
- [核心特性总览](#核心特性总览)
- [算法严谨性与流派口径说明](#算法严谨性与流派口径说明)
- [技术架构与仓库目录](#技术架构与仓库目录)
- [隐私安全与合规边界](#隐私安全与合规边界)
- [质量门禁与实测数据](#质量门禁与实测数据)
- [快速开始：本地使用、开发与托管部署](#快速开始本地使用开发与托管部署)
- [常见问题（FAQ）](#常见问题faq)
- [开源协议与免责声明](#开源协议与免责声明)

---

## 测试与体验网址

| 使用 / 测试场景 | 访问地址 / 获取方式 | 说明 |
|---|---|---|
| **在线测试网址（Web Preview）** | [https://peteliao.github.io/RenScope/](https://peteliao.github.io/RenScope/) | GitHub Pages 纯静态测试地址（已启用并自动部署） |
| **单文件离线发行包** | [下载 index.html（782.2 KB）](https://github.com/Peteliao/RenScope/releases/download/v1.0/index.html) / [Releases](https://github.com/Peteliao/RenScope/releases) | 单文件 HTML，下载到本地后断网双击即可完整运行 |
| **本地 HTTP 测试网址** | `http://localhost:4173/` | 在项目根目录执行 `npm run build:web && npm run preview -w @daliuren/web` 启动本地预览 |
| **本地 `file://` 离线测试地址** | `file:///<你的本地路径>/RenScope/apps/web/dist/index.html` | 已通过真实无头 Chrome 双协议 17/17 步实测，支持本地直接打开排盘、存档与导出长图 |

> **移动端小提示**：桌面端 Chrome / Edge 通过 `file://` 双击打开即可正常使用 IndexedDB 持久化存档；部分手机浏览器对本地 `file://` 协议的持久存储权限限制较严，移动端长期使用建议访问在线静态托管网址（如 GitHub Pages）。

---

## 项目来龙去脉：为什么做「观壬 · RenScope」？

市面上的大六壬排盘软件与开源库并不少，但长期存在五个工程与术数痛点，促使我们从零构建 **RenScope**：

1. **后端上传与隐私隐忧**：传统在线排盘工具常将占问事由、生辰行年与个人复盘笔记上传至云端；而占卜记录往往高度私密，理应 100% 留在本机。
2. **规则黑箱与不可复现**：绝大多数排盘库不暴露流派参数，一旦底层历法库或代码升级，以前保存的历史盘例重新打开竟会“静默变盘”，导致长期复盘笔记失去依据。
3. **底层算法隐蔽缺陷与自相矛盾**：我们在开发初期引入某知名开源六壬库（`liuren-ts-lib`）做全空间差分测试时，实证发现其三传核心竟基于 `60 × 12` 硬编码查表，甚至在**四课完全相同**的日辰（如丁卯 vs 己卯）下给出自相矛盾的初传；而部分软件在第一课生克上错将“日干寄宫五行”代替“日干五行”，或混用八字人元藏干与六壬十干寄宫，造成大批盘例误排。
4. **开源许可证传染风险**：部分现成前端排盘参考仓库采用 **AGPL-3.0** 协议，直接打包会传染整个前端发布物；现代点校图解版书籍亦存在文本版权限制。
5. **去魅化与可读性平衡**：许多工具要么只给冷冰冰的地支符号让初学者无从下手，要么强行输出“大吉/大凶”的江湖断语误导判断。

### 演进历程（M0 – M6 与工程治理加固）

1. **M0 口径与合规基座**：确立“纯前端、零后端、零 AGPL/GPL 依赖、流派参数化”原则，以公有领域《六壬大全》（明·郭载騋辑）为核心底本，参照《大六壬指南》《御定六壬直指》建立可配参数模型。
2. **M1 自研核心引擎（`@daliuren/core`）**：独立完成天地盘、四课去重、九宗门有序判定链、十二天将、旬空遁干、旺相休囚、十二长生与行年计算，并跑通 **17,280 盘**（60 甲子日 × 12 月将 × 12 占时 × 昼夜）全空间属性不变量测试，同时纠偏伏吟自刑与卯子刑回头等古法细节。
3. **M2 历法与真太阳时契约（`@daliuren/calendar`）**：基于 MIT 协议的 `tyme4ts` 封装 `CalendarPort`，通过真实天文节气时刻验证其东八区时区基准并统一换算为 UTC 毫秒；严格分离**中气换月将**与**节令换月建**；实现 Spencer 均时差真太阳时（不受夏令时污染）、`23:00 / 00:00` 子时换日与报数活时，并完成 `1900–2100` 年共 **73,414 日**与独立儒略日公式逐日对拍。
4. **M3 传统方盘与交互界面**：打造上南下北（午上子下、卯左酉右）的 4×4 CSS Grid 传统方盘与右起 `4|3|2|1` 四课布局；实现地支刑冲合害破空多维高亮联动（强制配文字符号而非仅靠颜色）、口径徽标与 `Pan.trace` 推演轨迹抽屉（回答“为什么初传是它”）。
5. **M4 不可变档案库与安全导出**：引入 Dexie（IndexedDB）将不可变盘快照 `pans` 与用户笔记 `cases` 分表存储；落地零信任 JSON 导入校验、跨版本盘面语义自检、同 hash/同 id 防覆盖与 SHA-256 篡改告警；集成 `html-to-image` 离线长图导出与带 `<user_question>` 防注入定界符的结构化 AI Prompt 生成器。
6. **M5 知识层与单文件严格 CSP 交付**：补全勘误后的岁/干/支/月四族神煞、多类经典课体判定、公有领域十二天将/月将类象抽屉，并通过 `vite-plugin-singlefile` 与构建后脚本注入精确到脚本 SHA-256 的严格 CSP 策略。
7. **M6 离线参考批语与高/中优先级加固**：在不改动 `Pan.hash` 快照契约的前提下新增纯只读 `interpretPan` 离线批语引擎（完全采用原创平实白话，零版权争议）；随后完成全库代码摸排，补齐自定义口径参数 `paramsHash` 版本派生、手动六十甲子奇偶联动、无障碍焦点圈禁与 `inert` 支持、繁简映射自动化防漏字校验及 CI 流水线。

---

## 核心特性总览

| 模块 | 核心能力 | 工程亮点 |
|---|---|---|
| **四级输入模式** | `当前时刻` / `指定时刻` / `报数活时` / `手动干支` 并列作为一级入口 | 支持 `1900–2100` 边界提示、`1986–1991` 中国夏令时警告、真太阳时与六十甲子奇偶合法性校验 |
| **参数化口径（`RulePack`）** | 内置《六壬大全》标准口径与见机直取参照口径，支持自由组合子时换日、交节换将、真太阳时、昼夜划分、贵人诀、辰戌避忌、涉害口径、八专步长与旺衰方式 | 参数偏离预设时自动基于规范化参数哈希派生版本号与 `paramsHash`；盘面顶栏常驻口径徽标，绝不“暗箱换算” |
| **传统 4×4 方盘与联动** | 上南下北、左东右西 12 宫天地盘 + 传统右起四课 + 三传（遁干/六亲/天将/旺相） | 点击任一地支联动标出六冲、六合、三合、三刑、六破、六害、旬空；开关神煞/长生/遁干等图层时核心盘面**零坐标跳动** |
| **推演轨迹抽屉（Trace）** | 完整记录九宗门分支判定每一步的匹配结果与原因 | 直观解答“为何不取贼克而入涉害”“为何取初传此支” |
| **离线参考批语（M6）** | 涵盖宗门主调、课体释义、三传动态走位（旺相/旬空/六亲/天将临宫）、主客结构局法、应期线索与占问关键词导航 | 纯只读派生函数 `interpretPan`，**不改写 `Pan.hash`**，历史旧盘打开即看批语；无绝对吉凶宿命断语 |
| **本机档案与防篡改导入** | IndexedDB 分表保存快照（`pans`）与复盘笔记/标签/应验反馈（`cases`） | 保留首次 `savedAt`，同 hash/同 id 不覆盖本地笔记；导入自动重算 SHA-256 与盘面语义一致性，异常明确告警或事务回滚 |
| **长图导出 & AI Prompt** | 一键生成高清 PNG 盘面长图（可选隐去占问事由或附带总评摘要）；一键复制结构化 Prompt 给外部大模型 | 纯系统字体栈离线导出不缺字；Prompt 采用安全标签定界并转义用户输入，防御 Prompt 注入 |
| **繁简双语界面** | 支持简体中文 / 繁體中文实时切换 | 构建内置 `check:trad` 自动化脚本比对词库，杜绝新增界面文案漏转繁体 |

---

## 算法严谨性与流派口径说明

观壬在核心算法层逐一解决了传统大六壬编程中最易出错的细节，并将流派差异全部显式参数化：

1. **第一课生克主体**：定宫位使用日干寄宫（甲寅、乙辰、丙戊巳、丁己未、庚申、辛戌、壬亥、癸丑），但**第一课五行生克必须用「日干五行」对比「干上神五行」**（否则乙、丁、戊、辛、癸日伏吟与多组贼克全盘皆错）。
2. **四课去重与别责门槛**：先对完全同位的课（如 `干上神 === 日支` 导致的课二与课三同位）执行去重后再统计贼克，避免单贼误入比用；去重后三课不备且无克无遥克方入别责，且**阴日别责直接取三合前支本支**（不取其上神）。
3. **涉害计数与裁决链**：支持配置 `countMode`（默认《六壬大全》`matched-dir`：下贼上计受克，上克下计去克；可选 `victim-only`）、是否计入十干寄宫（仅用六壬十干寄宫，剔除误混的八字人元藏干）、起止宫包含方式，以及有序 `tieBreak` 链（默认 `depth -> meng -> zhong -> gan-yang-zhi-yin`）。
4. **八专与伏吟特殊链**：
   * `baZhuanStep` 默认为 `2`（含本位顺/逆数三位，经《大全》甲寅辰时丑将取丑、丁未返吟取巳等实例实证），亦支持切换为 `3`（不含本位）。
   * 伏吟链补全了**乙日伏吟有克且初传辰自刑→中传取支上神**，以及**丁卯/己卯/辛卯三日 `卯→子→卯` 刑回头→末传取中冲午**（杜传格）。
5. **节令与中气严格分离**：月将（`yueJiang`）按**中气**过宫（大寒起子、雨水起亥……），神煞月建（`yueJian`）与旺相休囚按**节令**切换（立春建寅、惊蛰建卯……），并在 M5 修正了典籍常见错漏（天德十一月取**巽/巳**而非“己”、死神补全第 12 位**辰**、天干神煞与四维卦映射至十二宫）。
6. **地方真太阳时**：直接基于 `UTC_ms + lng/15` 叠加 Spencer 1971 傅里叶均时差公式求算，彻底免疫时区整点偏差与历史夏令时污染。

<details>
<summary>展开查看默认 RulePack（daquan-standard）完整参数表</summary>

| 参数项 | 可选值 | 默认值（《六壬大全》标准口径） |
|---|---|---|
| `yueJiangSwitch` | `zhongqi-instant` / `zhongqi-day-start` | `zhongqi-instant`（中气交节精确时刻换将） |
| `zishiDay` | `23:00` / `00:00` | `23:00`（晚子时 23:00 起换次日干支） |
| `solarTime` | `clock` / `true-solar` | `clock`（钟表时；开启真太阳时须提供经度） |
| `dayNight` | `branch` / `sun-altitude` | `branch`（卯—申为昼，酉—寅为夜） |
| `guiRen` | `jia-wu-geng-niu-yang` / `jia-yang-wu-geng-niu` | `jia-wu-geng-niu-yang`（甲戊庚牛羊） |
| `guiRenChenXu` | `allow-chen-xu` / `chong-wei-shen` | `allow-chen-xu`（照排入狱；可选《大全》斜冲辰→申/戌→寅） |
| `sheHai` | `countMode` / `includeJiGong` / 起止宫 / `tieBreak` | `matched-dir` + 计寄宫 + 含起不含止 + 深浅→见机→察微→缀瑕 |
| `baZhuanStep` | `2` / `3` | `2`（含本位顺逆数三位） |
| `fanYinBaZhuan` | `ba-zhuan` / `yi-ma` | `ba-zhuan`（丁未/己未返吟无克归八专） |
| `wangXiangMode` | `four-seasons` / `siji-earth` | `four-seasons`（四季当令五行旺相） |

</details>

---

## 技术架构与仓库目录

采用 **npm workspaces** 管理纯函数核心层、历法适配层与前端应用层，确保 `core` 零 DOM、零随机、零外部时钟依赖，可在 Node 与浏览器 100% 同构执行。

```text
RenScope/
├── package.json                      # workspace 与全局校验脚本
├── package-lock.json                 # 锁死全部依赖树
├── LICENSE                           # MIT 开源许可证
├── README.md / README.zh-TW.md       # 简繁体说明文档
├── .github/workflows/ci.yml          # CI 自动化门禁流水线
├── docs/
│   └── DEPENDENCY-LICENSES.md        # 全依赖树 LICENSE 审计报告
├── scripts/
│   ├── run-vitest.mjs                # 规范化 Windows 盘符大小写的 Vitest 入口
│   ├── make-trad-map.mjs             # 繁简映射生成与漏字校验（check:trad）
│   ├── verify-single-file.mjs        # 单文件外链/srcset/CSS url()/CSP 哈希校验
│   └── license-audit.mjs             # package-lock 全依赖树许可证审计
├── packages/
│   ├── core/                         # 【纯函数核心层】零 DOM / 零网络 / 零随机
│   │   ├── src/
│   │   │   ├── types.ts              # Pan, RulePack, CaseRecord 等强类型契约
│   │   │   ├── constants.ts          # 十干寄宫、贵人、刑冲合害破、长生、月将码表
│   │   │   ├── relations.ts          # 五行生克、旺相、六亲、旬空遁干、行年
│   │   │   ├── sike.ts               # 天地盘与四课构建、去重判定
│   │   │   ├── jiuzongmen.ts         # 九宗门决策树与 trace 推演记录
│   │   │   ├── tianjiang.ts          # 十二天将安放
│   │   │   ├── keti.ts               # 扩展课体识别器
│   │   │   ├── shensha.ts            # 岁/干/支/月四族神煞
│   │   │   ├── reading.ts            # M6 纯只读离线参考批语生成器
│   │   │   ├── canonical.ts          # 规范化 JSON 与自研 SHA-256
│   │   │   ├── rulepacks.ts          # 预设 RulePack 与自定义参数版本派生
│   │   │   └── index.ts              # 对外导出 compute / interpretPan 等
│   │   └── test/                     # gold / prop / reading / shensha / keti / diff
│   └── calendar/                     # 【历法适配层】CalendarPort
│       ├── src/
│       │   ├── port.ts               # CalendarPort 统一解析接口（1900–2100）
│       │   ├── tyme-adapter.ts       # tyme4ts 节气转 UTC 毫秒与月将/月建/年柱映射
│       │   ├── solar.ts              # Spencer 均时差真太阳时与太阳高度角
│       │   ├── tz.ts                 # Intl IANA 时区墙钟互转与历史夏令时提示
│       │   └── number-cast.ts        # 报数活时转换（尊重 dayNight 口径）
│       └── test/boundary.test.ts     # 73,414 日历法与节气边界测试
└── apps/
    └── web/                          # 【前端 UI 与本地持久化层】
        ├── dist/index.html           # 构建生成的离线单文件交付物（782.2 KB）
        ├── scripts/
        │   ├── inject-csp.mjs        # 构建后计算内联脚本 SHA-256 并注入严格 CSP
        │   └── e2e-chrome.mjs        # 动态端口 Chrome 无头 http:// & file:// 双协议 E2E
        └── src/
            ├── store/                # Dexie 分表 db / archive / sanitize / prompt
            ├── lib/                  # build-pan / dialog(focus trap+inert) / export-image / ring
            ├── data/                 # 繁简映射表与天将/月将类象词典
            └── components/           # SquarePan / InputPanel / RulePanel / TraceDrawer / ReadingDrawer / LexiconDrawer / ArchivePanel / ExportPoster / PrivacyModal
```

---

## 隐私安全与合规边界

* **严格内容安全策略（CSP）**：单文件产物内置：
  ```text
  default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; script-src 'sha256-<构建期自动计算>'; connect-src 'none'; base-uri 'none'; form-action 'none'
  ```
  * 不含脚本 `unsafe-inline`；`connect-src 'none'` 从浏览器内核层面彻底封死任何外发网络请求；`base-uri 'none'` 与 `form-action 'none'` 堵死基址劫持与表单外泄。
  * 注：`frame-ancestors 'none'` 依 W3C 规范在 `<meta>` 中会被忽略，需通过 HTTP 响应头下发（见下方部署说明）。
* **零 XSS 攻击面**：全工程禁用 `dangerouslySetInnerHTML`、`innerHTML`、`eval`、`new Function`。
* **干净的开源许可证谱系**：全树审计 **10 个运行时依赖包 + 92 个开发期依赖包**，**0 GPL / AGPL 传染性依赖**；关键运行时依赖包括 `tyme4ts`（MIT）、`dexie`（Apache-2.0）、`react` / `react-dom`（MIT）与 `html-to-image`（MIT）。

---

## 质量门禁与实测数据

| 门禁项 | 实测结果 | 覆盖内容 |
|---|---|---|
| **TypeScript 类型检查** | `0` 错误 | `core`、`calendar`、`web` 三包 strict 模式全过 |
| **Vitest 单元测试与属性测试** | **147 通过 / 2 跳过**（另显式运行对拍 `2/2` 通过） | 17,280 盘全空间不变量；73,414 日历法与儒略日对拍；节气/夏令时/非东八区边界；九宗门黄金课例；神煞长度值域锁定；扩展课体正反用例；批语不可变性与导入篡改拦截回滚 |
| **繁简文本校验** | `npm run check:trad` 通过 | 确保繁体界面下不存在未映射的简体字漏网 |
| **单文件产物体积与审计** | **782.2 KB**，0 外部资源 | `verify-single-file.mjs` 扫描 `src`/`href`/`srcset`/CSS `url()` 及 CSP SHA-256 一致性全过 |
| **真实 Chrome 双协议 E2E** | **`http://` 与 `file://` 均 17/17 通过** | 0 外部网络请求、0 CSP 违规、0 `console.error`/异常；`360px` 与 `1440px` 零横向溢出；方盘切换图层零跳动；PNG 导出、Prompt 复制、导入防覆盖、Tablist 方向键与弹窗焦点圈禁全部实测通过 |

---

## 快速开始：本地使用、开发与托管部署

### 1. 直接离线使用（普通用户）
直接下载 [v1.0 单文件 index.html](https://github.com/Peteliao/RenScope/releases/download/v1.0/index.html)（或 [Releases 页面](https://github.com/Peteliao/RenScope/releases)其他版本附件），**无需安装 Node.js 或任何依赖，断网状态用 Chrome / Edge 双击即可使用**。

### 2. 本地开发与全量复现（开发者）
环境要求：**Node.js >= 22.12（建议 22.17）**、**Chrome / Edge**（仅运行无头 E2E 时需要）。

```bash
# 1. 克隆仓库并安装依赖
git clone https://github.com/Peteliao/RenScope.git
cd RenScope
npm ci

# 2. 运行全量质量门禁
npm run typecheck
npm test
npm run check:trad
npm run build:web && npm run verify:single
npm run e2e:chrome

# 3. （可选）运行与外部开源库 liuren-ts-lib 的全盘差分对拍
RENSCOPE_DIFF=1 node scripts/run-vitest.mjs run packages/core/test/diff.test.ts

# 4. （可选）启动本地 HTTP 预览服务器 -> 访问 http://localhost:4173/
npm run preview -w @daliuren/web
```

> **Windows 环境排查提示**：若本机装有 Bun 且 `PATH` 中 `.bun\bin\node.cmd` 排在真实 `nodejs` 之前，直接调用 `npm run` 可能触发 `bun.exe` 垫片报错。将真实 Node 安装目录前置即可正常执行（例如：`PATH="/d/Program Files/nodejs:$PATH" npm test`）。

### 3. 静态托管与 HTTP 安全头建议
可将 `apps/web/dist/index.html` 直接部署到 GitHub Pages、Cloudflare Pages、Vercel 或 Nginx。若托管平台支持自定义响应头（如 Cloudflare Pages `_headers` 或 Nginx），建议额外追加防嵌套点击劫持响应头：

```text
/*
  X-Frame-Options: DENY
  Content-Security-Policy: frame-ancestors 'none'
```

---

## 常见问题（FAQ）

<details open>
<summary><b>Q1：为什么不同大六壬软件排出的三传有时不一样？</b></summary>

常见差异并非算错，而是**流派口径参数未公开**所致，主要集中在：
1. **涉害法**：《六壬大全》先算涉害深浅（贼计受克、克计去克，并计十干寄宫），平手再论见机（孟）、察微（仲）、缀瑕（阳干阴支）；而部分近代简化程序跳过深浅直接按四孟四仲裁决。
2. **八专法**：含本位顺逆数三位（步长 `2`，如《大全》《指南》《直指》主流实例）与不含本位数三神（步长 `3`）之分。
3. **历法边界**：子时 `23:00` 还是 `00:00` 换日、交节精确时刻还是当日 0 点换月将、钟表时还是真太阳时、以及按占时地支还是太阳高度角划分昼夜。

**RenScope 把以上所有差异全部显式参数化并在盘面常驻展示**，且允许一键切换并自动派生版本号指纹。
</details>

<details open>
<summary><b>Q2：为什么大六壬第一课的生克要用“日干五行”而不是“寄宫地支五行”？</b></summary>

大六壬四课中，第一课下神为**日干**（只是在天盘上借寄宫宫位起上神）。例如**乙木寄辰土**，若误用寄宫辰土对比上神，乙日伏吟课一变成“土对土无克”，而正统《六壬大全》中乙日（乙木克辰土）与癸日（丑土克癸水）伏吟均为“伏吟有克（不虞格）”。RenScope 在核心层严格以 `GAN_WUXING[dayGan]` 判定第一课贼克。
</details>

<details open>
<summary><b>Q3：以前存的历史盘例，会因为软件或口径升级而改变吗？</b></summary>

**不会。** 观壬采用不可变快照设计：每次存档把完整的输入、口径参数、盘面结果及规范化 `SHA-256` 存入 IndexedDB `pans` 表，复盘笔记单独存放在 `cases` 表中。修改笔记或切换全局口径都不改变已存历史盘；只有当你主动点击**「按当前口径重排」**时才会生成一份全新快照并完整保留旧盘。若导入的是 `1.2.0` 之前导出的旧格式快照，可能因缺少新版课体/神煞而被标注「非本程序盘面」，仍可只读打开，不影响历史盘本身。
</details>

<details open>
<summary><b>Q4：软件为什么提供“离线参考批语”的同时，还坚持不做“大吉/大凶”自动打分？</b></summary>

大六壬极具语境依赖性——同一个盘面在问求职、问病、问追债、问诉讼时取用的类神和吉凶结论截然相反。因此观壬的离线批语聚焦于**结构化象意梳理**（宗门机理、课体含义、三传旺衰空亡与天将临宫、主客局法命中与应期线索），帮助你理性理顺脉络；遇到复杂背景时，可使用内置防注入模板一键复制 Prompt 交由外部大模型综合研判。
</details>

---

## 开源协议与免责声明

* **开源协议**：本项目基于 [MIT License](LICENSE) 开源发布。
* **免责声明**：本工具仅用于传统文化研究、算法验证与个人思考复盘记录，所有排盘结果、离线批语与 AI 提示词参考均不构成医疗、法律、投资或人生重大决策建议。
