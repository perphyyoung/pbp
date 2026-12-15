import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("api", {
  /* 示例通道：接入业务后删除或替换 */
  ping: (): Promise<string> => ipcRenderer.invoke("app:ping"),
  log: (level: string, message: string): Promise<void> =>
    ipcRenderer.invoke("log:renderer", level, message),
});
