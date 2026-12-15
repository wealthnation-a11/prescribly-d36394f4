import { describe, expect, it, vi } from "vitest";
import { retryAsync } from "./retry";

const noSleep = async () => {};

describe("retrying a failed request", () => {
  it("returns the result when a later attempt succeeds", async () => {
    const run = vi.fn()
      .mockRejectedValueOnce(new Error("Failed to fetch"))
      .mockResolvedValueOnce("ok");
    await expect(retryAsync(run, [1, 1], noSleep)).resolves.toBe("ok");
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("gives up with the last failure after the allowed attempts", async () => {
    const run = vi.fn().mockRejectedValue(new Error("still down"));
    await expect(retryAsync(run, [1, 1], noSleep)).rejects.toThrow("still down");
    expect(run).toHaveBeenCalledTimes(3);
  });
});
