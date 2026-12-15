import { test, expect } from "./fixtures";

test("窗口骨架与示例 IPC", async ({ slot }) => {
  const { page } = slot;
  await expect(page.getByRole("heading", { name: "{{AppTitle}}", exact: true })).toBeVisible();
  await expect(page.getByText("pong", { exact: true })).toBeVisible();
});
