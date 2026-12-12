# RenScope（观壬）

纯前端、离线的六壬排盘与复盘工具。历法、四课三传、九宗门、扩展课体、神煞与参考批语全部在本机浏览器内计算；不发起外部请求，复盘记录只存入 IndexedDB。

## 快速开始

需要 Node.js 22.12+（建议 22.17）与 npm 10+。

```bash
npm install
npm run dev:web
```

构建单文件产物（含严格 CSP 注入与自检）：

```bash
npm run build:web
npm run verify:single
```

构建结果为 `apps/web/dist/index.html`，可直接用浏览器打开 `file://` 使用。

## 验证

```bash
npm run typecheck
npm test
npm run build:web && npm run verify:single
npm run check:trad
npm run e2e:chrome
```

- `npm test` 使用 `scripts/run-vitest.mjs` 规范化 Windows 盘符大小写，避免 Vitest 加载两份运行时。
- 对拍测试默认跳过；本地显式运行：`RENSCOPE_DIFF=1 node scripts/run-vitest.mjs run packages/core/test/diff.test.ts`。CI 中以 `CI=true` 自动启用。
- `npm run audit:licenses` 重新生成 `docs/DEPENDENCY-LICENSES.md`。

Windows 环境注意：若 PATH 中的 bun 垫片遮蔽了 `node`，请把 `D:\Program Files\nodejs` 前置到 PATH，例如：

```bash
export PATH="/d/Program Files/nodejs:$PATH"
```

## 目录

- `packages/core`：排盘算法、课体/神煞识别、批语与口径定义。
- `packages/calendar`：历法、节气、真太阳时与报数起课。
- `apps/web`：React UI、Dexie 存档、导入导出、单文件构建。
- `scripts`：构建校验、繁简映射生成、许可证审计与真实浏览器 E2E。

## 数据与口径

- 口径（RulePack）修改后会自动派生新 `version` 并记录 `paramsHash`；同一 id/version 始终对应同一组参数。
- 单文件 CSP 经 `<meta>` 注入 `default-src/connect-src/base-uri/form-action` 等限制；`frame-ancestors 'none'` 仅在 HTTP 响应头生效，部署到服务器时请一并发下该响应头。
- Pan 快照按 sha256 去重且不可变；导入时同 hash 快照与同 id 记录一律跳过，不覆盖本地笔记。
- 盘面哈希与结构不一致的导入会被拒绝；结构合法但语义与本程序重算不一致的快照会标注「非本程序盘面」。

## 许可证

MIT，见 [LICENSE](LICENSE)。第三方依赖许可清单见 [docs/DEPENDENCY-LICENSES.md](docs/DEPENDENCY-LICENSES.md)。
