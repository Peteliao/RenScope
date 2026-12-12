#!/usr/bin/env node
/** Windows 盘符大小写规范化入口：避免 Vitest CLI 与测试文件加载两份运行时。 */
import { realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const cli = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
await import(pathToFileURL(realpathSync.native(cli)).href);
