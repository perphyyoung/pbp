import { app, BrowserWindow, ipcMain, Menu, shell } from "electron";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { log, logPath } from "./logger";

const devUrl = process.env["ELECTRON_RENDERER_URL"];
const dataDirOverride = process.env["{{APP}}_DATA_DIR"];

/** dev 写项目根 {{dataDir}}；e2e 通过 {{APP}}_DATA_DIR 隔离；release 用 userData */
function dataRoot(): string {
  if (dataDirOverride) return dataDirOverride;
  return devUrl ? join(app.getAppPath(), "{{dataDir}}") : app.getPath("userData");
}

/* localStorage 等 Chromium 数据跟着应用数据目录走：e2e 与 dev 都不污染真实用户配置 */
if (dataDirOverride || devUrl) {
  mkdirSync(dataRoot(), { recursive: true });
  app.setPath("userData", dataRoot());
}

const LOG_LEVELS = new Set(["error", "warn", "info", "debug"]);

function handleIpc<T>(channel: string, task: () => T): T {
  try {
    return task();
  } catch (error) {
    log.error(`[ipc ${channel}] ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }
}

/* 示例通道：接入业务后删除或替换 */
ipcMain.handle("app:ping", (): string => handleIpc("app:ping", () => "pong"));

ipcMain.handle("log:renderer", (_event, level: unknown, message: unknown): void => {
  if (typeof level !== "string" || !LOG_LEVELS.has(level)) throw new Error("无效日志级别");
  if (typeof message !== "string") throw new Error("无效日志内容");
  log[level as "error" | "warn" | "info" | "debug"](`[renderer] ${message}`);
});

function appIconPath(): string {
  // dev 读项目根 resources；打包后 extraResources 把它复制到 resourcesPath 顶层
  return devUrl
    ? join(app.getAppPath(), "resources/icon.png")
    : join(process.resourcesPath, "icon.png");
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "{{AppTitle}}",
    icon: appIconPath(),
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

app.whenReady().then(() => {
  log.info(
    `[start] electron=${process.versions.electron} node=${process.versions.node} ` +
      `data=${dataRoot()} log=${logPath}`,
  );
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("will-quit", () => {
  log.debug("[quit] 应用退出");
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
