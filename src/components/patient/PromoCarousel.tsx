import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Stethoscope, Pill, FlaskConical, Gift } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { safeBannerDestination, limitPatientBanners } from '@/lib/patientApp';
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from '@/components/ui/carousel';
import { careArtwork } from './careArtwork';
import type { Tables } from '@/integrations/supabase/types';
export type PromoBanner = Tables<'promo_banners'>;
export type BannerWithImage = PromoBanner & { imageUrl?: string };
/** Short-lived links to banner artwork, keyed by stored path. Issued by the backend, which decides what the caller may see. */
export async function bannerImages(): Promise<Record<string, string>> {
  const { data, error } = await supabase.functions.invoke('promo-banner-images', { body: {} });
  if (error) return {};
  return (data?.links ?? {}) as Record<string, string>;
}
const artwork = { care: Stethoscope, pharmacy: Pill, lab: FlaskConical, rewards: Gift };
export function BannerCard({ banner }: { banner: BannerWithImage }) {
  const photo = banner.imageUrl || (!banner.image_path ? careArtwork[banner.id] : undefined);
  if (photo) return <Link to={banner.cta_link} className="block overflow-hidden rounded-2xl border border-border/50 bg-card" aria-label={`${banner.title}: ${banner.cta_label}`}><img src={photo} alt={banner.title} className="block w-full h-[152px] sm:h-44 object-contain"/><span className="sr-only">{banner.cta_label}</span></Link>;
  const Icon = artwork[banner.theme as keyof typeof artwork] || Stethoscope;
  return <Link to={banner.cta_link} className={`promo-card patient-promo-compact promo-${banner.theme}`} aria-label={`${banner.title}: ${banner.cta_label}`}>
    {banner.imageUrl && <img src={banner.imageUrl} alt="" className="promo-photo" />}
    <div className="promo-copy"><span className="promo-badge">{banner.badge_text}</span><h3>{banner.title}</h3><p>{banner.subtitle}</p><span className="promo-cta">{banner.cta_label}<ArrowUpRight className="h-4 w-4" /></span></div>
    {!banner.imageUrl && <div className="promo-art" aria-hidden="true"><span className="promo-orbit"/><span className="promo-symbol"><Icon strokeWidth={1.4}/></span><span className="promo-spark">+</span></div>}
  </Link>;
}
export default function PromoCarousel() {
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const { data: banners = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['patient-promo-banners'], staleTime: 120000, refetchInterval: 180000,
    queryFn: async () => {
      const rows: PromoBanner[] = [];
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await supabase.from('promo_banners').select('*').eq('is_active', true).order('sort_order').order('id').range(offset, offset + 99);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 100) break;
      }
      const shown = limitPatientBanners(rows.filter(b => safeBannerDestination(b.cta_link)));
      const links = shown.some(b => b.image_path) ? await bannerImages() : {};
      return shown.map(b => ({ ...b, imageUrl: b.image_path ? links[b.image_path] : undefined }));
    },
  });
  useEffect(() => { const m = matchMedia('(prefers-reduced-motion: reduce)'); setPlaying(!m.matches); const stop = () => setPlaying(!m.matches); m.addEventListener('change', stop); return () => m.removeEventListener('change', stop); }, []);
  useEffect(() => { if (!api) return; const update = () => setIndex(api.selectedScrollSnap()); api.on('select', update); api.on('reInit', update); return () => { api.off('select', update); api.off('reInit', update); }; }, [api]);
  useEffect(() => { if (!api || !playing || banners.length < 2) return; const timer = setInterval(() => { if (!document.hidden) api.scrollNext(); }, 4000); return () => clearInterval(timer); }, [api, playing, banners.length]);
  if (isLoading) return <div className="h-[152px] sm:h-44 rounded-2xl bg-muted animate-pulse" aria-label="Loading featured banners"/>;
  if (isError) return <div className="rounded-2xl border p-4 text-sm text-muted-foreground">Featured updates couldn't load. <button onClick={() => refetch()} className="text-primary underline">Try again</button></div>;
  if (!banners.length) return null;
  return <section aria-label="Featured updates"><Carousel setApi={setApi} opts={{ loop: true }}><CarouselContent>{banners.map(b => <CarouselItem key={b.id}><BannerCard banner={b}/></CarouselItem>)}</CarouselContent></Carousel>
    {banners.length > 1 && <div className="flex justify-center items-center gap-2 mt-2"><div className="flex gap-1.5">{banners.map((b, i) => <button key={b.id} aria-label={`Show banner ${i + 1}`} aria-current={index === i ? 'true' : undefined} onClick={() => api?.scrollTo(i)} className={`h-2 rounded-full transition-all ${index === i ? 'w-6 bg-primary' : 'w-2 bg-primary/20'}`}/>)}</div></div>}
  </section>;
}
