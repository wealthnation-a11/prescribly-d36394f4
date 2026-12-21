CREATE TABLE public.promo_banners (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, subtitle text NOT NULL DEFAULT '', badge_text text NOT NULL DEFAULT '', cta_label text NOT NULL DEFAULT 'Explore', cta_link text NOT NULL, image_path text, theme text NOT NULL DEFAULT 'care', sort_order integer NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.promo_banners TO authenticated;
GRANT ALL ON public.promo_banners TO service_role;
ALTER TABLE public.promo_banners ENABLE ROW LEVEL SECURITY;
CREATE POLICY banner_read ON public.promo_banners FOR SELECT TO authenticated USING (is_active OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY banner_insert ON public.promo_banners FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY banner_update ON public.promo_banners FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY banner_delete ON public.promo_banners FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX promo_banners_order_idx ON public.promo_banners(is_active, sort_order, id);
CREATE FUNCTION public.validate_promo_banner() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN IF length(NEW.title) NOT BETWEEN 1 AND 80 OR length(NEW.subtitle)>180 OR length(NEW.badge_text)>40 OR length(NEW.cta_label) NOT BETWEEN 1 AND 40 OR NEW.theme NOT IN ('care','pharmacy','lab','rewards') OR NEW.cta_link !~ '^/[a-zA-Z0-9][a-zA-Z0-9/_?=&%-]*$' OR NEW.cta_link LIKE '%..%' OR NEW.cta_link LIKE '%\\%' OR (NEW.image_path IS NOT NULL AND NEW.image_path !~ '^[a-f0-9-]+/[a-f0-9-]+\.(png|jpg|webp)$') THEN RAISE EXCEPTION 'Invalid banner content or destination'; END IF; RETURN NEW; END $$;
CREATE TRIGGER validate_promo_banner BEFORE INSERT OR UPDATE ON public.promo_banners FOR EACH ROW EXECUTE FUNCTION public.validate_promo_banner();
CREATE POLICY promo_artwork_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='promo-banners');
CREATE POLICY promo_artwork_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='promo-banners' AND (select public.has_role((select auth.uid()),'admin')) AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE POLICY promo_artwork_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id='promo-banners' AND (select public.has_role((select auth.uid()),'admin'))) WITH CHECK (bucket_id='promo-banners' AND (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY promo_artwork_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id='promo-banners' AND (select public.has_role((select auth.uid()),'admin')));
INSERT INTO public.promo_banners(title,subtitle,badge_text,cta_label,cta_link,theme,sort_order) VALUES
('Care that fits your day','Connect with a doctor through video, voice or chat.','YOUR HEALTH, FIRST','Find a doctor','/book-appointment','care',0),
('Your prescription, delivered','Explore partner pharmacies and follow your medication delivery.','CARE AT YOUR DOOR','View prescriptions','/my-prescriptions','pharmacy',1),
('Make sense of your lab results','Upload a report and explore your medical scan interpretation.','CLARITY FOR YOUR HEALTH','Check a report','/scan-results','lab',2),
('Make a difference. Be an MVP.','Earn ₦500 when a referred patient completes their qualifying consultation.','AMBASSADOR COMMUNITY','Explore rewards','/ambassador','rewards',3);