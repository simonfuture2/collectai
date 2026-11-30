CREATE TABLE public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  game text NOT NULL,
  week_start date NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (game, week_start)
);
CREATE INDEX blog_posts_status_week_idx ON public.blog_posts (status, week_start DESC);
GRANT SELECT ON public.blog_posts TO anon;
GRANT SELECT, UPDATE, DELETE ON public.blog_posts TO authenticated;
GRANT ALL ON public.blog_posts TO service_role;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published posts are public" ON public.blog_posts FOR SELECT TO anon, authenticated USING (status = 'published' OR public.is_admin(auth.uid()));
CREATE POLICY "Admins update posts" ON public.blog_posts FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "Admins delete posts" ON public.blog_posts FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

CREATE TABLE public.blog_job_state (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  locked_until timestamptz,
  paused_reason text,
  last_run_at timestamptz,
  last_result jsonb
);
INSERT INTO public.blog_job_state (id) VALUES (1);
GRANT SELECT ON public.blog_job_state TO authenticated;
GRANT ALL ON public.blog_job_state TO service_role;
ALTER TABLE public.blog_job_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read blog job" ON public.blog_job_state FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.blog_job_acquire()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ok boolean;
BEGIN
  UPDATE public.blog_job_state SET locked_until = now() + interval '10 minutes'
  WHERE id = 1 AND (locked_until IS NULL OR locked_until < now()) AND paused_reason IS NULL
  RETURNING true INTO ok;
  RETURN coalesce(ok, false);
END $$;
REVOKE EXECUTE ON FUNCTION public.blog_job_acquire() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.blog_job_acquire() TO service_role;