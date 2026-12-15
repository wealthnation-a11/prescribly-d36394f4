// AI calls for the admin blog writer. No request or auth handling here.
import { generateImage, streamResponse } from "npm:@lovable.dev/ai-gateway@0.3.0";
import type {} from "../_shared/ai-gateway/models.d.ts";

export type Stage = "searching" | "writing";

export interface TopicIdea {
  title: string;
  angle: string;
  why_now: string;
  primary_keyword: string;
  keywords: string[];
  sources: { title: string; url: string }[];
}

export interface ArticleDraft {
  title: string;
  slug: string;
  excerpt: string;
  meta_description: string;
  meta_keywords: string[];
  tags: string[];
  category: string;
  cover_image_prompt: string;
  cover_image_alt: string;
  intro_html: string;
  key_takeaways: string[];
  sections: { heading: string; html: string; image_prompt: string; image_alt: string }[];
  faq: { question: string; answer: string }[];
  sources: { title: string; url: string }[];
}

const str = { type: "string" } as const;
const strList = { type: "array", items: str } as const;
const sourceList = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["title", "url"],
    properties: { title: str, url: str },
  },
} as const;

const topicsSchema = {
  type: "object",
  additionalProperties: false,
  required: ["topics"],
  properties: {
    topics: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "angle", "why_now", "primary_keyword", "keywords", "sources"],
        properties: {
          title: str,
          angle: str,
          why_now: str,
          primary_keyword: str,
          keywords: strList,
          sources: sourceList,
        },
      },
    },
  },
} as const;

const articleSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "title", "slug", "excerpt", "meta_description", "meta_keywords", "tags", "category",
    "cover_image_prompt", "cover_image_alt", "intro_html", "key_takeaways", "sections", "faq", "sources",
  ],
  properties: {
    title: str,
    slug: str,
    excerpt: str,
    meta_description: str,
    meta_keywords: strList,
    tags: strList,
    category: str,
    cover_image_prompt: str,
    cover_image_alt: str,
    intro_html: str,
    key_takeaways: strList,
    sections: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["heading", "html", "image_prompt", "image_alt"],
        properties: { heading: str, html: str, image_prompt: str, image_alt: str },
      },
    },
    faq: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "answer"],
        properties: { question: str, answer: str },
      },
    },
    sources: sourceList,
  },
} as const;

const BRAND = `PrescriblyCare is a Nigerian digital health platform: online doctor consultations by chat, voice and video, home visits, digital prescriptions, pharmacy orders with tracked delivery, lab result explanations, women's health and wellness tracking. Readers are everyday people in Nigeria and across Africa.`;

const STYLE = `Writing rules:
- Plain, warm, confident English that a busy adult can read on a phone.
- Never use em dashes or en dashes. Use commas, full stops or colons.
- Health facts must come from the reliable sources you found (WHO, NCDC, Nigerian health ministries, peer reviewed journals, major hospitals, reputable newspapers). Never invent statistics, studies, quotes or names.
- Do not diagnose or promise cures. Tell readers when to see a doctor.
- Do not mention competitors by name.`;

// The web search adds citations as "([site](url))". Plain text drops them; article HTML turns them into links.
const CITATION = /\s*\(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\)/g;
const stripCitations = (text: string) => text.replace(CITATION, "").trim();
const linkCitations = (html: string) =>
  html.replace(CITATION, (_m, label: string, url: string) =>
    ` (<a href="${url.replace(/"/g, "%22")}">${label.replace(/[<>&"]/g, "")}</a>)`);

async function runJson<T>(
  payload: Parameters<typeof streamResponse>[0],
  onStage: (stage: Stage, chars: number) => void,
): Promise<T> {
  const stream = await streamResponse(payload);
  let text = "";
  let lastReport = 0;
  for await (const event of stream) {
    if (event.type === "response.web_search_call.searching") {
      onStage("searching", text.length);
    } else if (event.type === "response.output_text.delta") {
      text += event.delta;
      const now = Date.now();
      if (now - lastReport > 1500) {
        lastReport = now;
        onStage("writing", text.length);
      }
    } else if (event.type === "response.failed" || event.type === "response.incomplete") {
      throw new Error("ai_incomplete");
    }
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("ai_unreadable");
  }
}

