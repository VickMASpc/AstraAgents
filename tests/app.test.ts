import { describe, expect, it, vi } from "vitest";

import { boot, close } from "../src/app.js";

describe("app exports", () => {
  it("exports boot and close functions", () => {
    expect(typeof boot).toBe("function");
    expect(typeof close).toBe("function");
  });

  it("closes lifecycle wrappers safely", async () => {
    const lifecycle = {
      close: vi.fn(async () => undefined)
    };

    await close(lifecycle);

    expect(lifecycle.close).toHaveBeenCalledTimes(1);
  });
});
