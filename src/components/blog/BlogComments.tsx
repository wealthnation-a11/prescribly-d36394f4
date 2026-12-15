import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { format } from "date-fns";
import { MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface BlogComment {
  id: string;
  post_id: string;
  author_name: string;
  content: string;
  approved: boolean;
  created_at: string;
}

interface BlogCommentsProps {
  postId: string;
}

export default function BlogComments({ postId }: BlogCommentsProps) {
  const queryClient = useQueryClient();
  const { user, userProfile } = useAuth();
  const profileName = [userProfile?.first_name, userProfile?.last_name].filter(Boolean).join(" ");
  const [typedName, setTypedName] = useState<string | null>(null);
  const authorName = typedName ?? profileName;
  const setAuthorName = (name: string) => setTypedName(name);
  const [content, setContent] = useState("");

  const { data: comments, isLoading } = useQuery({
    queryKey: ["blog-comments", postId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_comments")
        .select("id, post_id, author_name, content, approved, created_at")
        .eq("post_id", postId)
        .eq("approved", true)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return (data || []) as unknown as BlogComment[];
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: async (commentData: { author_name: string; content: string }) => {
      if (!user?.email) throw new Error("Please sign in to comment.");

      const { error } = await supabase.from("blog_comments").insert({
        post_id: postId,
        author_name: commentData.author_name,
        author_email: user.email,
        content: commentData.content,
        approved: false,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["blog-comments", postId] });
      toast.success("Comment submitted! It will appear after moderation.");
      setContent("");
    },
    onError: (error) => {
      toast.error(error.message === "Please sign in to comment." ? error.message : "We could not send your comment. Please try again.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const name = authorName.trim();
    const text = content.trim();
    if (!name || !text) {
      toast.error("Please add your name and a comment");
      return;
    }

    createCommentMutation.mutate({ author_name: name, content: text });
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 mb-6">
          <MessageSquare className="h-6 w-6" />
          Comments ({comments?.length || 0})
        </h2>

        {!user ? (
          <Card className="mb-8">
            <CardContent className="pt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-foreground">Sign in to join the conversation.</p>
              <div className="flex gap-2">
                <Button asChild><Link to="/login">Sign in</Link></Button>
                <Button variant="outline" asChild><Link to="/register">Create an account</Link></Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="mb-8">
            <CardContent className="pt-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="author_name">Name shown with your comment</Label>
                  <Input
                    id="author_name"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    required
                    maxLength={80}
                    placeholder="Your name"
                  />
                </div>

                <div>
                  <Label htmlFor="content">Comment</Label>
                  <Textarea
                    id="content"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    required
                    maxLength={2000}
                    rows={4}
                    placeholder="Share your thoughts..."
                  />
                </div>

                <Button type="submit" disabled={createCommentMutation.isPending}>
                  {createCommentMutation.isPending ? "Sending..." : "Post Comment"}
                </Button>
                <p className="text-sm text-muted-foreground">
                  Your comment will be reviewed before it appears.
                </p>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="space-y-4">
        {isLoading && <p className="text-muted-foreground">Loading comments...</p>}
        
        {comments && comments.length === 0 && (
          <p className="text-muted-foreground">No comments yet. Be the first to comment!</p>
        )}
        
        {comments?.map((comment) => (
          <Card key={comment.id}>
            <CardContent className="pt-6">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-semibold text-foreground">{comment.author_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(comment.created_at), "MMMM dd, yyyy 'at' h:mm a")}
                  </p>
                </div>
              </div>
              <p className="text-foreground whitespace-pre-wrap">{comment.content}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
