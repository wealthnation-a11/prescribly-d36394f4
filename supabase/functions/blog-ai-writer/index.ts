// Admin-only AI blog writer: topic ideas from a web scan, a full article, and its pictures.
// Replies as newline-delimited JSON so long jobs keep the connection alive.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3.23.8";
import { GatewayError } from "npm:@lovable.dev/ai-gateway@0.3.0";
import { createImage, suggestTopics, writeArticle } from "./core.ts";

const Source = z.object({ title: z.string().max(300), url: z.string().url().max(600) });
const Topic = z.object({
  title: z.string().min(3).max(200),
  angle: z.string().max(800),
  why_now: z.string().max(500),
  primary_keyword: z.string().max(120),
  keywords: z.array(z.string().max(120)).max(12),
  sources: z.array(Source).max(6),
});
const Body = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("topics"), focus: z.string().max(300).optional() }),
  z.object({ mode: z.literal("article"), topic: Topic }),
  z.object({ mode: z.literal("image"), prompt: z.string().min(10).max(1200) }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function publicMessage(error: unknown): string {
  if (error instanceof GatewayError) {
    console.error("blog-ai-writer gateway error", error.code, error.httpStatus ?? "", JSON.stringify(error.ids ?? {}));
    if (error.code === "payment_required") return "AI credits have run out. Add credits, then try again.";
    if (error.code === "rate_limited") return "The AI is busy right now. Please wait a minute and try again.";
    if (error.code === "permission_denied") return "This AI model is not allowed for your workspace.";
    return "The AI could not finish this request. Please try again.";
  }
  console.error("blog-ai-writer error", error instanceof Error ? error.message : "unknown");
  return "Something went wrong while creating this. Please try again.";
}

function cleanSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 60)
    .replace(/-+$/, "");
}

function ndjson(work: (send: (line: unknown) => void) => Promise<unknown>): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (line: unknown) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(line) + "\n"));
        } catch {
          open = false;
        }
      };
      const heartbeat = setInterval(() => send({ type: "ping" }), 8000);
      try {
        const data = await work(send);
        send({ type: "result", data });
      } catch (error) {
        send({ type: "error", message: publicMessage(error) });
      } finally {
        clearInterval(heartbeat);
        open = false;
        try {
          controller.close();
        } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, {
    headers: { ...corsHeaders, "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Unauthorized" }, 401);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "");
  const { data: claims } = await userClient.auth.getClaims(authHeader.replace(/^Bearer\s+/i, ""));
  const userId = claims?.claims?.sub;
  if (!userId || claims?.claims?.role !== "authenticated") return json({ error: "Unauthorized" }, 401);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
  const { data: role } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (!role) return json({ error: "Only admins can use the blog writer." }, 403);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const body = parsed.data;
  const today = new Date().toISOString().slice(0, 10);

  if (body.mode === "topics") {
    return ndjson(async (send) => {
      const topics = await suggestTopics(body.focus?.trim() ?? "", today, (stage, chars) =>
        send({ type: "status", stage, chars }));
      if (topics.length === 0) throw new Error("no_topics");
      return { topics };
    });
  }

  if (body.mode === "article") {
    return ndjson(async (send) => {
      const article = await writeArticle(body.topic, today, (stage, chars) =>
        send({ type: "status", stage, chars }));
      let slug = cleanSlug(article.slug || article.title) || `post-${crypto.randomUUID().slice(0, 8)}`;
      const { data: taken } = await admin.from("blog_posts").select("id").eq("slug", slug).maybeSingle();
      if (taken) slug = `${slug.slice(0, 54)}-${crypto.randomUUID().slice(0, 5)}`;
      return { article: { ...article, slug } };
    });
  }

  return ndjson(async () => {
    const bytes = await createImage(body.prompt);
    const path = `ai/${today}-${crypto.randomUUID()}.webp`;
    const { error } = await admin.storage.from("blog-images").upload(path, bytes, {
      contentType: "image/webp",
      cacheControl: "31536000",
    });
    if (error) throw new Error("image_upload_failed");
    return { url: admin.storage.from("blog-images").getPublicUrl(path).data.publicUrl };
  });
});
