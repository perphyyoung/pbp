# electron 项目起步指南（建议统一配置）

用途：把三个 Electron 项目（[cycle-note](../cycle-note)、[dsync](../dsync)、[program-groups](../program-groups)）已经踩定的配置抽成「新项目起步清单」，让新的 Electron 项目与现有配置尽量一致。
来源：本文每条取值都能在三个仓库里对照（文内给了文件路径）；从现有项目抄配置时以本文件为索引、以代码为准。
标记：**建议统一**＝跨项目保持一致能省掉重复踩坑；**可不同**＝与新项目业务相关，应该改（但改法有约定）；**现状差异**＝三个现有项目目前不一致，已单独汇总在第 16 节并给出收敛建议。
相关文档：[跨项目通用规则.md](./跨项目通用规则.md)、[design.md](./design.md)、[playwright使用经验.md](./playwright使用经验.md)、[tauri2项目起步指南.md](./tauri2项目起步指南.md)（结构参照）。

## 0. 速查表（先看这张）

| 类别 | 三个 Electron 项目的取值 | 统一程度 |
| --- | --- | --- |
| 包管理 | pnpm 12，`packageManager: "pnpm@12.18.0"` | 建议统一 |
| 构建 | electron-vite 6 + Vite 8，三端入口显式指定 | 建议统一 |
| 桌面壳 | Electron `45.2.3`（写死，不带 `^`） | 建议统一 |
| 前端栈 | Vue 3 + TypeScript 6 + Tailwind CSS 4 + `@tailwindcss/vite` | 建议统一（换框架时保留工程约定） |
| tsconfig | 单文件 `strict`、`noUnusedLocals`、`noUnusedParameters`、`noEmit`、`moduleResolution: "Bundler"`；e2e 与配置文件一并 include | 建议统一 |
| 目录分层 | `electron/`（主进程壳与 IPC）＋ `src/lib/`（纯逻辑，可单测）＋ `src/types/api.d.ts` | 建议统一 |
| 数据目录 | dev：项目根 `<前缀>-data/`；release：`userData`；e2e：环境变量覆盖，ready 前 `app.setPath("userData", ...)` | 建议统一（变量名见第 5、9 节） |
| dev 判定 | `process.env.ELECTRON_RENDERER_URL` 存在或 `process.defaultApp === true` 即 dev（不能用 `app.isPackaged`） | 建议统一 |
| 存储 | Node 内置 `node:sqlite`，无原生依赖、无需 electron-rebuild | 建议统一 |
| 安全边界 | 文件 / SQLite / 图标全部在主进程；`contextIsolation: true`、`nodeIntegration: false`、`sandbox: false`；CSP：生产严格（无 `unsafe-eval`）、dev 仅放宽 dev server WebSocket | 建议统一 |
| IPC | `ipcMain.handle` + `contextBridge.exposeInMainWorld("api", …)`；通道名 `域:动作`；入参主进程校验 | 建议统一 |
| 日志 | electron-log 5.4.4；dev/e2e 写项目根 `<前缀>.log`，release 写 `userData/<前缀>.log`；渲染进程走 `log:renderer` | 建议统一 |
| 样式 | Tailwind 4，CSS 里 `@import "tailwindcss";`，无 `tailwind.config.js` | 建议统一 |
| 质量门 | `pnpm check` = `format → lint → type-check → test → build`；e2e 单独 `pnpm e2e` | 建议统一 |
| 测试 | Vitest（node 环境，`*.test.ts` 平铺）＋ Playwright（`_electron.launch`，worker 级实例池按文件切换） | 建议统一 |
| 打包 | electron-builder，配置写在 `package.json` 的 `build` 字段，NSIS x64 输出 `release/` | 建议统一（appId / productName 可不同） |
| 命令执行 | PowerShell 7，`&&` 串联；e2e 输出完整读 | 建议统一 |

## 1. 版本与包管理（建议统一）

- 包管理固定 pnpm，并在 `package.json` 里 pin 版本：`"packageManager": "pnpm@12.18.0"`（三个项目一致，见 `../cycle-note/package.json`）。
- `pnpm-workspace.yaml` 放构建脚本审批键：`allowBuilds` 放行 `electron` 与 `electron-winstaller`（三个项目一致）；使用原生依赖的项目再加对应包（dsync 为 `koffi: true`）。不写会被 pnpm 12 拦下并报 `ERR_PNPM_IGNORED_BUILDS`。
- 三个项目的 `pnpm-workspace.yaml` 还带一段 `minimumReleaseAgeExclude`（列出 `@vue/*@3.5.45` 与 `vue@3.5.45`）。原样保留，升级 Vue 时按同一规则更新名单（具体语义以 pnpm 12 文档为准）。
- **Electron 45 不再通过 postinstall 下载二进制**：清空 `node_modules` 或新环境安装后，若 `node_modules/electron/dist` 缺失，执行 `pnpm exec install-electron`；国内网络加镜像 `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`（dsync / program-groups 的 `AGENTS.md` 已记录；`node_modules/.bin` 中确有 `install-electron`）。
- `pnpm-lock.yaml` **必须入库**：三个项目的 `.gitignore` 均未忽略它，`git check-ignore pnpm-lock.yaml` 在 dsync 返回未忽略。
- 依赖是否写死（**现状差异 + 建议写死**）：三个项目目前只有 `electron`（45.2.3）与 dsync 的 `koffi`（3.3.8）写死，其余用 `^` / `~`（如 `vue: ^3.5.45`、`typescript: ~6.0.3`、`vite: ^8.3.6`、`tailwindcss: ^4.3.4`）。实测 dsync 已安装的 Vite 是 8.3.8、Tailwind 是 4.3.5，与 manifest 里的 `^8.3.6` / `^4.3.4` 不一致——`^` 只是下限，挡不住往上漂。新项目建议 `pnpm add --save-exact` 全部写死（与 [tauri2项目起步指南.md](./tauri2项目起步指南.md) 的约定一致），既存项目至少保证 lock 入库，升级时多个项目一起改并各自跑 `pnpm check`。

### 1.1 当前版本基线（对照三个项目的 `package.json`，2026-12 实测）

| 包 | 声明版本 | 位置 |
| --- | --- | --- |
| electron | `45.2.3`（写死） | devDependencies |
| electron-vite | `^6.0.0`（实测 6.0.0） | devDependencies |
| vite | `^8.3.6` | devDependencies |
| @vitejs/plugin-vue | `^6.0.10` | devDependencies |
| vue | `^3.5.45`（实测 3.5.45） | dependencies |
| typescript | `~6.0.3` | devDependencies |
| vue-tsc | `^3.3.14` | devDependencies |
| tailwindcss / @tailwindcss/vite | `^4.3.4` | devDependencies |
| electron-builder | `^26.18.0`（实测 26.18.0） | devDependencies |
| electron-log | `^5.4.4` | devDependencies |
| vitest | `^5.1.0`（实测 5.1.0） | devDependencies |
| @playwright/test | `^1.65.0`（实测 1.65.0） | devDependencies |
| @types/node | `^24.12.2` | devDependencies |
| oxlint / oxfmt | `^1.91.0` / `^0.76.0` | devDependencies |
| eslint | `^10.14.0` | devDependencies |
| eslint-plugin-vue / vue-eslint-parser / @typescript-eslint/parser / @html-eslint/parser | `^10.12.0` / `^10.4.1` / `^8.72.1` / `^0.67.0` | devDependencies |
| eslint-plugin-better-tailwindcss | `^4.10.0` | devDependencies |
| cross-env | `^10.1.0` | devDependencies（`release` 脚本用） |
| koffi | `3.3.8`（写死，仅 dsync） | dependencies（按需） |

- TypeScript 7 暂不升级：三个项目都用 TS 6（`~6.0.3`），与 vue-tsc 3.3.x 配套。
- 不引额外运行时依赖：三个项目的 `dependencies` 只有 `vue`（dsync 多一项 `koffi`）；不引路由、Pinia、组件库、ORM。

## 2. 目录与分层（建议统一）

- `electron/`：主进程相关。必需 `main.ts`、`preload.ts`、`logger.ts`；按需追加 `database.ts`（cycle-note）、`db.ts` / `backup.ts` / `scan.ts` 等（program-groups）。只放依赖 Electron 运行时或只给主进程用的代码。
- `src/`：渲染进程。`index.html`、`main.ts`、`App.vue`、`style.css`、`components/`、`lib/`、`types/api.d.ts`。
- `src/lib/`：**纯逻辑与可单测的同步核心**。renderer **不能** import 任何 `node:` 模块；需要 `node:fs` 的核心逻辑（dsync 的 scan/hash/execute/index-file 等）也放 `src/lib/`，由主进程 import，Vitest 在 node 环境直接覆盖，不依赖 Electron 运行。
- 主进程可以复用 `src/lib/` 的任意纯函数（cycle-note 的 `src/lib/cycle.ts` 同时被 `electron/main.ts` 与 renderer 使用）；需要注入的能力（dsync 软删除）用参数传入，单测传假实现。
- 测试文件与源文件平铺，命名固定 `<源文件>.test.ts`（如 `src/lib/cycle.test.ts`、`program-groups/electron/db.test.ts`）。不建 `__tests__` 目录、不用 `tests.ts`。
- `src/types/api.d.ts`：声明 `Window.api` 的完整类型，与 `electron/preload.ts` 一一对应。
- e2e 目录：`e2e/`。spec 命名 `两位数字序号-kebab-case.spec.ts`（如 `01-app-shell.spec.ts`、`05-scan-settings.spec.ts`）；序号只表示阅读顺序，一旦分配不复用、不重排；配套 `fixtures.ts`、`e2e-helper.ts`、`e2e-logger.ts`、`e2e-readme.md`。
- 数据目录（`cn-data/`、`ds-data/`、`pg-data/`）是 dev 运行期生成的，属于运行产物，不入库（见第 14 节）。

