#!/usr/bin/env node
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const templateDir = join(dirname(fileURLToPath(import.meta.url)), "electron");

function fail(message) {
  console.error(`错误：${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { target: null, name: null, title: null, appId: null };
  const rest = [...argv];
  while (rest.length > 0) {
    const token = rest.shift();
    if (token === "--name" || token === "--title" || token === "--app-id") {
      const value = rest.shift();
      if (!value) fail(`${token} 缺少值`);
      if (token === "--name") args.name = value;
      else if (token === "--title") args.title = value;
      else args.appId = value;
    } else if (token.startsWith("--")) {
      fail(`未知参数 ${token}`);
    } else if (args.target === null) {
      args.target = token;
    } else {
      fail(`多余的参数 ${token}`);
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
if (!args.target) {
  fail("缺少目标目录。用法：node scaffold.mjs <目标目录> --name <app> [--title <标题>] [--app-id <appId>]");
}
if (!args.name) fail("缺少 --name");
if (!/^[a-z][a-z0-9-]*$/.test(args.name)) {
  fail("--name 必须以小写字母开头，只含小写字母、数字、连字符");
}
if (!existsSync(templateDir)) fail(`模板目录不存在：${templateDir}`);

const targetDir = resolve(args.target);
if (existsSync(targetDir) && readdirSync(targetDir).length > 0) {
  fail(`目标目录已存在且非空：${targetDir}`);
}

const values = {
  app: args.name,
  APP: args.name.toUpperCase().replaceAll("-", "_"),
  AppTitle: args.title ?? args.name,
  appId: args.appId ?? `com.${args.name}.perphyyoung`,
  dataDir: `${args.name}-data`,
  logFile: `${args.name}.log`,
};

const PLACEHOLDER = /\{\{(app|APP|AppTitle|appId|dataDir|logFile)\}\}/g;

let replacedCount = 0;

function copyDir(source, target) {
  mkdirSync(target, { recursive: true });
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const sourcePath = join(source, entry.name);
    const targetPath = join(target, entry.name);
    if (entry.isDirectory()) {
      copyDir(sourcePath, targetPath);
      continue;
    }
    if (/\.png$/i.test(entry.name)) {
      cpSync(sourcePath, targetPath);
      continue;
    }
    const original = readFileSync(sourcePath, "utf8");
    const replaced = original.replace(PLACEHOLDER, (match, key) => {
      replacedCount += 1;
      return values[key];
    });
    writeFileSync(targetPath, replaced, "utf8");
  }
}

mkdirSync(targetDir, { recursive: true });
copyDir(templateDir, targetDir);

const leftover = [];
function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      scan(full);
      continue;
    }
    if (/\.png$/i.test(entry.name)) continue;
    if (/\{\{(app|APP|AppTitle|appId|dataDir|logFile)\}\}/.test(readFileSync(full, "utf8"))) {
      leftover.push(full);
    }
  }
}
scan(targetDir);
if (leftover.length > 0) fail(`仍有未替换的占位符：${leftover.join(", ")}`);

console.log(`已生成 ${targetDir}（替换占位符 ${replacedCount} 处）`);
console.log(`  app=${values.app} APP=${values.APP} AppTitle=${values.AppTitle}`);
console.log(`  appId=${values.appId} dataDir=${values.dataDir} logFile=${values.logFile}`);
console.log("下一步：");
console.log(`  cd ${targetDir}`);
console.log("  pnpm install");
console.log(
  "  pnpm exec install-electron   # 仅当 node_modules/electron/dist 不存在；国内加 ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/",
);
console.log("  pnpm check && pnpm e2e");
