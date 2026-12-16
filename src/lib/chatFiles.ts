import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Chat attachments are stored as a private file reference, never as a long-lived link.
 * A short-lived link is created each time a participant opens the conversation, so
 * access always follows who is allowed to read the file right now.
 */
export const CHAT_FILE_BUCKET = "chat-files";
export const CHAT_FILE_PREFIX = "chat-files:";
export const CHAT_FILE_LINK_SECONDS = 5 * 60;
/** A link is replaced a minute before it runs out, while the conversation stays open. */
export const CHAT_FILE_REFRESH_MS = (CHAT_FILE_LINK_SECONDS - 60) * 1000;

export const chatFileRef = (path: string) => `${CHAT_FILE_PREFIX}${path}`;

/** The private storage path behind a stored attachment value, or null when it is not one of ours. */
export const chatFilePath = (value: string | null | undefined): string | null => {
  if (!value) return null;
  if (value.startsWith(CHAT_FILE_PREFIX)) return value.slice(CHAT_FILE_PREFIX.length) || null;
  // Older messages stored a signed link; recover the path so a fresh short link is used instead.
  const m = value.match(/\/object\/sign\/chat-files\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
};

const cache = new Map<string, { url: string; expires: number }>();

export const signChatFile = async (value: string | null | undefined): Promise<string | null> => {
  const path = chatFilePath(value);
  if (!path) return value ?? null;
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(CHAT_FILE_BUCKET).createSignedUrl(path, CHAT_FILE_LINK_SECONDS);
  if (error || !data?.signedUrl) return null;
  cache.set(path, { url: data.signedUrl, expires: Date.now() + CHAT_FILE_REFRESH_MS - 5000 });
  return data.signedUrl;
};

/**
 * `keepFresh` renews the link while the component is shown, for links a person may
 * click later; pictures load once and do not need it.
 */
export const useChatFileUrl = (value: string | null | undefined, keepFresh = false) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setUrl(null);
    const sign = () => signChatFile(value).then((u) => live && setUrl(u));
    sign();
    const timer = keepFresh ? window.setInterval(sign, CHAT_FILE_REFRESH_MS) : undefined;
    return () => { live = false; if (timer) window.clearInterval(timer); };
  }, [value, keepFresh]);
  return url;
};
