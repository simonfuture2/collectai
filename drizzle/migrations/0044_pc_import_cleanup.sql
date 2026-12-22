DROP POLICY "Admins can view price import runs" ON public.pc_import_runs;
CREATE POLICY "Admins can view price import runs" ON public.pc_import_runs
  FOR SELECT TO authenticated USING ((select public.is_admin((select auth.uid()))));
COMMENT ON TABLE public.pc_import_staging IS 'DEPRECATED: one-off manual price load of 2026-12-22; the nightly import uses pc_import_chunk and pc_import_runs';