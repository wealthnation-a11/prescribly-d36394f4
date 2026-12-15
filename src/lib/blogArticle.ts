// Rules for blog posts: how an AI draft becomes article HTML, where the
// "Join PrescriblyCare" block sits, and which ways of joining it offers.

export interface AiSource {
  title: string;
  url: string;
}

export interface AiTopic {
  title: string;
  angle: string;
  why_now: string;
  primary_keyword: string;
  keywords: string[];
  sources: AiSource[];
}

export interface AiArticle {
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
  sources: AiSource[];
}

/** Every way of joining shown on the blog's "Join PrescriblyCare" block, in display order. */
export const JOIN_ROLES = [
  { key: "patient", label: "Patient", to: "/register" },
  { key: "doctor", label: "Doctor", to: "/doctor-register" },
  { key: "pharmacy", label: "Pharmacy", to: "/pharmacy-portal" },
  { key: "logistics", label: "Logistics", to: "/logistics-portal" },
  { key: "hospital", label: "Hospital", to: "/hospital" },
  { key: "laboratory", label: "Laboratory", to: "/laboratory-portal" },
] as const;

export const ARTICLE_DISCLAIMER =
  "This article is general health information, not medical advice. Please speak to a doctor about your own symptoms.";

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const isWebUrl = (url: string) => /^https?:\/\//i.test(url.trim());

/**
 * Builds the article body. A section's picture sits directly under its heading,
 * so pictures appear between parts of the text. `sectionImages` maps a section's
 * position to its picture; a section without one is simply text.
 */
export function buildArticleHtml(article: AiArticle, sectionImages: Record<number, string> = {}): string {
  const parts: string[] = [article.intro_html.trim()];

  if (article.key_takeaways.length > 0) {
    parts.push(
      "<h2>Key takeaways</h2>",
      `<ul>${article.key_takeaways.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`,
    );
  }

  article.sections.forEach((section, index) => {
    parts.push(`<h2>${escapeHtml(section.heading)}</h2>`);
    const image = sectionImages[index];
    if (image && isWebUrl(image)) {
      parts.push(`<img src="${escapeHtml(image)}" alt="${escapeHtml(section.image_alt || section.heading)}" />`);
    }
    parts.push(section.html.trim());
  });

  if (article.faq.length > 0) {
    parts.push("<h2>Frequently asked questions</h2>");
    article.faq.forEach((item) => {
      parts.push(`<h3>${escapeHtml(item.question)}</h3>`, `<p>${escapeHtml(item.answer)}</p>`);
    });
  }

  const sources = article.sources.filter((s) => isWebUrl(s.url));
  if (sources.length > 0) {
    parts.push(
      "<h2>Sources</h2>",
      `<ul>${sources
        .map((s) => `<li><a href="${escapeHtml(s.url.trim())}">${escapeHtml(s.title || s.url)}</a></li>`)
        .join("")}</ul>`,
    );
  }

  parts.push(`<p><em>${ARTICLE_DISCLAIMER}</em></p>`);
  return parts.filter(Boolean).join("\n");
}

/**
 * Splits a post at the main heading nearest its middle, so the join block can
 * sit inside the article. A post without a later main heading is not split.
 */
export function splitArticleForJoinBlock(html: string): [string, string] {
  const starts: number[] = [];
  const pattern = /<h2[\s>]/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    if (match.index > 0) starts.push(match.index);
  }
  if (starts.length === 0) return [html, ""];
  const middle = html.length / 2;
  const at = starts.reduce((best, pos) => (Math.abs(pos - middle) < Math.abs(best - middle) ? pos : best));
  return [html.slice(0, at), html.slice(at)];
}

export function readingMinutes(html: string): number {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}
