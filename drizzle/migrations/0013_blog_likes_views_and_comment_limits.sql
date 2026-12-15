CREATE TABLE public.blog_post_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);
CREATE INDEX blog_post_likes_user_id_idx ON public.blog_post_likes (user_id);

GRANT SELECT ON public.blog_post_likes TO authenticated;
GRANT ALL ON public.blog_post_likes TO service_role;

ALTER TABLE public.blog_post_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Readers see their own likes"
  ON public.blog_post_likes FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.get_blog_post_engagement(_post_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'likes', (SELECT count(*) FROM public.blog_post_likes l WHERE l.post_id = p.id),
    'liked', auth.uid() IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.blog_post_likes l WHERE l.post_id = p.id AND l.user_id = auth.uid()
    )
  )
  FROM public.blog_posts p
  WHERE p.id = _post_id AND p.published IS TRUE;
$$;

CREATE OR REPLACE FUNCTION public.toggle_blog_post_like(_post_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to like this post' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.blog_posts WHERE id = _post_id AND published IS TRUE) THEN
    RAISE EXCEPTION 'Post not found' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.blog_post_likes WHERE post_id = _post_id AND user_id = _uid;
  IF NOT FOUND THEN
    INSERT INTO public.blog_post_likes (post_id, user_id) VALUES (_post_id, _uid)
    ON CONFLICT (post_id, user_id) DO NOTHING;
  END IF;

  RETURN public.get_blog_post_engagement(_post_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_blog_post_view(_post_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.blog_posts SET views = COALESCE(views, 0) + 1
  WHERE id = _post_id AND published IS TRUE;
$$;

REVOKE ALL ON FUNCTION public.get_blog_post_engagement(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.toggle_blog_post_like(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_blog_post_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_blog_post_engagement(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.toggle_blog_post_like(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_blog_post_view(uuid) TO anon, authenticated, service_role;

ALTER TABLE public.blog_comments
  ADD CONSTRAINT blog_comments_length_check
  CHECK (char_length(content) BETWEEN 1 AND 2000 AND char_length(author_name) BETWEEN 1 AND 80) NOT VALID;