参考目录（综合三个项目）：

```dir
<app>/
├─ electron/
│  ├─ main.ts            # 窗口、IPC、生命周期
│  ├─ preload.ts         # 暴露 window.api
│  ├─ logger.ts          # electron-log 配置
│  └─ database.ts / db.ts 等（按需，主进程模块）
├─ src/
│  ├─ index.html
│  ├─ main.ts
│  ├─ App.vue
│  ├─ style.css          # @import "tailwindcss";
│  ├─ components/        # 按需
│  ├─ lib/               # 纯逻辑 + *.test.ts
│  └─ types/api.d.ts
├─ e2e/
│  ├─ fixtures.ts
│  ├─ e2e-helper.ts
│  ├─ e2e-logger.ts
│  ├─ e2e-readme.md
│  └─ 01-app-shell.spec.ts …
├─ scripts/              # 长期有用的脚本 + scripts-readme.md（按需）
├─ resources/icon.png    # 512×512 RGBA
├─ electron.vite.config.ts
├─ package.json          # 含 electron-builder 的 build 字段
├─ playwright.config.ts
├─ vitest.config.mts
├─ eslint.config.mjs
├─ .oxlintrc.json
├─ pnpm-workspace.yaml
├─ pnpm-lock.yaml
├─ tsconfig.json
├─ .gitignore
├─ AGENTS.md
└─ <前缀>-data/          # dev 数据目录（gitignore）
```

- 包名 / 路径约定（**可不同**）：数据目录名 `<前缀>-data/`（`cn-data/`、`ds-data/`、`pg-data/`）、日志文件名 `<前缀>.log`（`cn.log`、`ds.log`、`pg.log`）。新项目按短前缀起名并在 `.gitignore`、logger、AGENTS 三处保持一致。

## 3. electron-vite 配置与 tsconfig（建议统一）

`electron.vite.config.ts` 三个项目逐字一致（见 `../dsync/electron.vite.config.ts`）：

```ts
import { defineConfig } from "electron-vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

export default defineConfig({
  main: {
    build: {
      externalizeDeps: true,
      rollupOptions: { input: resolve("electron/main.ts") },
    },
  },
  preload: {
    build: {
      externalizeDeps: true,
      rollupOptions: { input: resolve("electron/preload.ts") },
    },
  },
  renderer: {
    root: "src",
    build: { rollupOptions: { input: resolve("src/index.html") } },
    plugins: [vue(), tailwindcss()],
  },
});
```

- **electron-vite 6 没有默认入口**：main / preload / renderer 三端都用 `build.rollupOptions.input` 显式指定入口（三个项目一致；cycle-note 起步方案「落地备注」已记录）。
- `externalizeDeps: true`：主进程 / preload 不把依赖打进 bundle，运行时按 `node_modules` 解析。
- renderer 的 `root: "src"`，构建输出到 `out/renderer/index.html`；`package.json` 的 `"main": "out/main/main.js"`。
- 主进程用 Node worker（threads）时，在 electron-vite 中用 electron-vite 的 `?modulePath` 导入 worker 入口（dsync `electron/main.ts`：`import hashWorkerPath from "./hash-worker?modulePath"`，配合 `electron/env.d.ts` 的类型声明）：

```ts
/** electron-vite 的 Node worker 入口：?modulePath 返回打包后的 worker 文件路径 */
declare module "*?modulePath" {
  const modulePath: string;
  export default modulePath;
}
```

- 当前三个项目都**没有**配置 `resolve.alias` 的 `@`，源码一律相对路径；新增 alias 需同步 tsconfig 的 `paths` 与 vitest（如果引入）。

`tsconfig.json`（单文件，覆盖主进程、渲染进程、e2e 与配置文件；dsync / program-groups 用 ES2023，cycle-note 用 ES2022）：

```jsonc
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noEmit": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "types": ["vite/client", "node"]
  },
  "include": [
    "src/**/*.ts", "src/**/*.d.ts", "src/**/*.vue",
    "electron/**/*.ts", "e2e/**/*.ts",
    "electron.vite.config.ts", "playwright.config.ts", "vitest.config.mts"
  ]
}
```

- 与 tauri 指南的差异：Electron 项目的 e2e 不单独一份 tsconfig，`pnpm type-check` 的 `vue-tsc --noEmit` 一次覆盖全部；因此 `e2e/` 也在 `tsconfig.json` 的 `include` 里。
- `noUnusedLocals` / `noUnusedParameters` 已开，但仍要求 oxlint 进质量门（见第 11 节）。
- 新增源码目录或配置文件时，同步更新 `tsconfig.json` 的 `include` 以及 `package.json` 里 `format` / `lint:oxlint` 的文件清单。

## 4. 主进程骨架与窗口（建议统一）

参照 `../program-groups/electron/main.ts` 的 `createWindow()`（三项目同款）：

```ts
const devUrl = process.env["ELECTRON_RENDERER_URL"];

function createWindow(): void {
  const iconPath = devUrl
    ? join(app.getAppPath(), "resources/icon.png")
    : join(process.resourcesPath, "icon.png");

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "<App Title>",
    icon: iconPath,
    autoHideMenuBar: true,
    backgroundColor: "#0b0d12",
    webPreferences: {
      preload: join(app.getAppPath(), "out/preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  Menu.setApplicationMenu(null);

  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(join(app.getAppPath(), "out/renderer/index.html"));
  }

  win.webContents.on("preload-error", (_event, preloadPath, error) => {
    log.error(`[preload] ${preloadPath} ${error.message}`);
  });
  win.webContents.on("render-process-gone", (_event, details) => {
    log.error(`[renderer gone] reason=${details.reason} exitCode=${details.exitCode}`);
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });
}
```

- `webPreferences` 固定三项：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: false`（preload 需要 Node 能力，三个项目都显式关沙箱）。
- **CSP（必须）**：在 `src/index.html` 的 `<head>` 放 `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" />`。生产 / e2e 保持 `connect-src 'self'`；dev 由 `electron.vite.config.ts` 的 renderer 插件在 `transformIndexHtml` 且 `ctx.server` 存在时把 `connect-src 'self'` 替换为 `connect-src 'self' ws://localhost:* ws://127.0.0.1:*`（仅放宽 Vite HMR WebSocket，仍禁止 `unsafe-eval`；`style-src 'unsafe-inline'` 是 Vue `:style` / Vite dev 注入所需，Electron 警告不针对 style）。`file://` 的 `loadFile` 页面走 meta，不用 `onHeadersReceived`。禁止用 `ELECTRON_DISABLE_SECURITY_WARNINGS=true` 屏蔽警告。若使用自定义协议加载资源（如 program-groups 的 `pg-icon:` 图标），把协议名加入对应指令（如 `img-src 'self' data: pg-icon:`）。
- **preload 路径写 `join(app.getAppPath(), "out/preload/preload.js")`**：不要写成相对 `__dirname` 的假设路径；这条同时决定了 e2e 启动必须 `args: ["."]`（见第 12 节）。
- **图标按 dev / 打包后分支**：dev 读 `app.getAppPath()/resources/icon.png`，打包后读 `process.resourcesPath/icon.png`（由 `build.extraResources` 复制过去）。不分支会导致打包后图标路径失效。
- 加载分支用 `devUrl ? loadURL(devUrl) : loadFile(out/renderer/index.html)`；`devUrl` 即 `process.env["ELECTRON_RENDERER_URL"]`，由 `electron-vite dev` 注入。
- 菜单：dsync / program-groups 在 `whenReady` 里调用 `Menu.setApplicationMenu(null)`（不设应用菜单，功能入口放页面内）；cycle-note 用 `autoHideMenuBar: true`。新项目建议不设菜单。
- 启动日志固定一行（三个项目一致）：`[start] electron=<版本> node=<版本> data=<数据目录> db=<库路径> log=<日志路径>`，排查时直接看首行。
- 生命周期：`app.whenReady().then(...)` 里初始化数据库、注册协议/IPC、`createWindow()`；`will-quit` 关闭数据库；`window-all-closed` 非 macOS 时 `app.quit()`；`activate` 无窗口时重建。
- 窗口启动即最大化（dsync 做法）：`show: false` + `win.maximize()` + `win.once("ready-to-show", () => win.show())`，保留固定还原尺寸，不记忆上次窗口状态。窗口尺寸、最小尺寸、标题、backgroundColor 属**可不同**，但建议与深色主题背景一致（`#0b0d12` 或同色系）。
- 托盘（dsync 做法，**按需**）：普通关窗拦截 `close` 改为 `win.hide()`，托盘菜单「打开主窗口 / 退出」；`E2E=1` 时不建托盘、不拦截关窗（否则 e2e 结束时 `app.close()` 关不掉）。
- 单例锁（**现状：三个项目都没有 `requestSingleInstanceLock`**）：若新项目需要单例 / 全局资源，判断依据统一用「e2e 实例标识环境变量是否存在」，避免 e2e 多实例互相踢掉（参考 tauri 指南的同一做法）。
- IPC 处理统一包一层 `handleIpc(channel, task)`（cycle-note `electron/main.ts`）：抛错时写 `log.error("[ipc <通道>] ...")` 再重新抛出，保证失败必有日志。