export async function suggestTopics(
  focus: string,
  today: string,
  onStage: (stage: Stage, chars: number) => void,
): Promise<TopicIdea[]> {
  const result = await runJson<{ topics: TopicIdea[] }>({
    model: "openai/gpt-6-astra",
    instructions: `You are the health editor for the PrescriblyCare blog. ${BRAND}
Today is ${today}. Search the web for what people in Nigeria and Africa are reading, asking and worrying about in health right now: news, outbreaks, seasonal illness, new guidance, and popular search questions.
Propose exactly 3 different blog post ideas that could spread widely on WhatsApp, Facebook and X and also rank on Google. Each idea needs a real reason to publish it now.
${STYLE}
For each idea give: a headline of at most 70 characters that is honest and curiosity driven, the angle in one or two sentences, why it matters now in one sentence, one primary search keyword, 4 to 6 supporting keywords, and 1 to 3 sources you actually opened (page title and full URL).`,
    input: focus
      ? `The admin asked for ideas about: ${focus}`
      : "Suggest the 3 strongest ideas for this week.",
    tools: [{ type: "web_search", search_context_size: "medium" }],
    reasoning: { effort: "low" },
    text: { format: { type: "json_schema", name: "blog_topics", strict: true, schema: topicsSchema } },
  }, onStage);
  return (result.topics ?? []).slice(0, 3).map((topic) => ({
    ...topic,
    title: stripCitations(topic.title),
    angle: stripCitations(topic.angle),
    why_now: stripCitations(topic.why_now),
  }));
}

export async function writeArticle(
  topic: TopicIdea,
  today: string,
  onStage: (stage: Stage, chars: number) => void,
): Promise<ArticleDraft> {
  const draft = await runJson<ArticleDraft>({
    model: "openai/gpt-6-astra",
    instructions: `You are the senior health writer for the PrescriblyCare blog. ${BRAND}
Today is ${today}. Write one long, complete blog post of 1,600 to 2,200 words on the topic you are given. Search the web first to confirm the facts, then write.
${STYLE}
Make it worth sharing: open with a relatable moment or a surprising verified fact, use short paragraphs, clear subheadings, practical steps people can act on today, and one memorable line readers would forward to family.
Search optimisation: use the primary keyword in the title, the first paragraph and one subheading. Use the supporting keywords naturally. Do not stuff keywords.
Fields:
- title: at most 65 characters.
- slug: lowercase words joined by hyphens, at most 60 characters.
- excerpt: one or two sentences, at most 200 characters.
- meta_description: at most 155 characters, includes the primary keyword.
- meta_keywords: 6 to 10 phrases. tags: 3 to 6 single words or short phrases without the hash sign.
- category: one of Health Tips, Women's Health, Child Health, Mental Health, Nutrition, Chronic Conditions, Health News, Digital Health.
- intro_html: 2 or 3 <p> paragraphs.
- key_takeaways: 3 to 5 short sentences.
- sections: 5 to 7 sections. heading is plain text. html may use only <p>, <ul>, <ol>, <li>, <strong>, <em>, <h3>, <blockquote> and <a href> to the sources. Each section is 220 to 350 words.
- Exactly 3 of the sections get an image: set image_prompt to a description of a realistic editorial photograph that fits that section, showing Nigerian or other African people or settings where people appear, with no text, logos or graphic medical detail, and set image_alt to a short description. For every other section set image_prompt and image_alt to an empty string.
- cover_image_prompt and cover_image_alt: the same kind of description for the main picture.
- faq: 4 or 5 questions people really search for, each answered in 2 to 4 sentences.
- sources: the pages you relied on, with real titles and full URLs. Do not list a page you did not open.
Do not write a sign-up section: the site adds its own.`,
    input: `Topic: ${topic.title}
Angle: ${topic.angle}
Why now: ${topic.why_now}
Primary keyword: ${topic.primary_keyword}
Supporting keywords: ${topic.keywords.join(", ")}
Starting sources: ${topic.sources.map((s) => `${s.title} (${s.url})`).join("; ") || "none"}`,
    tools: [{ type: "web_search", search_context_size: "medium" }],
    reasoning: { effort: "low" },
    text: { format: { type: "json_schema", name: "blog_article", strict: true, schema: articleSchema } },
  }, onStage);
  return {
    ...draft,
    title: stripCitations(draft.title),
    excerpt: stripCitations(draft.excerpt),
    meta_description: stripCitations(draft.meta_description),
    intro_html: linkCitations(draft.intro_html),
    key_takeaways: draft.key_takeaways.map(stripCitations),
    sections: draft.sections.map((section) => ({
      ...section,
      heading: stripCitations(section.heading),
      html: linkCitations(section.html),
    })),
    faq: draft.faq.map((item) => ({
      question: stripCitations(item.question),
      answer: stripCitations(item.answer),
    })),
  };
}

export async function createImage(prompt: string): Promise<Uint8Array> {
  const result = await generateImage({
    model: "openai/gpt-image-2.5-sunburst",
    prompt: `Realistic editorial photograph for a health blog. ${prompt}. Natural light, warm and hopeful mood, wide landscape framing. No text, no captions, no logos, no watermarks.`,
    size: "1536x1024",
    quality: "medium",
    output_format: "webp",
    output_compression: 82,
    n: 1,
  });
  const image = result.data?.[0];
  if (image?.b64_json) {
    return Uint8Array.from(atob(image.b64_json), (c) => c.charCodeAt(0));
  }
  if (image?.url) {
    const res = await fetch(image.url);
    if (!res.ok) throw new Error("image_download_failed");
    return new Uint8Array(await res.arrayBuffer());
  }
  throw new Error("image_missing");
}
