# 依赖许可证审计（M5 收官）

生成时间：由 `node scripts/license-audit.mjs` 自动生成（随构建可复现）。

## 结论

- 运行时依赖闭包：10 个包，**GPL/AGPL 产物 = 0 个**。
- 开发期依赖：92 个包，其中 GPL/AGPL = 0 个。
- 全部依赖均为宽松许可（MIT / ISC / Apache-2.0 / BSD / MPL-2.0 等），单文件产物可自由分发。

## 运行时依赖（随单文件产物发布）

| 包 | 版本 | 许可证 | 传染性标记 |
| --- | --- | --- | --- |
| @daliuren/calendar | 0.1.0 | MIT | — |
| @daliuren/core | 0.1.0 | MIT | — |
| dexie | 4.4.7 | Apache-2.0 | — |
| html-to-image | 1.11.13 | MIT | — |
| picomatch | 4.0.7 | MIT | — |
| react | 19.3.1 | MIT | — |
| react-dom | 19.3.1 | MIT | — |
| scheduler | 0.28.0 | MIT | — |
| tyme4ts | 1.5.6 | MIT | — |
| vite-plugin-singlefile | 2.3.4 | MIT | — |

## 开发期依赖（不随产物发布）

| 包 | 版本 | 许可证 | 传染性标记 |
| --- | --- | --- | --- |
| @babel/code-frame | 7.29.17 | MIT | — |
| @babel/compat-data | 7.29.17 | MIT | — |
| @babel/core | 7.29.19 | MIT | — |
| @babel/generator | 7.29.19 | MIT | — |
| @babel/helper-compilation-targets | 7.29.17 | MIT | — |
| @babel/helper-globals | 7.29.17 | MIT | — |
| @babel/helper-module-imports | 7.29.17 | MIT | — |
| @babel/helper-module-transforms | 7.29.17 | MIT | — |
| @babel/helper-plugin-utils | 7.29.17 | MIT | — |
| @babel/helper-string-parser | 7.29.17 | MIT | — |
| @babel/helper-validator-identifier | 7.29.17 | MIT | — |
| @babel/helper-validator-option | 7.29.17 | MIT | — |
| @babel/helpers | 7.29.19 | MIT | — |
| @babel/parser | 7.29.19 | MIT | — |
| @babel/plugin-transform-react-jsx-self | 7.29.7 | MIT | — |
| @babel/plugin-transform-react-jsx-source | 7.29.7 | MIT | — |
| @babel/template | 7.29.17 | MIT | — |
| @babel/traverse | 7.29.18 | MIT | — |
| @babel/types | 7.29.18 | MIT | — |
| @esbuild/win32-x64 | 0.28.2 | MIT | — |
| @jridgewell/gen-mapping | 0.3.13 | MIT | — |
| @jridgewell/remapping | 2.3.5 | MIT | — |
| @jridgewell/resolve-uri | 3.1.3 | MIT | — |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT | — |
| @jridgewell/trace-mapping | 0.3.31 | MIT | — |
| @oxc-project/types | 0.161.0 | MIT | — |
| @rolldown/binding-win32-x64-msvc | 1.4.0 | MIT | — |
| @rolldown/pluginutils | 1.1.2 | MIT | — |
| @rollup/rollup-win32-x64-gnu | 4.70.2 | MIT | — |
| @rollup/rollup-win32-x64-msvc | 4.70.2 | MIT | — |
| @types/babel__core | 7.20.5 | MIT | — |
| @types/babel__generator | 7.27.1 | MIT | — |
| @types/babel__template | 7.4.4 | MIT | — |
| @types/babel__traverse | 7.28.0 | MIT | — |
| @types/chai | 5.2.3 | MIT | — |
| @types/deep-eql | 4.0.2 | MIT | — |
| @types/estree | 1.0.11 | MIT | — |
| @types/node | 24.19.5 | MIT | — |
| @types/react | 19.3.3 | MIT | — |
| @types/react-dom | 19.3.0 | MIT | — |
| @vitejs/plugin-react | 5.2.0 | MIT | — |
| @vitest/mocker | 5.1.2 | MIT | — |
| @vitest/spy | 5.1.2 | MIT | — |
| assertion-error | 2.0.1 | MIT | — |
| baseline-browser-mapping | 2.11.44 | Apache-2.0 | — |
| browserslist | 4.29.6 | MIT | — |
| caniuse-lite | 1.0.30001832 | CC-BY-4.0 | — |
| chai | 6.3.0 | MIT | — |
| convert-source-map | 2.0.0 | MIT | — |
| csstype | 3.2.4 | MIT | — |
| debug | 4.4.3 | MIT | — |
| detect-libc | 2.1.2 | Apache-2.0 | — |
| electron-to-chromium | 1.5.506 | ISC | — |
| es-module-lexer | 2.3.2 | MIT | — |
| esbuild | 0.28.2 | MIT | — |
| escalade | 3.2.0 | MIT | — |
| estree-walker | 3.0.3 | MIT | — |
| expect-type | 1.4.0 | Apache-2.0 | — |
| fake-indexeddb | 6.2.9 | Apache-2.0 | — |
| fdir | 6.5.0 | MIT | — |
| gensync | 1.0.0-beta.2 | MIT | — |
| js-tokens | 4.0.0 | MIT | — |
| jsesc | 3.1.0 | MIT | — |
| json5 | 2.2.3 | MIT | — |
| lightningcss | 1.33.0 | MPL-2.0 | MPL |
| lightningcss-win32-x64-msvc | 1.33.0 | MPL-2.0 | MPL |
| liuren-ts-lib | 3.1.0 | Apache-2.0 | — |
| lru-cache | 5.1.1 | ISC | — |
| magic-string | 1.4.5 | MIT | — |
| ms | 2.1.3 | MIT | — |
| nanoid | 3.3.20 | MIT | — |
| napi-windows-process-start-time | 0.1.0 | MIT | — |
| node-releases | 2.0.69 | MIT | — |
| obug | 3.0.0 | MIT | — |
| picocolors | 1.1.1 | ISC | — |
| postcss | 8.5.35 | MIT | — |
| react-refresh | 0.18.0 | MIT | — |
| rolldown | 1.4.0 | MIT | — |
| rollup | 4.70.2 | MIT | — |
| semver | 6.3.2 | ISC | — |
| source-map-js | 1.3.0 | BSD-3-Clause | — |
| std-env | 4.3.0 | MIT | — |
| tinybench | 6.2.5 | MIT | — |
| tinyexec | 1.5.1 | MIT | — |
| tinyglobby | 0.2.17 | MIT | — |
| typescript | 5.9.3 | Apache-2.0 | — |
| undici-types | 7.24.6 | MIT | — |
| update-browserslist-db | 1.4.0 | MIT | — |
| vite | 8.4.2 | MIT | — |
| vitest | 5.1.2 | MIT | — |
| why-is-node-running | 3.2.1 | MIT | — |
| yallist | 3.1.1 | ISC | — |