## 5. 数据目录与环境判定（建议统一 + 现状差异）

判定规则（三个项目一致，见各自 `electron/main.ts`）：

| 环境 | 数据目录 | 判定 |
| --- | --- | --- |
| dev | 项目根 `<前缀>-data/` | `process.env.ELECTRON_RENDERER_URL` 存在（electron-vite dev 注入） |
| release | `app.getPath("userData")` | 否则 |
| e2e | 临时目录（环境变量覆盖） | `E2E=1` + `<APP>_DATA_DIR`，在 `app.whenReady()` 之前 `app.setPath("userData", ...)` |

- **不能用 `app.isPackaged` 判 dev**：cycle-note 起步方案记录实测 dev 下 `app.isPackaged === true`；dev / release 一律看 `ELECTRON_RENDERER_URL`。
- **提权重启不继承环境变量**：用 `Start-Process -Verb RunAs` 等 UAC 提升重新启动自身时，新进程拿不到 `ELECTRON_RENDERER_URL`；此时用 `process.defaultApp === true`（`electron.exe <appPath>` 启动时为 true，打包后为 undefined）兜底判 dev，并把当前数据目录通过命令行参数显式转发（如 mklink-manager 的 `--mkl-data-dir`）。日志与数据路径用 `app.getAppPath()`，不要用 `process.cwd()`（提权后 cwd 可能变化）。**不要转发 dev server 地址**：`electron-vite dev` 在旧 Electron 退出时直接 `process.exit`，Vite dev server 随之关闭，新进程加载旧 URL 会白屏；dev 下提权调试直接用管理员终端启动 `pnpm dev`，或让新进程加载已构建的 `out/renderer`（release 不受影响）。
- **e2e 隔离必须同时隔离 Chromium 数据**：在模块顶层（ready 前）执行 `mkdirSync(dir, { recursive: true }); app.setPath("userData", dir)`，SQLite、localStorage 一并隔离，不污染本机配置（cycle-note、program-groups 写法）。dsync 在 `DSYNC_DATA_DIR` 或 `devUrl` 存在时都 `app.setPath("userData", dataRoot())`，因此 dev 下的 Chromium 数据（localStorage 等）也落在项目数据目录内；cycle-note、program-groups 只在 e2e 时 `setPath`，dev 下 localStorage 仍写真实的系统 `userData`。建议统一为 dsync 的做法：dev 也把 `userData` 指到 `<前缀>-data/`，做到真实用户配置零污染。
- dev 数据目录加入 `.gitignore`（`<前缀>-data*/`），不提交。
- **现状差异**：
  - cycle-note：`E2E=1` + `E2E_DATA_DIR`（目录在项目内 `temp/e2e/<wN-seq>`）；只对 e2e 做 `setPath`，dev 的 `userData` 未隔离。
  - dsync：只认 `DSYNC_DATA_DIR`（不要求 `E2E=1`），目录用 `mkdtemp(join(tmpdir(), "dsync-w<W>-<seq>-"))`；dev 与 e2e 都 `setPath("userData")`。
  - program-groups：`E2E=1` + `PG_DATA_DIR`（`mkdtemp` 到系统临时目录），另有 `PG_SCAN_DIRS` / `PG_STORE_JSON` / `PG_GREEN_DIRS` / `PG_BACKUP_DIR` 覆盖业务数据源；只对 e2e 做 `setPath`，dev 的 `userData` 未隔离。
  - 建议统一：`E2E=1` 作为测试实例标识 + `<APP>_DATA_DIR` 覆盖数据目录（`CN_DATA_DIR` / `DSYNC_DATA_DIR` / `PG_DATA_DIR`），不再发明新的 `*_E2E_DATA_DIR` 类变量；dev 同样 `setPath("userData", <前缀>-data)`。

## 6. 存储：Node 内置 `node:sqlite`（建议统一）

- 用 Electron 45 自带 Node 24 的 `node:sqlite`（`import { DatabaseSync } from "node:sqlite"`）。**无原生依赖、不需要 electron-rebuild**；三个项目都用它（cycle-note `electron/database.ts`、dsync `src/lib/index-file.ts` / `main-db.ts`、program-groups `electron/db.ts`）。避免 better-sqlite3 这类原生模块在 Electron 45 上的重编译问题。
- 数据库位置 `<data>/<app>.db`：cycle-note `cycle-note.db`、dsync `dsync-main.db`（各同步根另有 `.dsync/dsync.db`）、program-groups `pg.db`。
- PRAGMA 约定：
  - 普通应用库：`PRAGMA journal_mode = WAL`、`PRAGMA foreign_keys = ON`（cycle-note、program-groups）。
  - 会被网盘 / 复制工具搬运的单文件库：`journal_mode = DELETE` + `synchronous = NORMAL`，不产生 `-wal` / `-shm` 伴生文件（dsync 索引的选择，见其起步方案 4.2）。
- 迁移：用 `db_version` 表（`version` / `name` / `applied_at`），启动时按版本号顺序执行未应用的迁移（cycle-note `electron/database.ts`）；program-groups 用 `meta.schema_version`。新项目起步就把迁移机制建好，别等第二次改表。
- 所有写入放事务里，避免半截状态；`will-quit` 时 `close()` 数据库。
- 可测性：数据库模块不 import Electron（不 import `logger.ts`），时间等依赖用参数注入，这样 Vitest 能直接测（program-groups 的 `electron/db.test.ts` / `backup.test.ts` 进 vitest include）；打点留在 `main.ts`。program-groups「经验与教训」记录过反向操作导致 vitest 崩溃的案例，不要重演。
- 不把大块二进制存进 SQLite（program-groups 图标落盘为 PNG 文件，库里只存相对路径）。
- 数据库损坏 / 不可用时的降级策略按业务定（dsync 索引损坏视为空索引重建不阻断扫描）；新项目至少在 AGENTS 里写明「库坏了会怎样」。

## 7. IPC 与 preload（建议统一）

`electron/preload.ts`：只做转发与事件订阅，**不做业务逻辑**；用 `contextBridge.exposeInMainWorld("api", { ... })` 暴露方法。

```ts
contextBridge.exposeInMainWorld("api", {
  loadLibrary: (): Promise<LibraryData> => ipcRenderer.invoke("library:load"),
  onScanProgress: (callback: (progress: ScanProgress) => void): (() => void) => {
    const listener = (_event: unknown, progress: ScanProgress): void => callback(progress);
    ipcRenderer.on("scan:progress", listener);
    return () => ipcRenderer.removeListener("scan:progress", listener);
  },
  log: (level: string, message: string): Promise<void> =>
    ipcRenderer.invoke("log:renderer", level, message),
});
```

- 通道命名 `域:动作`（小写，冒号分隔）：`note:write`、`note:matrix`、`sync:scan`、`library:load`、`groups:create`、`pairs:save`、`log:renderer`。主进程 → 渲染进程事件同名风格：`sync:progress`、`scan:progress`、`icons:progress`、`sync:execute-progress`。
- 返回值统一用 `invoke`（Promise）；长任务用 `webContents.send` 推进度事件，`invoke` 只返回最终结果（dsync、program-groups）。
- 事件订阅函数返回取消函数（`() => void`），组件卸载时必须调用，避免重复绑定。
- `src/types/api.d.ts` 里 `declare global { interface Window { api: Api } }`，渲染进程只通过 `window.api` 访问主进程能力。
- 入参全部在主进程校验（类型、范围、白名单）：如日期格式、数量上限、ID 存在性。dsync 的教训：动作类型白名单改成从类型推导的 `Set`，新增类型会编译报错而不是被静默丢弃。
- 危险入参：路径类参数 resolve 后校验仍在允许目录内（cycle-note 的日期正则防路径穿越；dsync 的 `path-guard.ts`）。
- **IPC 参数必须可结构化克隆**：禁止把 Vue 的 `ref` / `reactive` 深层代理或数组直接传给 `ipcRenderer.invoke`，先复制成纯值（`[...ids]`）或 `toRaw`；否则报 `An object could not be cloned.`（program-groups `AGENTS.md` 记录的反复踩坑）。
- 渲染进程日志走 `log:renderer`，参数固定 `(level, message)`，主进程加 `[renderer]` 前缀后写盘（三个项目一致）。

