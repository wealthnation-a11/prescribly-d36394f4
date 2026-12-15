import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { CHAT_FILE_LINK_SECONDS, chatFilePath, chatFileRef } from "./chatFiles";

describe("chat attachments", () => {
  it("stores a private file reference instead of a link", () => {
    const ref = chatFileRef("user-1/consultation/s-1/a.jpg");
    expect(ref.startsWith("http")).toBe(false);
    expect(chatFilePath(ref)).toBe("user-1/consultation/s-1/a.jpg");
  });

  it("recovers the path from an older signed link so the old token is not reused", () => {
    const old = "https://x.supabase.co/storage/v1/object/sign/chat-files/user-1/pharmacy/o-1/b%20c.pdf?token=abc";
    expect(chatFilePath(old)).toBe("user-1/pharmacy/o-1/b c.pdf");
  });

  it("leaves other values alone", () => {
    expect(chatFilePath("https://example.com/a.png")).toBeNull();
    expect(chatFilePath(null)).toBeNull();
  });

  it("links last one hour at most", () => {
    expect(CHAT_FILE_LINK_SECONDS).toBeLessThanOrEqual(3600);
  });
});
