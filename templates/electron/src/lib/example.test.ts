import { describe, expect, it } from "vitest";
import { greeting } from "./example";

describe("greeting", () => {
  it("拼接问候语", () => {
    expect(greeting("electron")).toBe("Hello, electron!");
  });
});