## 8. 日志（建议统一）

三个项目的 `electron/logger.ts` 同一套模板（以 `../dsync/electron/logger.ts` 为准，只换文件名）：

```ts
import { app } from "electron";
import ElectronLogger from "electron-log";
import { join } from "node:path";

/**
 * dev 与 e2e 写项目根 <前缀>.log，便于直接查看；
 * release 写 userData，避免安装目录不可写。
 */
function logFilePath(): string {
  if (process.env["E2E"] === "1" || process.env["ELECTRON_RENDERER_URL"]) {
    return join(process.cwd(), "ds.log");
  }
  return join(app.getPath("userData"), "ds.log");
}

const isE2E = process.env["E2E"] === "1";

ElectronLogger.transports.file.resolvePathFn = logFilePath;
ElectronLogger.transports.file.level = isE2E ? "debug" : "info";
ElectronLogger.transports.console.level = isE2E ? false : "warn";

export const log = ElectronLogger;
export const logPath = logFilePath();
```

- 落盘位置：dev 与 e2e 写项目根 `<前缀>.log`（`process.cwd()`），release 写 `userData/<前缀>.log`。
- 级别：文件 `info`（e2e 为 `debug`）；console 非 e2e 只留 `warn`，e2e 完全静音（避免被 Playwright 回显干扰测试输出）。三个项目目前都没有单独的 e2e 日志级别环境变量，e2e 固定 `debug`；后续需要时再加。
- 轮转：electron-log 默认单文件 1 MiB，超出后改名 `<前缀>.old.log`，同目录最多两份（dsync / program-groups 的 `日志使用说明.md`）。
- 主进程打点约定：行首带固定前缀，便于按主题检索——`[start]`（含 data / db / log 路径）、`[quit]`、`[ipc <通道>]`（IPC 失败必有）、`[preload]`、`[renderer gone]`、`[window] closed`、领域前缀（`[scan]`、`[icon]`、`[library]`、`[toast]` 等）。禁止静默 `catch`：捕获后至少写一条日志。
- 渲染进程：`void window.api.log("info", "[ui] ...")`；主进程收后加 `[renderer]` 前缀写同一份文件。
- e2e：`e2e/e2e-logger.ts`（`electron-log` 直接写项目根同一文件，`file.level = "debug"`、`console.level = false`），用例标题与结果自动写入（`▶` 开跑、`✓` 通过 / `✗` 失败），主进程 stdout/stderr 与页面 `console` / `pageerror` / `crash` 都按 `[main …]` / `[renderer …]` 前缀进同一份日志（cycle-note `e2e/fixtures.ts` 的 `bindDiagnostics` / `bindPageDiagnostics` 可直接抄）。e2e 日志器 console 必须静音，终端只保留 Playwright 结果；主进程 `ipcMain.handle` 抛错时 Electron 会把 `Error occurred in handler for '<通道>'` 与打包后堆栈打到主进程 stderr，转发进日志文件即可（如 `[ipc <通道>]` 日志已记录业务错误），不要让预期拒绝的堆栈刷终端。
- **清空日志用 `Clear-Content <前缀>.log`，不要删除文件**——主进程还持有句柄（三个项目一致）；新增日志文件同理。
- **未打包 Electron 的 `Insecure Content-Security-Policy` 警告**：dev / e2e 下渲染进程 console 会输出 `Electron Security Warning (Insecure Content-Security-Policy)`（页面无 CSP 或含 `unsafe-eval` 时）；e2e 的 `page.on("console")` 诊断会把它写成 `[renderer warning]` 进项目日志。根因是缺少 CSP，按第 4 节补 CSP 后自然消失；不要在 e2e 里过滤该警告，也不要用 `ELECTRON_DISABLE_SECURITY_WARNINGS` 掩盖。

## 9. 环境变量命名空间（可不同，但要成体系）

新项目把 `<APP>` 换成自己的短前缀（`CN_` / `DSYNC_` / `PG_`），框架与镜像变量保留原名：

| 变量 | 作用 | 生效条件 | 现状 |
| --- | --- | --- | --- |
| `ELECTRON_RENDERER_URL` | electron-vite dev 注入的 dev server 地址；唯一 dev 判定依据 | dev | 三个项目一致 |
| `E2E` | e2e 实例标识（`1`）：控制日志级别、console 静音、跳过托盘 / 拦截关窗等 | e2e | 三个项目一致 |
| `<APP>_DATA_DIR` | 数据目录覆盖 | e2e（dev / release 的默认路径不读） | cycle-note `E2E_DATA_DIR`、dsync `DSYNC_DATA_DIR`、pg `PG_DATA_DIR` |
| `E2E_INSTANCE` | 实例名（与数据目录名一致，删除时才对得上真实目录） | e2e | 仅 cycle-note |
| `PG_SCAN_DIRS` / `PG_STORE_JSON` / `PG_GREEN_DIRS` / `PG_BACKUP_DIR` | 覆盖开始菜单根目录 / Store 数据 / 绿色目录 / 备份对话框直通 | e2e | 仅 program-groups |
| `ELECTRON_MIRROR` / `ELECTRON_BUILDER_BINARIES_MIRROR` | 下载 Electron 运行时 / 打包工具的国内镜像 | 安装 / `release` | `release` 脚本内置（`cross-env`） |
| `CI` | Playwright 并发与重试开关 | CI | 仅 `playwright.config.ts` 读取 |

- `ELECTRON_RENDERER_URL` 是**框架变量**，业务代码里只用于 dev 判定与加载分支，不要拿它当业务开关。
- e2e 启动环境必须**删除继承的 `ELECTRON_RENDERER_URL`**（见第 12 节），否则应用会去连不存在的 dev server。
- 应用私有变量建议统一「`E2E=1` + `<APP>_DATA_DIR`」两件套，数据目录名与传给应用的实例标识取自同一个变量（cycle-note AGENTS 记录：目录名与实例变量不一致会删不到真实目录）。

## 10. 前端工程约定（栈可不同，约定建议统一）

- 入口：`src/index.html`（`lang="zh-CN"`，标题为产品名）→ `src/main.ts`（`createApp(App).mount("#app")`）→ `App.vue` + `style.css`。
- Tailwind CSS 4：在 `electron.vite.config.ts` 的 renderer plugins 里加 `tailwindcss()`（`@tailwindcss/vite`），`src/style.css` 首行 `@import "tailwindcss";`；**没有 `tailwind.config.js`**，主题变量用 CSS 的 `@theme { ... }` 声明（dsync 的 `style.css` 定义了 `--font-sans`）。
- 深色界面：`:root { color-scheme: dark; }`，正文背景深色；字体栈中文优先（`"Microsoft YaHei UI", "Microsoft YaHei", system-ui, …`）；字号、对比度、弹窗选型、文案规范见 [design.md](./design.md)。
- 不引 vue-router、Pinia、组件库：单窗口单页，状态放 `reactive` / composable，组件间 props / emit（三个项目 `dependencies` 只有 `vue`）。页面多到需要路由时再评估。
- `App.vue` 等组件命名按 Vue 规则；dsync 对单单词组件名（如 `Tooltip`）在 `eslint.config.mjs` 里关掉 `vue/multi-word-component-names`，其他项目按需决定。
- 前端不能 import `node:` 模块（Vite renderer 构建也不允许）。纯函数放 `src/lib/`，node 专属逻辑只让主进程 import。
- `src/lib/` 里被两端共用的模块不要引入 Node API；确实需要拆（dsync 把后缀解析抽到 `src/lib/exts.ts`，`scan.ts` 只做 re-export）。

## 11. 脚本与质量门（建议统一）

三个项目的 `package.json` scripts 一致（仅 dsync 在 lint 上多了告警升级参数），可整体照搬：

| 脚本 | 内容 |
| --- | --- |
| `dev` | `electron-vite dev` |
| `build` | `electron-vite build`（三端产物到 `out/`） |
| `test` / `test:watch` | `vitest run --reporter=dot` / `vitest` |
| `e2e` | `pnpm build && playwright test` |
| `type-check` | `vue-tsc --noEmit` |
| `format` | `oxfmt src electron e2e electron.vite.config.ts playwright.config.ts vitest.config.mts eslint.config.mjs package.json` |
| `lint:oxlint` | `oxlint src electron e2e electron.vite.config.ts playwright.config.ts vitest.config.mts` |
| `lint:eslint` | `eslint "src/**/*.{vue,html}"` |
| `lint` | `pnpm lint:oxlint && pnpm lint:eslint` |
| `lint:fix` | `oxlint --fix … && eslint --fix "src/**/*.{vue,html}"` |
| `check` | `pnpm format && pnpm lint && pnpm type-check && pnpm test && pnpm build` |
| `fix` | `pnpm format && pnpm lint:fix` |
| `release` | `pnpm build && cross-env ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/ electron-builder --publish never` |

