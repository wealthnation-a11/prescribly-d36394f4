import { describe, expect, it } from "vitest";
import { buildArticleHtml, JOIN_ROLES, readingMinutes, splitArticleForJoinBlock, type AiArticle } from "./blogArticle";

const article: AiArticle = {
  title: "Title",
  slug: "title",
  excerpt: "",
  meta_description: "",
  meta_keywords: [],
  tags: [],
  category: "Health Tips",
  cover_image_prompt: "",
  cover_image_alt: "",
  intro_html: "<p>Intro</p>",
  key_takeaways: ["Drink <water>"],
  sections: [
    { heading: "One", html: "<p>First</p>", image_prompt: "", image_alt: "" },
    { heading: "Two", html: "<p>Second</p>", image_prompt: "a photo", image_alt: "A clinic" },
  ],
  faq: [{ question: "Why?", answer: "Because." }],
  sources: [
    { title: "WHO", url: "https://www.who.int/x" },
    { title: "Bad", url: "javascript:alert(1)" },
  ],
};

describe("join block", () => {
  it("offers a button for patient, doctor, pharmacy, logistics, hospital and laboratory", () => {
    expect(JOIN_ROLES.map((r) => r.label)).toEqual([
      "Patient", "Doctor", "Pharmacy", "Logistics", "Hospital", "Laboratory",
    ]);
    expect(JOIN_ROLES.find((r) => r.key === "laboratory")?.to).toBe("/laboratory-portal");
  });

  it("sits inside the post, at the main heading nearest the middle", () => {
    const html = "<p>a</p><h2>One</h2><p>bbbb</p><h2>Two</h2><p>cccc</p><h2>Three</h2><p>d</p>";
    const [before, after] = splitArticleForJoinBlock(html);
    expect(before + after).toBe(html);
    expect(after.startsWith("<h2>Two</h2>")).toBe(true);
  });

  it("leaves a post without later headings in one piece", () => {
    expect(splitArticleForJoinBlock("<p>Only text</p>")).toEqual(["<p>Only text</p>", ""]);
    expect(splitArticleForJoinBlock("<h2>Start</h2><p>text</p>")).toEqual(["<h2>Start</h2><p>text</p>", ""]);
  });
});

describe("AI article body", () => {
  it("places each picture under its own section heading, between parts of the text", () => {
    const html = buildArticleHtml(article, { 1: "https://cdn.example/two.webp" });
    const two = html.indexOf("<h2>Two</h2>");
    const img = html.indexOf('<img src="https://cdn.example/two.webp" alt="A clinic" />');
    expect(img).toBeGreaterThan(two);
    expect(img).toBeLessThan(html.indexOf("<p>Second</p>"));
    expect(html.indexOf("<p>First</p>")).toBeLessThan(img);
    expect(html.match(/<img /g)).toHaveLength(1);
  });

  it("escapes plain text and drops sources that are not web links", () => {
    const html = buildArticleHtml(article);
    expect(html).toContain("<li>Drink &lt;water&gt;</li>");
    expect(html).toContain('<a href="https://www.who.int/x">WHO</a>');
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<img");
  });

  it("estimates reading time at 200 words a minute", () => {
    expect(readingMinutes(`<p>${"word ".repeat(401)}</p>`)).toBe(3);
    expect(readingMinutes("")).toBe(1);
  });
});
