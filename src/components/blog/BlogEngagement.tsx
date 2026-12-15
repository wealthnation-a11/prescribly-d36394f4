import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Copy, Facebook, Heart, Linkedin, MessageCircle, Send, Share2, Twitter } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Engagement {
  likes: number;
  liked: boolean;
}

interface BlogEngagementProps {
  postId: string;
  title: string;
  url: string;
}

export default function BlogEngagement({ postId, title, url }: BlogEngagementProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const queryKey = ["blog-engagement", postId, user?.id ?? "visitor"];

  const { data } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_blog_post_engagement", { _post_id: postId });
      if (error) throw error;
      return (data ?? { likes: 0, liked: false }) as unknown as Engagement;
    },
  });

  const like = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("toggle_blog_post_like", { _post_id: postId });
      if (error) throw error;
      return data as unknown as Engagement;
    },
    onSuccess: (next) => queryClient.setQueryData(queryKey, next),
    onError: () => toast.error("We could not save your like. Please try again."),
  });

  const handleLike = () => {
    if (!user) {
      toast("Sign in to like this post", {
        action: { label: "Sign in", onClick: () => navigate("/login") },
      });
      return;
    }
    like.mutate();
  };

  const text = encodeURIComponent(title);
  const link = encodeURIComponent(url);
  const targets = [
    { name: "WhatsApp", Icon: MessageCircle, href: `https://wa.me/?text=${text}%20${link}` },
    { name: "Facebook", Icon: Facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${link}` },
    { name: "X", Icon: Twitter, href: `https://twitter.com/intent/tweet?text=${text}&url=${link}` },
    { name: "LinkedIn", Icon: Linkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${link}` },
    { name: "Telegram", Icon: Send, href: `https://t.me/share/url?url=${link}&text=${text}` },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title, url });
    } catch {
      /* the reader closed the share sheet */
    }
  };

  const likes = data?.likes ?? 0;

  return (
    <section aria-label="Like and share" className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={data?.liked ? "default" : "outline"}
          onClick={handleLike}
          disabled={like.isPending}
          aria-pressed={!!data?.liked}
          aria-label={data?.liked ? "Unlike this post" : "Like this post"}
        >
          <Heart className={cn("mr-2 h-4 w-4", data?.liked && "fill-current")} />
          {likes} {likes === 1 ? "like" : "likes"}
        </Button>
        <span className="text-sm text-muted-foreground">Found this useful? Share it with someone you care about.</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {targets.map(({ name, Icon, href }) => (
          <Button key={name} variant="outline" size="sm" asChild>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${name}`}>
              <Icon className="mr-2 h-4 w-4" />
              {name}
            </a>
          </Button>
        ))}
        <Button variant="outline" size="sm" onClick={copyLink}>
          <Copy className="mr-2 h-4 w-4" />
          Copy link
        </Button>
        {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
          <Button variant="outline" size="sm" onClick={nativeShare}>
            <Share2 className="mr-2 h-4 w-4" />
            More
          </Button>
        )}
      </div>
    </section>
  );
}