- `pnpm check` 顺序 `format → lint → type-check → test → build`，其中第一步 `format` 是**写操作**（oxfmt 重排）；三个项目目前**没有** `format:check` 脚本，也没有 `quick` 脚本（注意：多个项目的 `AGENTS.md` 里仍写着「`check` 顺序：`format:check → …`」，以 `package.json` 为准）。编辑中途的自查可用 `pnpm type-check` / `pnpm test <路径>`；收尾按 [跨项目通用规则.md](./跨项目通用规则.md) 跑 `pnpm check`。
- e2e **不在** `check` 内，交付前单独跑 `pnpm e2e`；改了 `src/` 或 `electron/` 后一律 `pnpm e2e`（它内含 `pnpm build`），不要直接 `playwright test`，否则跑的是 `out/` 里的旧产物。
- 新增源码目录或顶层配置文件时，同步更新 `tsconfig.json` 的 `include`、`format`、`lint:oxlint`、`lint:fix` 的文件清单；新增样式入口同步 ESLint 的 `entryPoint`。
- 格式化只由 oxfmt 负责，ESLint 不启用风格规则；oxfmt 无配置文件，文件清单直接写在 scripts 里。
- **oxlint 必须进质量门**：虽然三个项目开了 `noUnusedLocals` / `noUnusedParameters`，`vue-tsc` 覆盖类型与未使用变量，但 oxlint 毫秒级、在 check 里先跑早失败，且规则集（如 `no-await-in-loop` 的开关、`suspicious` / `perf` 分类）只有它管；`.oxlintrc.json` 模板：

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "env": { "node": true, "browser": true },
  "categories": { "correctness": "error", "suspicious": "warn", "perf": "warn" },
  "rules": {
    "no-unused-vars": [
      "error",
      { "argsIgnorePattern": "^_", "varsIgnorePattern": "^_", "ignoreRestSiblings": true }
    ],
    "no-unused-private-class-members": "error",
    "no-unused-labels": "error"
  }
}
```

- dsync 另在 `.oxlintrc.json` 关闭 `no-await-in-loop`（目录递归与动作串行是刻意设计），并把 `lint:oxlint` 升级为 `--deny-warnings`、`lint:eslint` 加 `--max-warnings=0`。建议新项目直接以 `--deny-warnings` / `--max-warnings=0` 起步；既存项目清理完存量后收紧。dsync 的 `tsconfig` 用 ES2023 才可用 `toSorted`（与 `lib` 对应）。
- ESLint 只覆盖 `src/**/*.{vue,html}`：`eslint-plugin-vue`（flat/essential）＋ `vue/no-unused-vars`，`src/**/*.vue` 与 `src/**/*.html` 上启用 `eslint-plugin-better-tailwindcss` 的三条规则（`no-unknown-classes` error、`no-duplicate-classes` error、`no-conflicting-classes` warn），`settings["better-tailwindcss"].entryPoint = "src/style.css"`；`ignores` 里加上 `out/**`、`release/**` 与本项目数据目录。解析器链：`vue-eslint-parser` + `@typescript-eslint/parser`（vue）、`@html-eslint/parser`（html）。
- `release` 脚本用 `cross-env` 内置 npmmirror 镜像，不依赖系统环境变量；不要自动执行 `pnpm release`（program-groups AGENTS 的约定），由用户手动触发。

## 12. 测试体系与 e2e 骨架（建议统一）

### 12.1 分层与 Vitest

- 三层分工：纯逻辑（含同步核心、SQLite 模块）→ Vitest；只有真实 Electron 跨端链路 → Playwright e2e；需要注入失败/延迟的场景一律放 Vitest，不在 e2e 里包 IPC。
- `vitest.config.mts` 独立于 electron-vite 配置，node 环境，不引 jsdom：

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    /* 单元测试只跑 src；e2e 由 Playwright 单独执行 */
    include: ["src/**/*.test.ts"],
  },
});
```

- program-groups 把主进程可单测模块一起纳入：`include: ["src/**/*.test.ts", "electron/**/*.test.ts"]`；dsync 因大量真实文件读写把 `testTimeout` 放到 `20_000`（并注释原因）。其余项目保持默认。
- 测试文件命名与位置见第 2 节（`<源文件>.test.ts` 平铺）。

### 12.2 Playwright 配置

`playwright.config.ts`（三个项目一致的部分）：

```ts
import process from "node:process";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  /* 单条用例上限 10s，断言与其他显式等待默认 5s；见 AGENTS.md 的 e2e 约定 */
  timeout: 10_000,
  expect: { timeout: 5_000 },
  forbidOnly: !!process.env.CI,
  /* retry 对 electron 用例没有正面作用（失败都是确定性失败），取消 */
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  fullyParallel: false,
  reporter: "list",
  use: { trace: "on-first-retry" },
});
```

- 超时默认：单条用例上限 10s，断言与其他显式等待默认 5s（与 [跨项目通用规则.md](./跨项目通用规则.md) 一致）；显式 `timeout` 与默认相同就不写，不同必须注释原因。用例内不写 `test.setTimeout`——启动耗时交给 fixture 自己的 timeout（`slot` 15s、`window` 30s），不计入用例耗时。
- `retries`：dsync / program-groups 明确设 `0`（electron 失败是确定性失败）；cycle-note 还保留 `CI ? 2 : 0`。建议统一为 `0`。
- `use`：program-groups 用 `trace: "retain-on-failure", screenshot: "only-on-failure"`；其余为 `trace: "on-first-retry"`。失败排查依赖 `test-results/<用例>/error-context.md` 页面快照 + 项目日志，建议至少 `trace: "retain-on-failure"`。

### 12.3 fixture 骨架（成套照搬）

- **Playwright 没有文件级 fixture**：在 worker 级维护实例池，按 `testInfo.file` 切换——同文件复用同一 Electron 实例，换文件时关旧实例、删数据目录、起新实例。三个项目都实现了这一点（cycle-note 的 `window` fixture、dsync / program-groups 的 `slot` fixture）。推荐以 program-groups 的 `slot` 形状为模板（信息最全）：

```ts
interface AppSlot {
  app: ElectronApplication;
  page: Page;
  base: string;      // 实例的临时根目录，随实例销毁
  appData: string;   // 传给 <APP>_DATA_DIR
  relaunch(): Promise<void>; // 关旧起新，同一数据目录
}
```

- 启动（`e2e/e2e-helper.ts` 的 `launchApp`）：`args: ["."]`（**传 `out/main/main.js` 会让 `app.getAppPath()` 指向 `out/main`、preload 路径拼成 `out/main/out/preload/preload.js` 而白屏**）；环境变量复制 `process.env` 后**删除 `ELECTRON_RENDERER_URL`**，再注入 `E2E=1` 与 `<APP>_DATA_DIR`；数据目录用 `mkdtemp(join(tmpdir(), "<app>-w<W>-<seq>-"))` 或项目内 `temp/e2e/<wN-seq>`。
- 清理契约：先 `await app.close()`，再 `rm(dir, { recursive: true })`，全部 best-effort 不抛；实例重启用 `slot.relaunch()`（不要自己 `launch`），relaunch 后必须重新取 `slot.page`。失败用例不能让脏状态带进下一个用例：program-groups 在失败后 `discard` 实例，下一个用例重建；cycle-note 用 `window.reload()` 复位（首个用例不 reload）。两者选其一，写进 e2e 约定。
- fixture 按需提供 `relaunch()`（验证重启持久化 / 启动回填）与业务 fixture 工厂（program-groups 在 `createSlot` 里固定创建 fixture 快捷方式 / 目录）；造数据用独立空文件（`createFakeExe`）与批量 PowerShell（`createShortcuts`，一次调用创建全部，逐条会吃掉 10s 预算）。
- 生命周期：`worker` 级 pool 在 `await use()` 之后（worker 结束）统一 dispose；`slot` / `window` fixture 的启动 timeout 单独设置（15s / 30s）。
- 日志：fixture 自动把用例标题与结果写进项目日志（`▶` / `✓ 通过` / `✗`）；`bindDiagnostics` 把主进程 stdout/stderr、页面 console / pageerror / crash 写进日志，过滤 `Debugger ending on ws://` 这类正常关闭噪声。
- 不要用变量名 `window` 接 `app.firstWindow()` 的返回值（dsync 起步方案记录：它会遮蔽浏览器全局 `window`，evaluate 回调里的 `window.api` 被推断成 Playwright 的 `Page`）；fixture 解构时用 `const { page } = slot`。
- 启动前等待页面就绪：`await window.waitForLoadState("domcontentloaded")` 再等一个稳定可见的语义元素（不要用固定 `sleep`）。

### 12.4 定位器与断言（承自跨项目通用规则）

