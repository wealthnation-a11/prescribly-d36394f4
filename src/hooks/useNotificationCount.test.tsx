import { renderHook, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useNotificationCount } from "./useNotificationCount";

const mocks = vi.hoisted(() => ({ names: [] as string[], removed: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "test-user" } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ count: 0, error: null }) }) }) }),
  channel: (name: string) => {
    if (mocks.names.includes(name)) throw new Error("Channel already subscribed");
    mocks.names.push(name);
    const channel = { on: () => channel, subscribe: () => channel };
    return channel;
  },
  removeChannel: mocks.removed,
} }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); mocks.names.length = 0; });

describe("simultaneous notification bells", () => {
  it("keeps listeners distinct even when mounted in the same millisecond", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1000);
    const first = renderHook(() => useNotificationCount());
    const second = renderHook(() => useNotificationCount());
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    await waitFor(() => expect(second.result.current.loading).toBe(false));
    expect(mocks.names).toHaveLength(2);
    expect(new Set(mocks.names).size).toBe(2);
    first.unmount(); second.unmount();
    expect(mocks.removed).toHaveBeenCalledTimes(2);
  });
});