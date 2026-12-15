import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    /* 单元测试只跑 src；e2e 由 Playwright 单独执行 */
    include: ["src/**/*.test.ts"],
  },
});
