import { describe, expect, test } from "bun:test";
import { installedClaudePath, SUMMARIZE_TIMEOUT_MS } from "../src/summarize";

describe("installedClaudePath", () => {
  test("returns the claude found on PATH", () => {
    expect(installedClaudePath((cmd: string) => (cmd === "claude" ? "/opt/bin/claude" : null))).toBe("/opt/bin/claude");
  });
  test("falls back to the bundled CLI when claude is not on PATH", () => {
    expect(installedClaudePath(() => null)).toBeUndefined();
  });
  test("summary calls are bounded", () => {
    expect(SUMMARIZE_TIMEOUT_MS).toBeGreaterThan(0);
    expect(SUMMARIZE_TIMEOUT_MS).toBeLessThanOrEqual(300_000);
  });
});
