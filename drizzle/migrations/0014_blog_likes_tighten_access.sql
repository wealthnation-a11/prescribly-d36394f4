REVOKE ALL ON public.blog_post_likes FROM anon, authenticated;
GRANT SELECT ON public.blog_post_likes TO authenticated;
REVOKE EXECUTE ON FUNCTION public.toggle_blog_post_like(uuid) FROM anon;