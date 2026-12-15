# e2e 测试范围

每个文件对应一类场景。两位数字前缀只表示阅读顺序，与执行顺序无关——Playwright 并行跑。

| 文件 | 覆盖范围 |
| --- | --- |
| `01-app-shell.spec.ts` | 窗口骨架与示例 IPC |

## 01-app-shell.spec.ts

验证启动骨架与示例通道：

- 窗口加载后显示标题 `{{AppTitle}}`
- 示例 IPC `app:ping` 返回 `pong` 并渲染

## 约定

- 用例一律 `import { test, expect } from "./fixtures"`：实例按 spec 文件复用，换文件时自动关旧实例并删数据目录
- 启动耗时不计入用例 timeout（slot fixture 自带 15s 预算）
- 需要「关闭再打开」时用 `slot.relaunch()`，不要自己 launch；重启后通过 `slot.page` 取新页面
- 数据建在 `slot.base` 下，随实例销毁自动清理，用例结束不需要手动 rm
- 用例标题与结果由 fixtures 自动写入 `{{logFile}}`（`▶` / `✓ 通过` / `✗`）
- 共用函数在 `e2e-helper.ts`（`e2eEnv` / `makeWorkdir` / `launchApp`），日志在 `e2e-logger.ts`
- 定位器一律语义化，名称用 `exact: true`；动态文案用锚定正则
- 用例覆盖范围变化后，同步更新本文件对应章节
