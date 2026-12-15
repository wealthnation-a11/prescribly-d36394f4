import { useState } from "react";
import { ExternalLink, ImageIcon, Loader2, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callBlogAi, type BlogAiStatus } from "@/lib/blogAi";
import { buildArticleHtml, type AiArticle, type AiTopic } from "@/lib/blogArticle";

export interface AiBlogDraft {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image: string;
  category: string;
  tags: string;
  meta_description: string;
  meta_keywords: string;
  og_image: string;
}

interface AiBlogWriterProps {
  onDraftReady: (draft: AiBlogDraft) => void;
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export default function AiBlogWriter({ onDraftReady }: AiBlogWriterProps) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState("");
  const [topics, setTopics] = useState<AiTopic[]>([]);
  const [searching, setSearching] = useState(false);
  const [writing, setWriting] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const busy = searching || writing !== null;

  const findTopics = async () => {
    setSearching(true);
    setProgress("Scanning the internet for what people are reading about health right now...");
    try {
      const { topics: found } = await callBlogAi<{ topics: AiTopic[] }>(
        { mode: "topics", focus: focus.trim() || undefined },
        (status: BlogAiStatus) =>
          setProgress(status.stage === "searching" ? "Reading today's health news..." : "Choosing the 3 strongest ideas..."),
      );
      setTopics(found);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not find topics. Please try again.");
    } finally {
      setSearching(false);
      setProgress("");
    }
  };

  const generatePost = async (topic: AiTopic) => {
    setWriting(topic.title);
    setProgress("Checking the facts online...");
    try {
      const { article } = await callBlogAi<{ article: AiArticle }>({ mode: "article", topic }, (status) =>
        setProgress(
          status.stage === "searching"
            ? "Checking the facts online..."
            : `Writing the article (about ${Math.round(status.chars / 6)} words so far)...`,
        ),
      );

      const wanted = [
        { key: "cover", prompt: article.cover_image_prompt },
        ...article.sections
          .map((section, index) => ({ key: String(index), prompt: section.image_prompt }))
          .filter((item) => item.prompt.trim().length >= 10),
      ].filter((item) => item.prompt.trim().length >= 10);

      let done = 0;
      setProgress(`Creating pictures (0 of ${wanted.length})...`);
      const results = await Promise.allSettled(
        wanted.map(async (item) => {
          const { url } = await callBlogAi<{ url: string }>({ mode: "image", prompt: item.prompt });
          done += 1;
          setProgress(`Creating pictures (${done} of ${wanted.length})...`);
          return { key: item.key, url };
        }),
      );

      let cover = "";
      const sectionImages: Record<number, string> = {};
      let missing = 0;
      results.forEach((result) => {
        if (result.status !== "fulfilled") {
          missing += 1;
        } else if (result.value.key === "cover") {
          cover = result.value.url;
        } else {
          sectionImages[Number(result.value.key)] = result.value.url;
        }
      });

      onDraftReady({
        title: article.title,
        slug: article.slug,
        excerpt: article.excerpt,
        content: buildArticleHtml(article, sectionImages),
        cover_image: cover,
        category: article.category,
        tags: article.tags.join(", "),
        meta_description: article.meta_description.slice(0, 160),
        meta_keywords: article.meta_keywords.join(", "),
        og_image: cover,
      });
      setOpen(false);
      if (missing > 0) {
        toast.warning(`The article is ready, but ${missing} of ${wanted.length} pictures could not be created. You can add them in the editor.`);
      } else {
        toast.success("Your blog post is ready. Review it, then publish.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not write the post. Please try again.");
    } finally {
      setWriting(null);
      setProgress("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (busy ? undefined : setOpen(next))}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Sparkles className="h-4 w-4 mr-2" />
          Write with AI
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>AI blog writer</DialogTitle>
          <DialogDescription>
            The AI scans the internet for current health topics and suggests 3 posts. Pick one and it writes the full
            article with pictures for you to review and publish.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void findTopics();
          }}
        >
          <div className="flex-1">
            <Label htmlFor="ai-focus">What should the post be about? (optional)</Label>
            <Input
              id="ai-focus"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              maxLength={300}
              placeholder="For example: malaria in children, or leave empty for this week's top topics"
              disabled={busy}
            />
          </div>
          <Button type="submit" disabled={busy}>
            {searching ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}
            {topics.length > 0 ? "Suggest 3 new topics" : "Suggest 3 topics"}
          </Button>
        </form>

        {progress && (
          <div role="status" className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            <div>
              <p className="font-medium text-foreground">{progress}</p>
              {writing && (
                <p className="text-muted-foreground">This takes 2 to 4 minutes. Please keep this window open.</p>
              )}
            </div>
          </div>
        )}

        <div className="grid gap-4">
          {topics.map((topic) => (
            <Card key={topic.title}>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">{topic.title}</CardTitle>
                <CardDescription>{topic.angle}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-foreground">
                  <span className="font-medium">Why now: </span>
                  {topic.why_now}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <Badge>{topic.primary_keyword}</Badge>
                  {topic.keywords.map((keyword) => (
                    <Badge key={keyword} variant="secondary">{keyword}</Badge>
                  ))}
                </div>
                {topic.sources.length > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {topic.sources.map((source) => (
                      <a
                        key={source.url}
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {hostOf(source.url)}
                      </a>
                    ))}
                  </div>
                )}
                <Button onClick={() => void generatePost(topic)} disabled={busy}>
                  {writing === topic.title ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <ImageIcon className="h-4 w-4 mr-2" />
                  )}
                  Generate blog post
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
