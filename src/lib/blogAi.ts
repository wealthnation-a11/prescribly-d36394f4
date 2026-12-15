import { supabase } from "@/integrations/supabase/client";

export interface BlogAiStatus {
  stage: "searching" | "writing";
  chars: number;
}

type BlogAiRequest =
  | { mode: "topics"; focus?: string }
  | { mode: "article"; topic: unknown }
  | { mode: "image"; prompt: string };

/**
 * Calls the admin blog writer. The reply arrives line by line so long jobs
 * (an article or a picture) do not time out; the last line carries the result.
 */
export async function callBlogAi<T>(body: BlogAiRequest, onStatus?: (status: BlogAiStatus) => void): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Please sign in again.");

  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/blog-ai-writer`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok || !response.body) {
    const failure = await response.json().catch(() => null);
    throw new Error(typeof failure?.error === "string" ? failure.error : "The blog writer could not be reached.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: T | undefined;

  const handle = (line: string) => {
    if (!line.trim()) return;
    const message = JSON.parse(line);
    if (message.type === "status") onStatus?.(message as BlogAiStatus);
    else if (message.type === "error") throw new Error(message.message);
    else if (message.type === "result") result = message.data as T;
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach(handle);
  }
  handle(buffer);

  if (result === undefined) throw new Error("The blog writer stopped before finishing. Please try again.");
  return result;
}