- 一律语义化定位：`getByRole` / `getByLabel` / `getByText` / `getByTitle` / `getByPlaceholder` / `getByAltText`；`getByRole(role, { name, exact: true })`，其余文本定位也一律 `{ exact: true }`；确需子串用锚定正则并在该行注释理由。`.first()` / `.nth(i)` 只在顺序本身有含义时用并注明依据。
- 先限定作用域（如先 `getByRole("dialog", { name, exact: true })` 再在内部定位）；状态断言用属性（`aria-pressed` / `checked` / `disabled`），不用文案互斥。
- 布局几何断言用 `data-testid` + `boundingBox()`，不用 evaluate 遍历文本定位元素。
- 时间类测试：`page.clock.setFixedTime` 只 mock 渲染进程 `Date`，主进程与 SQLite 时间戳管不到；历史时间戳用 SQL seed，判定逻辑优先下沉纯函数 + 注入时间单测。详见 [playwright使用经验.md](./playwright使用经验.md)。
- 运行 e2e 时完整读取输出，不截断不过滤；非必要不全量，`pnpm e2e <文件>` 只跑相关文件；全量失败先单跑失败文件判断是否为并行偶发。
- 改 e2e 用例同步更新 `e2e/e2e-readme.md` 的覆盖范围。

## 13. 打包与发布（建议统一）

electron-builder 配置写在 `package.json` 的 `build` 字段（三个项目仅 `appId` / `productName` 不同）：

```jsonc
"build": {
  "appId": "com.<app>.perphyyoung",          // 可不同：反向域名
  "productName": "<App Name>",               // 可不同
  "directories": { "output": "release" },
  "files": ["out/**/*"],
  "extraResources": [{ "from": "resources/icon.png", "to": "icon.png" }],
  "win": {
    "icon": "resources/icon.png",
    "target": [{ "target": "nsis", "arch": ["x64"] }]
  },
  "nsis": {
    "oneClick": false,
    "allowToChangeInstallationDirectory": true,
    "createDesktopShortcut": true,
    "deleteAppDataOnUninstall": false
  }
}
```

- `extraResources` 把 `resources/icon.png` 复制到 `process.resourcesPath/icon.png`，与主进程的打包后图标路径配套；`win.icon` 指向同一张 PNG（electron-builder 自动生成 `.ico`）。图标要求实测三个项目均为 512×512 RGBA PNG（8 bit、colorType 6）。
- `nsis`：非一键安装、允许改安装目录、建桌面快捷方式、**卸载不删除 userData**（用户数据保留）。
- `files` 只收 `out/**/*`（构建产物），不含源码 / 配置 / 数据目录。
- `release` 脚本已内置 `cross-env` 的 npmmirror 镜像与 `--publish never`，产物输出到 `release/`；Windows 安装包文件名形如 `release/<Product> Setup <version>.exe`（dsync 起步方案记录为 `dsync Setup 0.1.0.exe`，约 118 MiB）。
- 发布前用本机安装一次并验证：dev 数据目录与 release `userData` 分离、图标显示正常、卸载不删数据。
- 版本号只有一个事实源：`package.json.version`（无 tauri 那样的第二份配置；electron-builder 默认读 `package.json` 的 `version`）。

## 14. 忽略规则与仓库卫生（建议统一）

`.gitignore` 模板（三个项目一致，仅数据目录名按项目前缀改）：

```gitignore
node_modules
out
release
<前缀>-data*/
*.log
tmp*
temp*
test-results
```

- 仓库卫生：
  - 数据目录（`cn-data*/`、`ds-data*/`、`pg-data*/`）是运行产物，不入库；日志 `*.log` 不入库。
  - `temp*/`、`tmp*`、`test-results/` 不入库。临时文件写 `temp/`，评估后确认长期有用再移入 `scripts/` 并纳入版本管理（program-groups AGENTS 约定）。
  - `pnpm-lock.yaml` 入库；`out/`、`release/` 不入库。
- 文档分工（对齐三个项目现有实践）：
  - `AGENTS.md`：项目约束、明确取舍、文件分工、命令、数据、日志、e2e 约定；开头固定引用 `../pbp/跨项目通用规则.md` 并声明「当前项目的框架为 electron，跨项目通用规则中的 tauri/rust 部分可忽略」。
  - `design.md`：界面与交互规则（弹窗选型、布局、状态、文案位置）。
  - `<app>起步方案.md`：MVP 范围、架构、数据模型、IPC、验收标准、决策记录、实现状态；**不列具体文件列表**（目录树 / 逐文件清单属于易变实现细节，方案只说明分层原则与各层职责，具体文件在实现时按需拆分）。
  - `通用语言.md`：术语与中英文对照（按需）。
  - `日志使用说明.md`：日志位置、级别、打点前缀、清空方式。
  - `e2e/e2e-readme.md`：各 spec 覆盖范围与 e2e 约定；改 e2e 必须同步。
  - `scripts/scripts-readme.md`：每个脚本的用途、输入输出与运行方式；改脚本必须同步。
  - `todo.md`：仅临时进度，完成即清，不进项目文档。
  - 文档同步约定：新增术语先改 `通用语言.md`，新增交互先改 `design.md`，功能与数据 / 命令变化同步 `起步方案.md`、`AGENTS.md`。
- 项目内经验沉淀到项目自己的「经验与教训」类文档（program-groups 的 `经验与教训.md`、dsync 的教训章节）；跨项目通用的沉淀到 `pbp/`。

## 15. 建议统一的硬约定（跨项目一致，省排查时间）

1. 命令一律 **PowerShell 7** 写，串联用 `&&` / `||`；执行项目 `package.json` 里的脚本时完整读原始输出，禁止管道截断后再下结论。
2. **renderer 不 import `node:` 模块**；可共用的纯函数放 `src/lib/`，主进程与渲染进程共用，Vitest 在 node 环境覆盖。
3. dev / release 一律用 `process.env.ELECTRON_RENDERER_URL` 判定，**禁止用 `app.isPackaged`**；会自提权重启的应用需用 `process.defaultApp` 兜底并显式转发数据目录，不要转发 dev URL（见第 5 节）。
4. **e2e 隔离两件套**：`E2E=1` + `<APP>_DATA_DIR`，在主进程 ready 前 `app.setPath("userData", ...)`；e2e 启动环境必须删除 `ELECTRON_RENDERER_URL`。
5. **Playwright 启动 Electron 一律 `args: ["."]`**，不要传 `out/main/main.js`。
6. **IPC 入参主进程校验 + 失败日志 `[ipc <通道>]`**；主进程 / 渲染进程之间只传可结构化克隆的纯数据（不传 Vue 代理）。
7. **e2e 定位器语义化且 `exact: true`**；状态用属性断言；时间类测试用 `page.clock` / SQL seed（见 [playwright使用经验.md](./playwright使用经验.md)）。
8. **跑 e2e 只通过 `pnpm e2e`**（内含 build），不要直接 `playwright test`；e2e 输出完整读。
9. **日志清空用 `Clear-Content <前缀>.log`**，不删除正在写入的日志文件；主进程 / 渲染进程 / e2e 共用同一份日志文件，按前缀区分来源。
10. **数据目录与日志不入库，lock 入库**；新增源码目录或配置文件时同步更新 `tsconfig.json` 与 `package.json` 的 format / lint 文件清单。
11. 收尾只跑 **`pnpm check`**，不达标不提交；编辑中途自查用 `pnpm type-check` / `pnpm test <路径>`；`release` 由用户手动执行。
12. 每个项目保留一份「经验与教训」式踩坑记录；新项目起步先抄本清单、再抄配置。
13. **起步方案不列具体的文件列表**：方案文档只说明分层原则与各层职责（如「纯逻辑放 `src/lib/`、OS / SQLite 在主进程、测试与源文件平铺」），不列目录树、逐文件清单或逐个组件 / 测试文件名——这类清单随实现演进很快过期，文件结构以代码与目录本身为准。
14. **必须配置 CSP**：`src/index.html` 内置生产严格 CSP（`script-src 'self'`，禁止 `unsafe-eval`）；dev 仅由 `electron.vite.config.ts` 的 `transformIndexHtml` 插件为 serve 放宽 `connect-src` 的本地 WebSocket；禁止用 `ELECTRON_DISABLE_SECURITY_WARNINGS` 或日志过滤屏蔽 Electron 安全警告。

## 16. 现状差异与建议统一（三个项目对照）

以下是三个项目**目前不一致**的点（均已核对实际文件）；「建议」列是新项目应取的值，既存项目有机会再收敛：

