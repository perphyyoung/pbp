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
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
});
