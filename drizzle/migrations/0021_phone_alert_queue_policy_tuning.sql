ALTER POLICY "sp_sel_own" ON public.scheduled_push USING (user_id = (select auth.uid()));
ALTER POLICY "sp_ins_own" ON public.scheduled_push WITH CHECK (user_id = (select auth.uid()));
ALTER POLICY "sp_upd_own" ON public.scheduled_push USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
ALTER POLICY "sp_del_own" ON public.scheduled_push USING (user_id = (select auth.uid()));