| 项 | cycle-note | dsync | program-groups | 建议 |
| --- | --- | --- | --- | --- |
| e2e 数据目录变量 | `E2E=1` + `E2E_DATA_DIR` | `DSYNC_DATA_DIR`（不要求 `E2E=1`） | `E2E=1` + `PG_DATA_DIR` | `E2E=1` + `<APP>_DATA_DIR` |
| dev 的 userData 隔离 | 仅 e2e `setPath`（dev 写真实 userData） | dev 与 e2e 都 `setPath` 到数据目录 | 仅 e2e `setPath`（dev 写真实 userData） | dev 也 `setPath` 到 `<前缀>-data/` |
| e2e 临时目录位置 | 项目内 `temp/e2e/<wN-seq>` | `mkdtemp` 到系统临时目录 | `mkdtemp` 到系统临时目录 | 系统临时目录（`mkdtemp`），不污染仓库 |
| e2e fixture | `window` fixture，用例间 `reload` 复位 | `slot`（app/page/base/appData/relaunch） | `slot` + 失败 `discard` + 业务 fixture | `slot` + `relaunch` + 失败 `discard` |
| e2e 启动参数 | `args: [process.cwd()]` | `args: ["."]` | `args: ["."]` | `args: ["."]`（两者等价，统一写法） |
| playwright `retries` | `CI ? 2 : 0` | `CI ? 2 : 0` | `0` | `0` |
| playwright `use` | `trace: on-first-retry` | `trace: on-first-retry` | `trace: retain-on-failure` + `screenshot: only-on-failure` | `retain-on-failure` + `only-on-failure` |
| Vitest include | `src/**/*.test.ts` | `src/**/*.test.ts`（`testTimeout: 20_000`） | `src/**/*.test.ts` + `electron/**/*.test.ts` | 默认只 `src`；主进程可测模块多时加 `electron`；超时按需并注释 |
| oxlint 告警 | 不升级 | `--deny-warnings` | 不升级 | `--deny-warnings` |
| eslint 告警 | 不升级 | `--max-warnings=0` | 不升级 | `--max-warnings=0` |
| tsconfig `lib` | ES2022 | ES2023 | ES2023 | ES2023（或按需，与 `.oxlintrc.json` / 代码用法一致） |
| 应用菜单 | `autoHideMenuBar: true` | `Menu.setApplicationMenu(null)` | `Menu.setApplicationMenu(null)` | 不设应用菜单（`Menu.setApplicationMenu(null)`） |
| 托盘 | 无 | 有（`E2E=1` 关闭） | 无 | 按需；有则 `E2E=1` 关闭且不拦截关窗 |
| 启动即最大化 | 否 | 是 | 否 | 可不同；要用按 dsync 的 `show:false + maximize + ready-to-show` |
| 单例锁 | 无 | 无 | 无 | 按需；若加，统一由 e2e 实例标识环境变量控制跳过 |
| 主进程日志前缀 | `[ipc 通道]`、`[preload]`、`[renderer gone]` | 同左，另加 `[window] closed` | 同左，另加 `[start]`/`[quit]`/`[icon]` 等领域前缀 | 采用同一组基础前缀，领域前缀按需 |
| e2e 日志 console 级别 | 主进程 e2e 下 `false`；e2e 日志器 `false` | 主进程 e2e 下 `false`；e2e 日志器 `false` | 主进程 e2e 下 `false`；e2e 日志器 `false` | 主进程 e2e 下静音；e2e 日志器统一 `false`（诊断完整写日志文件，终端只留 Playwright 结果） |
| 依赖写死 | 仅 electron 写死 | electron、koffi 写死 | 仅 electron 写死 | 新项目全部 `--save-exact` 写死，lock 入库 |
| `format:check` / `quick` 脚本 | 无 | 无 | 无 | 见第 17 节方案 D（按需补充） |
| e2e 定位器静态门 | 无 | 无 | 无 | 见第 17 节方案 C（建议补） |
| 经验记录文档 | 起步方案 + AGENTS | 起步方案 + AGENTS + 日志说明 + 脚本说明 | 起步方案 + AGENTS + 经验与教训 + 算法设计 + 脚本说明等 | 起步就把 `经验与教训.md` 建起来 |

## 17. 配套内容方案

以下是把本指南落成「可复用资产」的建议方案，按优先级排序，每项可独立落地。**方案 A 已落地**（模板在 `templates/electron/`，使用说明见 `templates/README.md`，生成脚本为 `templates/scaffold.mjs`）；方案 B–E 仍是方案，未改动任何项目代码。

### 方案 A（P0）：共享起步模板 `pbp/templates/electron/`

- 目标：新项目不再手动比对三个仓库拼配置，复制一份即可跑通 `pnpm dev` 与 `pnpm check`。
- 内容：把三个项目逐字一致的配置文件原样收进模板目录，占位符用 `{{app}}`（短前缀，如 `cn`）、`{{AppTitle}}`（显示名）、`{{appId}}`（如 `com.xxx.perphyyoung`）、`{{dataDir}}`（`<app>-data`）、`{{logFile}}`（`<app>.log`）、`{{APP}}`（变量前缀大写）：
  - 根：`electron.vite.config.ts`、`tsconfig.json`、`vitest.config.mts`、`playwright.config.ts`、`.oxlintrc.json`、`eslint.config.mjs`、`pnpm-workspace.yaml`、`.gitignore`、`AGENTS.md` 骨架、`日志使用说明.md` 骨架、`design.md` 骨架（指向 pbp）、`README.md` 骨架。
  - `electron/`：`main.ts` 骨架（窗口 + 数据目录 + IPC 样板 + 日志首行）、`preload.ts` 骨架、`logger.ts`。
  - `src/`：`index.html`、`main.ts`、`App.vue`、`style.css`、`types/api.d.ts`。
  - `e2e/`：`fixtures.ts`（slot 版）、`e2e-helper.ts`、`e2e-logger.ts`、`e2e-readme.md` 骨架、`01-app-shell.spec.ts` 骨架。
  - `scripts/scripts-readme.md` 骨架。
- 落地方式（已实施）：模板位于 `templates/electron/`，使用说明 `templates/README.md`，占位符替换脚本 `templates/scaffold.mjs <目标目录> --name <app> [--title <标题>] [--app-id <appId>]`；也可手工复制后按说明全局替换。模板额外附带 `resources/icon.png` 占位图标与 `src/lib/example.ts` / `example.test.ts` 最小示例（保证空项目 `pnpm test` 有测试可跑，接入业务后可删）。
- 安全基线（已内置于模板）：`src/index.html` 带生产 CSP meta（无 `unsafe-eval`）；`electron.vite.config.ts` 带 `devCspPlugin`，仅 serve 时把 `connect-src` 放宽到本地 WebSocket（`ws://localhost:* ws://127.0.0.1:*`），build / e2e 保持 `connect-src 'self'`。
- 验收：在空目录按模板生成后 `pnpm install && pnpm exec install-electron && pnpm dev` 能起、`pnpm check` 全绿、`pnpm e2e` 通过。
- 影响范围：只新增 `pbp/templates/`，不动三个现有项目。

### 方案 B（P0）：统一 e2e 隔离与 fixtures

- 目标：消除第 16 节第一行差异，让「抄 e2e 骨架」不再需要二次改造。
- 内容：
  - 主进程数据目录判定统一为：`E2E=1` 时读环境变量 `<APP>_DATA_DIR`（即 `process.env["<APP>_DATA_DIR"]`），存在则在模块顶层 `mkdirSync` + `app.setPath("userData", e2eDataDir)`；dev 判定仍走 `ELECTRON_RENDERER_URL`。
  - `e2e/e2e-helper.ts` 的 `launchApp` 统一：`args: ["."]`、`e2eEnv` 删除 `ELECTRON_RENDERER_URL`、`mkdtemp(join(tmpdir(), "<app>-w<W>-<seq>-"))`。
  - `e2e/fixtures.ts` 统一为 slot 形状 + `relaunch()` + 失败 `discard` + 用例标题日志 + 诊断绑定。
- 迁移步骤（既有项目按需）：dsync 给 `main.ts` 的 `DSYNC_DATA_DIR` 分支补 `E2E=1` 判断（或在文档里明确「dsync 例外」）；cycle-note 把 `E2E_DATA_DIR` 改名 `CN_DATA_DIR`，e2e fixture 目录从项目内 `temp/` 迁到 `tmpdir()`；program-groups 保持现状即可。
- 验收：三项目 `pnpm e2e` 通过；e2e 运行后工作区无新增数据目录 / 日志以外的残留。
- 影响文件：各项目 `electron/main.ts`、`e2e/fixtures.ts`、`e2e/e2e-helper.ts`（以及各自 `AGENTS.md` / 日志说明里的变量名）。

### 方案 C（P1）：e2e 定位器静态门 `scripts/check-e2e-locators.mjs`

- 目标：把 [跨项目通用规则.md](./跨项目通用规则.md) 的「强制手段」落到 Electron 项目（目前三个项目都没有这个脚本）。
- 内容：扫描 `e2e/**/*.spec.ts` 与 `e2e-helper.ts`，检查 `getByRole` / `getByText` / `getByTitle` / `getByLabel` / `getByAltText` / `getByPlaceholder` 的名称或文本参数：缺 `{ exact: true }` 且不是锚定正则（`^...$`）时失败；该行带 `locator-allow-substring` 注释则豁免。支持 `--fix` 自动补 `exact: true`、`--all` 查看页面级欠账。
- 挂载：`package.json` 加 `"lint:e2e-locators": "node scripts/check-e2e-locators.mjs"`，放进 `check`（`lint:oxlint` 之后、`type-check` 之前）。
- 落地顺序：先在单项目跑 `--fix` 补存量 → `pnpm e2e` 全量通过 → 再挂进 `check`。注意现有断言里有些名称定位带子串（如 `getByLabel("显示列数")`、`getByRole("row", { name: "应用名" })`），跑 `--fix` 后逐一核对不会因 strict mode 变化而误伤。
- 验收：故意写一条缺 `exact` 的定位被脚本拒绝；`pnpm check` 含该步骤；全量 e2e 通过。
- 影响文件：新增 `scripts/check-e2e-locators.mjs` 与 `scripts/scripts-readme.md` 条目；各项目 `package.json` scripts 与 `AGENTS.md`。

