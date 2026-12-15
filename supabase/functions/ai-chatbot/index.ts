import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.3";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// The browser sends only the person's new question. Earlier turns, including the
// assistant's replies, are kept on the server so a caller cannot write them.
const Body = z.object({
  message: z.string().min(1).max(4000).optional(),
  new_conversation: z.boolean().optional(),
  // Older app versions send the whole transcript; only its last user message is used.
  messages: z.array(z.object({
    role: z.string().max(20),
    content: z.string().max(4000),
  })).max(40).optional(),
});

const HISTORY_LIMIT = 20;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return new Response(JSON.stringify({ error: "Invalid input" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const legacyUser = (parsed.data.messages ?? []).filter((m) => m.role === "user" && m.content.trim());
    const question = (parsed.data.message ?? legacyUser[legacyUser.length - 1]?.content ?? "").trim();
    if (!question) return new Response(JSON.stringify({ error: "Invalid input" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const startFresh = parsed.data.new_conversation ?? (parsed.data.message === undefined && legacyUser.length <= 1);

    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    if (startFresh) await admin.from("ai_chat_messages").delete().eq("user_id", user.id);
    const { data: past } = startFresh ? { data: [] as { role: string; content: string }[] } : await admin
      .from("ai_chat_messages")
      .select("role, content, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT);
    const history = (past ?? []).reverse()
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role, content: m.content }));
    await admin.from("ai_chat_messages").insert({ user_id: user.id, role: "user", content: question });
    const userMessages = [...history, { role: "user", content: question }];

    // Fetch dashboard context (compact)
    const [{ data: appts }, { data: rx }, { data: pays }] = await Promise.all([
      supabase.from("appointments").select("scheduled_time,status,appointment_type").eq("patient_id", user.id).order("scheduled_time", { ascending: false }).limit(5),
      supabase.from("patient_prescriptions").select("drug_name,dosage,frequency,status").eq("patient_id", user.id).limit(5),
      supabase.from("consultation_payments").select("amount,currency,status,created_at").eq("patient_id", user.id).order("created_at", { ascending: false }).limit(3),
    ]);

    const context = `User dashboard data (use only if relevant to the question):
Appointments: ${JSON.stringify(appts ?? [])}
Prescriptions: ${JSON.stringify(rx ?? [])}
Recent payments: ${JSON.stringify(pays ?? [])}`;

    const system = `You are PrescriblyCare's AI Health Assistant. Help the user with:
1) Their personal data (appointments, prescriptions, payments) using the context below.
2) General health and wellness questions.

Always include this disclaimer when giving health information: "This is general information, not medical advice. Please consult a doctor for diagnosis or treatment." Keep replies concise and friendly.

${context}`;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [{ role: "system", content: system }, ...userMessages],
        stream: true,
      }),
    });

    if (!r.ok) {
      if (r.status === 429) return new Response(JSON.stringify({ error: "Rate limit, try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (r.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const t = await r.text();
      console.error("AI gateway error", r.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Pass the stream through unchanged while collecting the reply, then store it.
    const decoder = new TextDecoder();
    let buffer = "";
    let reply = "";
    const collect = (chunk: string) => {
      buffer += chunk;
      let nl: number;
      while ((nl = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, nl).replace(/\r$/, "");
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith("data: ")) continue;
        const payload = line.slice(6).trim();
        if (payload === "[DONE]") continue;
        try { reply += JSON.parse(payload).choices?.[0]?.delta?.content ?? ""; } catch { /* partial line */ }
      }
    };
    const saved = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        collect(decoder.decode(chunk, { stream: true }));
        controller.enqueue(chunk);
      },
      async flush() {
        collect("\n");
        if (reply.trim()) {
          await admin.from("ai_chat_messages").insert({ user_id: user.id, role: "assistant", content: reply.slice(0, 20000) });
        }
      },
    });

    return new Response(r.body!.pipeThrough(saved), { headers: { ...corsHeaders, "Content-Type": "text/event-stream" } });
  } catch (e) {
    console.error("ai-chatbot error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
