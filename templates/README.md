# electron 项目起步模板

`templates/electron/` 是 [electron项目起步指南.md](../electron项目起步指南.md) 第 17 节方案 A 的落地模板：复制并替换占位符后即可作为新 Electron 项目的起点（配置取自三个现有项目一致的公共部分）。模板本身不参与任何项目的构建与检查。

## 用法一：脚手架脚本（推荐）

在 `d:\py-code` 目录执行：

```powershell
node templates/scaffold.mjs D:\py-code\<new-app> --name <app> --title "<App Title>" --app-id com.<app>.perphyyoung
```

| 参数 | 必填 | 说明 | 默认 |
| --- | --- | --- | --- |
| `<目标目录>` | 是 | 新项目根目录；必须不存在或为空 | — |
| `--name` | 是 | 短前缀，小写字母开头，只含小写字母 / 数字 / 连字符（如 `my-app`） | — |
| `--title` | 否 | 显示名（写进窗口标题、`productName`、页面标题） | 同 `--name` |
| `--app-id` | 否 | electron-builder `appId`（反向域名） | `com.<name>.perphyyoung` |

脚本按 `--name` 推导：`{{app}}` = name、`{{APP}}` = name 大写并把 `-` 换成 `_`、`{{dataDir}}` = `<name>-data`、`{{logFile}}` = `<name>.log`；替换后会扫描残留占位符，有残留即失败。

生成后的下一步（脚本也会打印）：

```powershell
cd <目标目录>
pnpm install
pnpm exec install-electron   # 仅当 node_modules/electron/dist 不存在；国内加 ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
pnpm check
pnpm e2e
```

## 用法二：手工复制

把 `templates/electron/` 下的全部文件（含隐藏文件 `.gitignore`、`.oxlintrc.json` 与 `resources/icon.png`）复制到新项目根，然后全局替换占位符：

| 占位符 | 含义 | 示例（`--name demo-app`） |
| --- | --- | --- |
| `{{app}}` | 项目短前缀（package `name`、数据路径） | `demo-app` |
| `{{APP}}` | 环境变量前缀（大写，`-` → `_`） | `DEMO_APP` |
| `{{AppTitle}}` | 显示名（窗口标题 / productName / 页面标题） | `Demo App` |
| `{{appId}}` | electron-builder `appId` | `com.demo-app.perphyyoung` |
| `{{dataDir}}` | dev 数据目录名 | `demo-app-data` |
| `{{logFile}}` | 日志文件名 | `demo-app.log` |

## 生成后需要人工改的

- `resources/icon.png`：当前是从现有项目复制的占位图标，必须替换为项目自己的 512×512 RGBA PNG。
- `package.json`：`description`（模板为 `TODO`）、`author`；是否把依赖版本改为写死（见指南第 16 节与方案 E）。
- `README.md`、`design.md`：填写 `TODO` 段落与功能列表。
- 示例代码：`electron/main.ts` 与 `electron/preload.ts` 的 `app:ping`、`src/App.vue` 的 `pong` 展示、`src/lib/example.ts` 与其测试可按需删除或替换为业务；删除时同步 `src/types/api.d.ts` 与 `e2e/01-app-shell.spec.ts`。
- 跨项目文档路径：`AGENTS.md` / `design.md` 默认引用 `../pbp/...`，新项目与 `pbp` 不同级时同步修改。
- `e2e/01-app-shell.spec.ts`：保留作为窗口骨架冒烟；后续按业务新增 `02-...spec.ts` 并同步 `e2e/e2e-readme.md`。
- 想补 `quick` / `format:check` / `lint:e2e-locators` 时按指南第 17 节方案 C、D 自行落地（模板未包含）。

## 模板刻意不包含

- 业务数据表、数据库迁移：SQLite 用 `node:sqlite`，需要时按指南第 6 节自建主进程数据库模块。
- 原生依赖（如 `koffi`）：需要时写进 `dependencies` 并在 `pnpm-workspace.yaml` 的 `allowBuilds` 追加放行。
- 托盘、单例锁与示例以外的业务 IPC 通道：按指南第 4、7 节按需添加。
- `pnpm quick` / `pnpm format:check` / `lint:e2e-locators` 脚本。