### 方案 D（P1）：只读 `quick` 脚本与 `format:check`

- 目标：对齐跨项目通用规则里「中间步骤 `pnpm quick`（只读校验）/ 收尾 `pnpm check`（全量）」的分工，同时修正 `AGENTS.md` 中「`format:check`」与实际脚本名不一致的问题。
- 内容：
  - `"format:check": "oxfmt --check src electron e2e electron.vite.config.ts playwright.config.ts vitest.config.mts eslint.config.mjs package.json"`（已实测 dsync 项目的 `oxfmt --help` 支持 `--check`，只读检查不写文件；不带 `--check` 时默认 `--write`）。
  - `"quick": "pnpm format:check && pnpm lint && pnpm type-check"`（只读、不写文件、不产产物、秒级）。
  - `check` 保持现有 `format && lint && type-check && test && build` 不变（收尾会重排文件并跑测试构建）。
  - 同步把 `AGENTS.md` 里的命令表与「`check` 顺序」更正为实际脚本名（`format` 而非 `format:check`），并补 `quick` 说明。
- 验收：`pnpm quick` 不修改工作区；改一个格式错误后 `quick` 失败、`check` 修复并全绿。
- 影响文件：各项目 `package.json`、`AGENTS.md`。

### 方案 E（P2）：版本写死与依赖基线对齐

- 目标：消除「manifest 写 `^`、lock 实际装到更高 patch」的漂移（实测 dsync 的 Vite 8.3.8 / Tailwind 4.3.5）。
- 内容：新项目从模板开始就 `--save-exact`；既有项目选一个统一时间点把 devDependencies 与 dependencies 全部去掉 `^` / `~` 写成当前 lock 里的版本，之后升级走「多项目一起改 manifest → `pnpm install` 更新 lock → 各自 `pnpm check`」。
- 验收：三个项目 `package.json` 无 `^` / `~`；`pnpm install --frozen-lockfile` 通过；`pnpm check` 全绿。
- 影响文件：各项目 `package.json`、`pnpm-lock.yaml`。

## 附：新项目起步 checklist

- [ ] `package.json`：`name` / `version` / `description` / `author`、`main: "out/main/main.js"`、`packageManager: "pnpm@12.18.0"`、scripts 照抄（改名数据目录无关项）、`build` 字段（appId / productName / 图标 / NSIS）
- [ ] `pnpm-workspace.yaml`：`allowBuilds` 放行 `electron` 与 `electron-winstaller`（+ 项目原生依赖，如有）；`minimumReleaseAgeExclude` 按需要保留
- [ ] 安装后确认 `node_modules/electron/dist` 存在，否则 `pnpm exec install-electron`（国内带 `ELECTRON_MIRROR`）
- [ ] `electron.vite.config.ts`：三端显式 `rollupOptions.input`、`externalizeDeps: true`、renderer `root: "src"` + `vue()` + `tailwindcss()`
- [ ] `tsconfig.json`：strict / noUnusedLocals / noUnusedParameters / noEmit / Bundler，include 覆盖 `src`、`electron`、`e2e` 与全部配置文件
- [ ] `src/index.html`：`<head>` 含生产 CSP meta（`script-src 'self'`、无 `unsafe-eval`；`connect-src 'self'`）；`electron.vite.config.ts` 含 `devCspPlugin`（仅 serve 时放宽 `ws://localhost:* ws://127.0.0.1:*`）
- [ ] `electron/main.ts`：窗口骨架（`contextIsolation` / `nodeIntegration:false` / `sandbox:false` / preload 路径 / dev-release 加载分支 / 图标分支 / 诊断日志）、数据目录（`ELECTRON_RENDERER_URL` 判定 + e2e `setPath`）、启动日志首行、`will-quit` 关库、`window-all-closed`
- [ ] `electron/preload.ts` + `src/types/api.d.ts`：`window.api` 方法、事件订阅返回取消函数、`log:renderer`
- [ ] `electron/logger.ts`：dev/e2e 写项目根 `<前缀>.log`、release 写 `userData`；e2e `debug` / dev `info`；console e2e 静音、其他 `warn`
- [ ] 数据存储：`node:sqlite`（或按业务），启动建表 / 迁移，库路径 `<data>/<app>.db`
- [ ] 样式：`@tailwindcss/vite` + `@import "tailwindcss";`；`:root { color-scheme: dark; }`；中文优先字体栈；弹窗 / 字号规范遵循 pbp/design.md
- [ ] `.gitignore`：`node_modules` / `out` / `release` / `<前缀>-data*/` / `*.log` / `tmp*` / `temp*` / `test-results`
- [ ] `vitest.config.mts`（node 环境、include 规则）、`playwright.config.ts`（timeout 10s / expect 5s / workers / fullyParallel false / reporter list）
- [ ] `.oxlintrc.json`（categories + no-unused-vars 规则，`--deny-warnings` 起步）、`eslint.config.mjs`（vue html + better-tailwindcss，ignores 数据目录）
- [ ] e2e 骨架：`fixtures.ts`（slot + relaunch + 失败 discard + 日志）、`e2e-helper.ts`（`launchApp` args `["."]`、删除 `ELECTRON_RENDERER_URL`、`mkdtemp`）、`e2e-logger.ts`、`e2e-readme.md`
- [ ] 文档：`AGENTS.md`（引用 `../pbp/跨项目通用规则.md`、声明 electron 框架、命令 / 数据 / 日志 / e2e 约定）、`日志使用说明.md`、`经验与教训.md`（可空起点）、`README.md`
- [ ] `resources/icon.png`：512×512 RGBA
- [ ] `pnpm check` 跑通一次；`pnpm e2e` 跑通一次；`pnpm dev` 确认数据写入 `<前缀>-data/`；`pnpm release` 由用户手动执行并本机安装验证
- [ ] 对照第 16 节确认没有引入新的现状差异

## 附：三个 Electron 项目对照表（查细节用）

| 想查的东西 | cycle-note 的位置 | dsync 的位置 | program-groups 的位置 |
| --- | --- | --- | --- |
| 构建与依赖基线 | `../cycle-note/package.json` | `../dsync/package.json` | `../program-groups/package.json` |
| electron-vite / tsconfig / vitest / playwright 配置 | 各自根目录同名文件 | 同左 | 同左 |
| 质量配置 | `.oxlintrc.json`、`eslint.config.mjs` | 同左（`--deny-warnings`、关 `no-await-in-loop`） | 同左 |
| 主进程窗口、IPC、数据目录 | `../cycle-note/electron/main.ts` | `../dsync/electron/main.ts` | `../program-groups/electron/main.ts` |
| 日志配置 | `../cycle-note/electron/logger.ts`、`AGENTS.md` | `../dsync/electron/logger.ts`、`日志使用说明.md` | `../program-groups/electron/logger.ts`、`日志使用说明.md` |
| preload 与 `window.api` 类型 | `../cycle-note/electron/preload.ts`、`src/types/api.d.ts` | `../dsync/electron/preload.ts`、`src/types/api.d.ts` | `../program-groups/electron/preload.ts`、`src/types/api.d.ts` |
| 数据库与迁移 | `../cycle-note/electron/database.ts` | `../dsync/src/lib/index-file.ts`、`main-db.ts` | `../program-groups/electron/db.ts`、`db.test.ts` |
| 可单测核心逻辑 | `../cycle-note/src/lib/` | `../dsync/src/lib/` | `../program-groups/src/lib/`、`electron/*.test.ts` |
| 样式与设计规范 | `../cycle-note/src/style.css` | `../dsync/src/style.css`、`design.md`、`通用语言.md` | `../program-groups/src/style.css`、`design.md`、`通用语言.md` |
| e2e 骨架与覆盖范围 | `../cycle-note/e2e/fixtures.ts`、`e2e/` | `../dsync/e2e/fixtures.ts`、`e2e-readme.md` | `../program-groups/e2e/fixtures.ts`、`e2e-readme.md` |
| 项目规则与踩坑 | `../cycle-note/AGENTS.md` | `../dsync/AGENTS.md` | `../program-groups/AGENTS.md`、`经验与教训.md` |
| 设计与决策记录 | `../cycle-note/周记cycle-note起步方案.md` | `../dsync/dsync起步方案.md` | `../program-groups/pg起步方案.md`、`算法设计.md` |
| 长期脚本 | — | `../dsync/scripts/`（`scripts-readme.md`） | `../program-groups/scripts/`（`scripts-readme.md`） |
| 跨项目通用约定 | `../pbp/跨项目通用规则.md` | 同左 | 同左 |
| e2e 时间类测试经验 | `../pbp/playwright使用经验.md` | 同左 | 同左 |
