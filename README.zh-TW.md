<div align="center">

# 觀壬 · RenScope

**純前端、離線單檔案、可溯源與可重現的大六壬排盤與覆盤工具**

[简体中文](README.md) · [繁體中文](README.zh-TW.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-9a3412.svg)](LICENSE)
[![Zero Backend](https://img.shields.io/badge/Backend-None%20(100%25%20Local)-1a7f37.svg)](#隱私安全與合規邊界)
[![Single File](https://img.shields.io/badge/Dist-782.2%20KB%20index.html-0969da.svg)](#測試與體驗網址)
[![Tests](https://img.shields.io/badge/Vitest-147%20passed%20%2B%202%20diff-1a7f37.svg)](#品質門檻與實測數據)
[![E2E](https://img.shields.io/badge/Chrome%20E2E-17%2F17%20(http%20%26%20file)-1a7f37.svg)](#品質門檻與實測數據)

</div>

> **一句話定義（TL;DR）**：**觀壬（RenScope）** 是一款完全運行於瀏覽器本機的現代大六壬（Da Liu Ren）排盤、推演溯源與課例覆盤系統。它不依賴任何後端伺服器，最終建置為單個 **782.2 KB** 的離線 `index.html` 檔案；核心演算法 100% 自研並基於《六壬大全》等公有領域典籍建立參數化口徑包（`RulePack`），每一張盤局皆透過 `SHA-256` 不可變快照鎖定，附帶九宗門推演軌跡解釋、原創離線參考批語、防竄改 IndexedDB 檔案庫與高畫質 PNG 長圖匯出功能。

---

## 目錄

- [測試與體驗網址](#測試與體驗網址)
- [專案來龍去脈：為什麼做「觀壬 · RenScope」？](#專案來龍去脈為什麼做觀壬--renscope)
- [核心功能總覽](#核心功能總覽)
- [演算法嚴謹性與流派口徑說明](#演算法嚴謹性與流派口徑說明)
- [技術架構與專案目錄](#技術架構與專案目錄)
- [隱私安全與合規邊界](#隱私安全與合規邊界)
- [品質門檻與實測數據](#品質門檻與實測數據)
- [快速開始：本機使用、開發與靜態託管](#快速開始本機使用開發與靜態託管)
- [常見問題（FAQ）](#常見問題faq)
- [開源授權與免責聲明](#開源授權與免責聲明)

---

## 測試與體驗網址

| 使用 / 測試場景 | 存取位址 / 取得方式 | 說明 |
|---|---|---|
| **線上測試網址（Web Preview）** | [https://peteliao.github.io/RenScope/](https://peteliao.github.io/RenScope/) | GitHub Pages 純靜態測試位址（已啟用並自動部署） |
| **單檔案離線發行包** | [下載 index.html（782.2 KB）](https://github.com/Peteliao/RenScope/releases/download/v1.0/index.html) / [Releases](https://github.com/Peteliao/RenScope/releases) | 單檔案 HTML，下載至本機後斷網雙擊即可完整運行 |
| **本機 HTTP 測試網址** | `http://localhost:4173/` | 於專案根目錄執行 `npm run build:web && npm run preview -w @daliuren/web` 啟動本機預覽 |
| **本機 `file://` 離線測試位址** | `file:///<你的本機路徑>/RenScope/apps/web/dist/index.html` | 已通過真實無頭 Chrome 雙協議 17/17 步實測，支援本機直接開啟排盤、存檔與匯出長圖 |

> **行動裝置提示**：桌面端 Chrome / Edge 透過 `file://` 雙擊開啟即可正常使用 IndexedDB 持久化存檔；部分手機瀏覽器對本機 `file://` 協議的持久儲存權限限制較嚴，行動端長期使用建議存取線上靜態託管網址（如 GitHub Pages）。

---

## 專案來龍去脈：為什麼做「觀壬 · RenScope」？

市面上的大六壬排盤軟體與開源函式庫並不少，但長期存在五項工程與術數痛點，促使我們從零打造 **RenScope**：

1. **後端上傳與隱私疑慮**：傳統線上排盤工具常將占問事由、生辰行年與個人覆盤筆記上傳至雲端；然而占卜紀錄往往高度私密，理應 100% 留存於使用者本機。
2. **規則黑箱與不可重現**：多數排盤庫不開放流派參數，一旦底層曆法庫或程式版本升級，先前儲存的歷史課例重新開啟竟會「靜默變盤」，導致長期覆盤筆記失去依據。
3. **底層演算法隱蔽缺陷與自相矛盾**：我們在開發初期引入某知名開源六壬庫（`liuren-ts-lib`）進行全空間差分測試時，實證發現其三傳核心竟基於 `60 × 12` 硬編碼查表，甚至在**四課完全相同**的日辰（如丁卯 vs 己卯）下給出自相矛盾的初傳；而部分軟體在第一課生剋上誤以「日干寄宮五行」取代「日干五行」，或混用八字人元藏干與六壬十干寄宮，造成大量課例誤排。
4. **開源授權條款傳染風險**：部分現成前端排盤參考專案採用 **AGPL-3.0** 授權，直接打包將波及整個前端產物；現代點校圖解版書籍亦存在文本版權限制。
5. **去魅化與可讀性平衡**：許多工具不是只列出冰冷的地支符號讓初學者無從下手，就是強行輸出「大吉／大凶」的宿命鐵口斷語誤導判斷。

### 演進歷程（M0 – M6 與工程治理加固）

1. **M0 口徑與合規基座**：確立「純前端、零後端、零 AGPL/GPL 依賴、流派參數化」原則，以公有領域《六壬大全》（明·郭載騋輯）為核心底本，參照《大六壬指南》《御定六壬直指》建立可配參數模型。
2. **M1 自研核心引擎（`@daliuren/core`）**：獨立完成天地盤、四課去重、九宗門有序判定鏈、十二天將、旬空遁干、旺相休囚、十二長生與行年計算，並跑通 **17,280 盤**（60 甲子日 × 12 月將 × 12 占時 × 晝夜）全空間屬性不變量測試，同時修正伏吟自刑與卯子刑回頭等古法細節。
3. **M2 曆法與真太陽時契約（`@daliuren/calendar`）**：基於 MIT 授權的 `tyme4ts` 封裝 `CalendarPort`，透過真實天文節氣時刻驗證其東八區時區基準並統一換算為 UTC 毫秒；嚴格區分**中氣換月將**與**節令換月建**；實作 Spencer 均時差真太陽時（不受夏令時污染）、`23:00 / 00:00` 子時換日與報數活時，並完成 `1900–2100` 年共 **73,414 日**與獨立儒略日公式逐日對拍。
4. **M3 傳統方盤與互動介面**：打造上南下北（午上子下、卯左酉右）的 4×4 CSS Grid 傳統方盤與右起 `4|3|2|1` 四課佈局；實作地支刑沖合害破空多維聯動高亮（強制搭配文字符號而非僅靠顏色）、口徑徽標與 `Pan.trace` 推演軌跡抽屜（解答「為什麼初傳是它」）。
5. **M4 不可變檔案庫與安全匯出**：引入 Dexie（IndexedDB）將不可變盤快照 `pans` 與使用者筆記 `cases` 分表儲存；落實零信任 JSON 匯入校驗、跨版本盤面語意自檢、同 hash／同 id 防覆寫與 SHA-256 竄改告警；整合 `html-to-image` 離線長圖匯出與帶 `<user_question>` 防注入定界符的結構化 AI Prompt 生成器。
6. **M5 知識層與單檔案嚴格 CSP 交付**：補全勘誤後的歲／干／支／月四族神煞、多類經典課體判定、公有領域十二天將／月將類象抽屜，並透過 `vite-plugin-singlefile` 與建置後腳本注入精確至腳本 SHA-256 的嚴格 CSP 策略。
7. **M6 離線參考批語與高／中優先級加固**：在不改動 `Pan.hash` 快照契約的前提下新增純唯讀 `interpretPan` 離線批語引擎（完全採用原創平實白話，零版權爭議）；隨後完成全庫程式碼體檢，補齊自訂口徑參數 `paramsHash` 版本派生、手動六十甲子奇偶聯動、無障礙焦點圈禁與 `inert` 支援、繁簡映射自動化防漏字校驗及 CI 流水線。

---

## 核心功能總覽

| 模組 | 核心能力 | 工程亮點 |
|---|---|---|
| **四級輸入模式** | `當前時刻` / `指定時刻` / `報數活時` / `手動干支` 並列為一級入口 | 支援 `1900–2100` 邊界提示、`1986–1991` 中國夏令時警告、真太陽時與六十甲子奇偶合法性校驗 |
| **參數化口徑（`RulePack`）** | 內建《六壬大全》標準口徑與見機直取參照口徑，支援自由組合子時換日、交節換將、真太陽時、晝夜劃分、貴人訣、辰戌避忌、涉害口徑、八專步長與旺衰方式 | 參數偏離預設時自動基於規範化參數雜湊派生版本號與 `paramsHash`；盤面頂欄常駐口徑徽標，絕不「暗箱換算」 |
| **傳統 4×4 方盤與聯動** | 上南下北、左東右西 12 宮天地盤 + 傳統右起四課 + 三傳（遁干／六親／天將／旺相） | 點擊任一地支聯動標出六沖、六合、三合、三刑、六破、六害、旬空；開關神煞／長生／遁干等圖層時核心盤面**零座標跳動** |
| **推演軌跡抽屜（Trace）** | 完整記錄九宗門分支判定每一步的匹配結果與原因 | 直覺解答「為何不取賊剋而入涉害」「為何取初傳此支」 |
| **離線參考批語（M6）** | 涵蓋宗門主調、課體釋義、三傳動態走位（旺相／旬空／六親／天將臨宮）、主客結構局法、應期線索與占問關鍵詞導覽 | 純唯讀派生函式 `interpretPan`，**不改寫 `Pan.hash`**，歷史舊盤開啟即看批語；無絕對吉凶宿命斷語 |
| **本機檔案與防竄改匯入** | IndexedDB 分表保存快照（`pans`）與覆盤筆記／標籤／應驗回饋（`cases`） | 保留首次 `savedAt`，同 hash／同 id 不覆寫本機筆記；匯入自動重算 SHA-256 與盤面語意一致性，異常明確告警或交易回滾 |
| **長圖匯出 & AI Prompt** | 一鍵生成高畫質 PNG 盤面長圖（可選隱去占問事由或附帶總評摘要）；一鍵複製結構化 Prompt 給外部大型語言模型 | 純系統字型堆疊離線匯出不缺字；Prompt 採用安全標籤定界並轉義使用者輸入，防禦 Prompt 注入 |
| **繁簡雙語介面** | 支援 繁體中文 / 簡體中文 即時切換 | 建置內建 `check:trad` 自動化腳本比對詞庫，杜絕新增介面文案漏轉繁體 |

---

## 演算法嚴謹性與流派口徑說明

觀壬在核心演算法層逐一解決了傳統大六壬程式開發中最容易出錯的細節，並將流派差異全數顯式參數化：

1. **第一課生剋主體**：定宮位使用日干寄宮（甲寅、乙辰、丙戊巳、丁己未、庚申、辛戌、壬亥、癸丑），但**第一課五行生剋必須用「日干五行」對比「干上神五行」**（否則乙、丁、戊、辛、癸日伏吟與多組賊剋全盤皆錯）。
2. **四課去重與別責門檻**：先對完全同位的課（如 `干上神 === 日支` 導致的課二與課三同位）執行去重後再統計賊剋，避免單賊誤入比用；去重後三課不備且無剋無遙剋方入別責，且**陰日別責直接取三合前支本支**（不取其上神）。
3. **涉害計數與裁決鏈**：支援配置 `countMode`（預設《六壬大全》`matched-dir`：下賊上計受剋，上剋下計去剋；可選 `victim-only`）、是否計入十干寄宮（僅用六壬十干寄宮，剔除誤混的八字人元藏干）、起止宮包含方式，以及有序 `tieBreak` 鏈（預設 `depth -> meng -> zhong -> gan-yang-zhi-yin`）。
4. **八專與伏吟特殊鏈**：
   * `baZhuanStep` 預設為 `2`（含本位順／逆數三位，經《大全》甲寅辰時丑將取丑、丁未返吟取巳等實例實證），亦支援切換為 `3`（不含本位）。
   * 伏吟鏈補全了**乙日伏吟有剋且初傳辰自刑→中傳取支上神**，以及**丁卯／己卯／辛卯三日 `卯→子→卯` 刑回頭→末傳取中沖午**（杜傳格）。
5. **節令與中氣嚴格分離**：月將（`yueJiang`）按**中氣**過宮（大寒起子、雨水起亥……），神煞月建（`yueJian`）與旺相休囚按**節令**切換（立春建寅、驚蟄建卯……），並在 M5 修正了典籍常見錯漏（天德十一月取**巽／巳**而非「己」、死神補全第 12 位**辰**、天干神煞與四維卦映射至十二宮）。
6. **地方真太陽時**：直接基於 `UTC_ms + lng/15` 疊加 Spencer 1971 傅立葉均時差公式求算，徹底免疫時區整點偏差與歷史夏令時污染。

<details>
<summary>展開檢視預設 RulePack（daquan-standard）完整參數表</summary>

| 參數項 | 可選值 | 預設值（《六壬大全》標準口徑） |
|---|---|---|
| `yueJiangSwitch` | `zhongqi-instant` / `zhongqi-day-start` | `zhongqi-instant`（中氣交節精確時刻換將） |
| `zishiDay` | `23:00` / `00:00` | `23:00`（晚子時 23:00 起換次日干支） |
| `solarTime` | `clock` / `true-solar` | `clock`（鐘錶時；開啟真太陽時須提供經度） |
| `dayNight` | `branch` / `sun-altitude` | `branch`（卯—申為晝，酉—寅為夜） |
| `guiRen` | `jia-wu-geng-niu-yang` / `jia-yang-wu-geng-niu` | `jia-wu-geng-niu-yang`（甲戊庚牛羊） |
| `guiRenChenXu` | `allow-chen-xu` / `chong-wei-shen` | `allow-chen-xu`（照排入獄；可選《大全》斜沖辰→申／戌→寅） |
| `sheHai` | `countMode` / `includeJiGong` / 起止宮 / `tieBreak` | `matched-dir` + 計寄宮 + 含起不含止 + 深淺→見機→察微→綴瑕 |
| `baZhuanStep` | `2` / `3` | `2`（含本位順逆數三位） |
| `fanYinBaZhuan` | `ba-zhuan` / `yi-ma` | `ba-zhuan`（丁未／己未返吟無剋歸八專） |
| `wangXiangMode` | `four-seasons` / `siji-earth` | `four-seasons`（四季當令五行旺相） |

</details>

---

## 技術架構與專案目錄

採用 **npm workspaces** 管理純函式核心層、曆法適配層與前端應用層，確保 `core` 零 DOM、零隨機、零外部時鐘依賴，可在 Node 與瀏覽器 100% 同構執行。

```text
RenScope/
├── package.json                      # workspace 與全域校驗腳本
├── package-lock.json                 # 鎖死全部依賴樹
├── LICENSE                           # MIT 開源授權條款
├── README.md / README.zh-TW.md       # 簡繁體說明文件
├── .github/workflows/ci.yml          # CI 自動化門檻流水線
├── docs/
│   └── DEPENDENCY-LICENSES.md        # 全依賴樹 LICENSE 稽核報告
├── scripts/
│   ├── run-vitest.mjs                # 規範化 Windows 磁碟機代號大小寫的 Vitest 入口
│   ├── make-trad-map.mjs             # 繁簡映射生成與漏字校驗（check:trad）
│   ├── verify-single-file.mjs        # 單檔案外連/srcset/CSS url()/CSP 雜湊校驗
│   └── license-audit.mjs             # package-lock 全依賴樹授權稽核
├── packages/
│   ├── core/                         # 【純函式核心層】零 DOM / 零網路 / 零隨機
│   │   ├── src/
│   │   │   ├── types.ts              # Pan, RulePack, CaseRecord 等強型別契約
│   │   │   ├── constants.ts          # 十干寄宮、貴人、刑沖合害破、長生、月將碼表
│   │   │   ├── relations.ts          # 五行生剋、旺相、六親、旬空遁干、行年
│   │   │   ├── sike.ts               # 天地盤與四課建構、去重判定
│   │   │   ├── jiuzongmen.ts         # 九宗門決策樹與 trace 推演紀錄
│   │   │   ├── tianjiang.ts          # 十二天將安放
│   │   │   ├── keti.ts               # 擴展課體辨識器
│   │   │   ├── shensha.ts            # 歲/干/支/月四族神煞
│   │   │   ├── reading.ts            # M6 純唯讀離線參考批語生成器
│   │   │   ├── canonical.ts          # 規範化 JSON 與自研 SHA-256
│   │   │   ├── rulepacks.ts          # 預設 RulePack 與自訂參數版本派生
│   │   │   └── index.ts              # 對外匯出 compute / interpretPan 等
│   │   └── test/                     # gold / prop / reading / shensha / keti / diff
│   └── calendar/                     # 【曆法適配層】CalendarPort
│       ├── src/
│       │   ├── port.ts               # CalendarPort 統一解析介面（1900–2100）
│       │   ├── tyme-adapter.ts       # tyme4ts 節氣轉 UTC 毫秒與月將/月建/年柱映射
│       │   ├── solar.ts              # Spencer 均時差真太陽時與太陽高度角
│       │   ├── tz.ts                 # Intl IANA 時區牆鐘互轉與歷史夏令時提示
│       │   └── number-cast.ts        # 報數活時轉換（尊重 dayNight 口徑）
│       └── test/boundary.test.ts     # 73,414 日曆法與節氣邊界測試
└── apps/
    └── web/                          # 【前端 UI 與本機持久化層】
        ├── dist/index.html           # 建置生成的離線單檔案交付物（782.2 KB）
        ├── scripts/
        │   ├── inject-csp.mjs        # 建置後計算內嵌腳本 SHA-256 並注入嚴格 CSP
        │   └── e2e-chrome.mjs        # 動態連接埠 Chrome 無頭 http:// & file:// 雙協議 E2E
        └── src/
            ├── store/                # Dexie 分表 db / archive / sanitize / prompt
            ├── lib/                  # build-pan / dialog(focus trap+inert) / export-image / ring
            ├── data/                 # 繁簡映射表與天將/月將類象詞典
            └── components/           # SquarePan / InputPanel / RulePanel / TraceDrawer / ReadingDrawer / LexiconDrawer / ArchivePanel / ExportPoster / PrivacyModal
```

---

## 隱私安全與合規邊界

* **嚴格內容安全策略（CSP）**：單檔案產物內建：
  ```text
  default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; script-src 'sha256-<建置期自動計算>'; connect-src 'none'; base-uri 'none'; form-action 'none'
  ```
  * 不含腳本 `unsafe-inline`；`connect-src 'none'` 從瀏覽器核心層面徹底封鎖任何對外網路請求；`base-uri 'none'` 與 `form-action 'none'` 堵死基址劫持與表單外洩。
  * 註：`frame-ancestors 'none'` 依 W3C 規範在 `<meta>` 中會被忽略，須透過 HTTP 回應標頭下發（見下方部署說明）。
* **零 XSS 攻擊面**：全專案禁用 `dangerouslySetInnerHTML`、`innerHTML`、`eval`、`new Function`。
* **乾淨的開源授權譜系**：全樹稽核 **10 個執行期依賴套件 + 92 個開發期依賴套件**，**0 GPL / AGPL 傳染性依賴**；關鍵執行期依賴包括 `tyme4ts`（MIT）、`dexie`（Apache-2.0）、`react` / `react-dom`（MIT）與 `html-to-image`（MIT）。

---

## 品質門檻與實測數據

| 門檻項目 | 實測結果 | 覆蓋內容 |
|---|---|---|
| **TypeScript 型別檢查** | `0` 錯誤 | `core`、`calendar`、`web` 三套件 strict 模式全過 |
| **Vitest 單元測試與屬性測試** | **147 通過 / 2 跳過**（另顯式執行對拍 `2/2` 通過） | 17,280 盤全空間不變量；73,414 日曆法與儒略日對拍；節氣／夏令時／非東八區邊界；九宗門黃金課例；神煞長度值域鎖定；擴展課體正反用例；批語不可變性與匯入竄改攔截回滾 |
| **繁簡文本校驗** | `npm run check:trad` 通過 | 確保繁體介面下不存在未映射的簡體字漏網 |
| **單檔案產物體積與稽核** | **782.2 KB**，0 外部資源 | `verify-single-file.mjs` 掃描 `src`/`href`/`srcset`/CSS `url()` 及 CSP SHA-256 一致性全過 |
| **真實 Chrome 雙協議 E2E** | **`http://` 與 `file://` 均 17/17 通過** | 0 外部網路請求、0 CSP 違規、0 `console.error`／例外；`360px` 與 `1440px` 零橫向溢出；方盤切換圖層零跳動；PNG 匯出、Prompt 複製、匯入防覆寫、Tablist 方向鍵與彈窗焦點圈禁全數實測通過 |

---

## 快速開始：本機使用、開發與靜態託管

### 1. 直接離線使用（一般使用者）
直接下載 [v1.0 單檔案 index.html](https://github.com/Peteliao/RenScope/releases/download/v1.0/index.html)（或 [Releases 頁面](https://github.com/Peteliao/RenScope/releases)其他版本附件），**無須安裝 Node.js 或任何依賴，斷網狀態用 Chrome / Edge 雙擊即可使用**。

### 2. 本機開發與全量重現（開發者）
環境需求：**Node.js >= 22.12（建議 22.17）**、**Chrome / Edge**（僅執行無頭 E2E 時需要）。

```bash
# 1. 複製專案並安裝依賴
git clone https://github.com/Peteliao/RenScope.git
cd RenScope
npm ci

# 2. 執行全量品質門檻
npm run typecheck
npm test
npm run check:trad
npm run build:web && npm run verify:single
npm run e2e:chrome

# 3. （選用）執行與外部開源庫 liuren-ts-lib 的全盤差分對拍
RENSCOPE_DIFF=1 node scripts/run-vitest.mjs run packages/core/test/diff.test.ts

# 4. （選用）啟動本機 HTTP 預覽伺服器 -> 存取 http://localhost:4173/
npm run preview -w @daliuren/web
```

> **Windows 環境排查提示**：若本機裝有 Bun 且 `PATH` 中 `.bun\bin\node.cmd` 排在真實 `nodejs` 之前，直接呼叫 `npm run` 可能觸發 `bun.exe` 墊片報錯。將真實 Node 安裝目錄前置即可正常執行（例如：`PATH="/d/Program Files/nodejs:$PATH" npm test`）。

### 3. 靜態託管與 HTTP 安全標頭建議
可將 `apps/web/dist/index.html` 直接部署至 GitHub Pages、Cloudflare Pages、Vercel 或 Nginx。若託管平台支援自訂回應標頭（如 Cloudflare Pages `_headers` 或 Nginx），建議額外追加防巢狀點擊劫持回應標頭：

```text
/*
  X-Frame-Options: DENY
  Content-Security-Policy: frame-ancestors 'none'
```

---

## 常見問題（FAQ）

<details open>
<summary><b>Q1：為什麼不同大六壬軟體排出的三傳有時不一樣？</b></summary>

常見差異並非算錯，而是**流派口徑參數未公開**所致，主要集中在：
1. **涉害法**：《六壬大全》先算涉害深淺（賊計受剋、剋計去剋，並計十干寄宮），平手再論見機（孟）、察微（仲）、綴瑕（陽干陰支）；而部分近代簡化程式跳過深淺直接按四孟四仲裁決。
2. **八專法**：含本位順逆數三位（步長 `2`，如《大全》《指南》《直指》主流實例）與不含本位數三神（步長 `3`）之分。
3. **曆法邊界**：子時 `23:00` 還是 `00:00` 換日、交節精確時刻還是當日 0 點換月將、鐘錶時還是真太陽時、以及按占時地支還是太陽高度角劃分晝夜。

**RenScope 將以上所有差異全數顯式參數化並於盤面常駐展示**，且允許一鍵切換並自動派生版本號指紋。
</details>

<details open>
<summary><b>Q2：為什麼大六壬第一課的生剋要用「日干五行」而不是「寄宮地支五行」？</b></summary>

大六壬四課中，第一課下神為**日干**（只是在天盤上借寄宮宮位起上神）。例如**乙木寄辰土**，若誤用寄宮辰土對比上神，乙日伏吟課一便會變成「土對土無剋」；而正統《六壬大全》中乙日（乙木剋辰土）與癸日（丑土剋癸水）伏吟均屬「伏吟有剋（不虞格）」。RenScope 在核心層嚴格以 `GAN_WUXING[dayGan]` 判定第一課賊剋。
</details>

<details open>
<summary><b>Q3：先前存的歷史課例，會因為軟體或口徑升級而改變嗎？</b></summary>

**不會。** 觀壬採用不可變快照設計：每次存檔會將完整的輸入、口徑參數、盤面結果及規範化 `SHA-256` 存入 IndexedDB `pans` 表，覆盤筆記則單獨存放在 `cases` 表中。修改筆記或切換全域口徑都不改變已存歷史盤；唯有當你主動點擊**「按當前口徑重排」**時，才會生成一份全新快照並完整保留舊盤。若匯入的是 `1.2.0` 之前匯出的舊格式快照，可能因缺少新版課體／神煞而被標註「非本程式盤面」，仍可唯讀開啟，不影響歷史盤本身。
</details>

<details open>
<summary><b>Q4：軟體為什麼提供「離線參考批語」的同時，還堅持不做「大吉／大凶」自動打分？</b></summary>

大六壬極具語境依賴性——同一張盤面在問求職、問病、問追債、問訴訟時取用的類神與吉凶結論截然相反。因此觀壬的離線批語聚焦於**結構化象意梳理**（宗門機理、課體含義、三傳旺衰空亡與天將臨宮、主客局法命中與應期線索），協助你理性理順脈絡；遇到複雜背景時，可使用內建防注入範本一鍵複製 Prompt 交由外部大型語言模型綜合研判。
</details>

---

## 開源授權與免責聲明

* **開源授權**：本專案基於 [MIT License](LICENSE) 開源釋出。
* **免責聲明**：本工具僅供傳統文化研究、演算法驗證與個人思考覆盤紀錄之用，所有排盤結果、離線批語與 AI 提示詞參考均不構成醫療、法律、投資或人生重大決策建議。
