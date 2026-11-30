ALTER TABLE public.blog_posts ADD COLUMN kind text NOT NULL DEFAULT 'weekly' CHECK (kind IN ('weekly','sale'));
ALTER TABLE public.blog_posts ADD COLUMN source_url text;
ALTER TABLE public.blog_posts ADD COLUMN source_id text;
ALTER TABLE public.blog_posts DROP CONSTRAINT IF EXISTS blog_posts_game_week_start_key;
CREATE UNIQUE INDEX blog_posts_weekly_unique ON public.blog_posts (game, week_start) WHERE kind = 'weekly';
CREATE UNIQUE INDEX blog_posts_source_unique ON public.blog_posts (source_id) WHERE source_id IS NOT NULL;
CREATE TABLE public.blog_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT true,
  last_checked_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blog_sources TO authenticated;
GRANT ALL ON public.blog_sources TO service_role;
ALTER TABLE public.blog_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage blog sources" ON public.blog_sources FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
INSERT INTO public.blog_sources (name, url) VALUES
 ('Goldin on X', 'https://x.com/GoldinCo'),
 ('Goldin on Instagram', 'https://www.instagram.com/goldin/'),
 ('Goldin news', 'https://goldin.co/news');