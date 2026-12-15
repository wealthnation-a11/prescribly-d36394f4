import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, ArrowLeft, Baby, Bone, CheckCircle2, ChevronRight, Droplets, FlaskConical, HeartPulse,
  Microscope, ScanLine, ShieldCheck, Stethoscope, TestTube2, Download,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePageSEO } from "@/hooks/usePageSEO";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STAGES = [
  { key: "ordered", label: "Ordered" },
  { key: "sample_collected", label: "Sample collected" },
  { key: "in_progress", label: "In the lab" },
  { key: "completed", label: "Results ready" },
];

const CATEGORIES = [
  { icon: Droplets, name: "Blood work", tests: ["Full blood count", "Malaria parasite", "Blood group & genotype"], prep: "No fasting needed for most tests." },
  { icon: HeartPulse, name: "Heart & cholesterol", tests: ["Lipid profile", "ECG", "Blood pressure check"], prep: "Fast for 9 to 12 hours before a lipid profile." },
  { icon: Activity, name: "Diabetes & sugar", tests: ["Fasting blood sugar", "HbA1c", "Glucose tolerance"], prep: "Fast overnight for fasting blood sugar." },
  { icon: FlaskConical, name: "Liver & kidney", tests: ["Liver function test", "Kidney function test", "Urinalysis"], prep: "Drink water as usual; avoid alcohol the day before." },
  { icon: Microscope, name: "Infections", tests: ["Typhoid (Widal)", "Hepatitis B & C", "HIV screening"], prep: "No preparation needed." },
  { icon: Baby, name: "Women & pregnancy", tests: ["Pregnancy test", "Hormone profile", "Pap smear"], prep: "Some hormone tests depend on your cycle day." },
  { icon: Bone, name: "Scans & imaging", tests: ["Ultrasound", "X-ray", "CT / MRI referral"], prep: "Your doctor will tell you how to prepare." },
  { icon: ShieldCheck, name: "Full wellness check", tests: ["General health screen", "Thyroid profile", "Vitamin D"], prep: "Fast for 9 to 12 hours for the full panel." },
];

const SCAN_STATUS: Record<string, string> = { processing: "Analysing", unpaid: "Ready · Unlock", paid: "Unlocked", failed: "Failed" };

export default function LabHub() {
  usePageSEO({ title: "Laboratory | PrescriblyCare", description: "Track your lab tests, understand your results and see which tests check what.", canonicalPath: "/lab" });
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState<string | null>(CATEGORIES[0].name);

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["lab-orders", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lab_orders")
        .select("id, test_name, status, ordered_at, collected_at, in_progress_at, completed_at, result_url, created_at")
        .eq("patient_id", user!.id)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: scans = [] } = useQuery({
    queryKey: ["my-scans", user?.id, "lab-hub"],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("medical_result_scans")
        .select("id, file_name, status, findings_count, flagged_count, created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      return data ?? [];
    },
  });

  const active = orders.filter((o: any) => o.status !== "completed").length;
  const ready = orders.filter((o: any) => o.status === "completed").length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
          <Button variant="ghost" size="icon" aria-label="Back" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
          <Logo size="sm" withLink />
          <span className="ml-auto text-sm font-semibold">Laboratory</span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-cyan-600 via-blue-700 to-indigo-800 p-6 sm:p-8 text-white shadow-xl">
          <TestTube2 className="absolute -right-4 -bottom-6 h-40 w-40 text-white/10" aria-hidden="true" />
          <div className="relative max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-100">PrescriblyCare Lab</p>
            <h1 className="mt-2 text-2xl sm:text-4xl font-bold leading-tight">Your tests, tracked and explained</h1>
            <p className="mt-2 text-sm sm:text-base text-cyan-50/90">
              Follow every test your doctor orders from sample to result, and get any lab report explained in plain English.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button size="lg" className="bg-white text-blue-800 hover:bg-cyan-50" onClick={() => navigate("/scan-results")}>
                <ScanLine className="mr-2 h-4 w-4" /> Check a lab result
              </Button>
              <Button size="lg" variant="outline" className="border-white/50 bg-transparent text-white hover:bg-white/10 hover:text-white" onClick={() => navigate("/consultation")}>
                <Stethoscope className="mr-2 h-4 w-4" /> Ask a doctor for a test
              </Button>
            </div>
          </div>
          <dl className="relative mt-6 grid grid-cols-3 gap-3 max-w-md">
            {[
              { label: "In progress", value: active },
              { label: "Results ready", value: ready },
              { label: "Reports checked", value: scans.length },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-white/10 px-3 py-2.5 backdrop-blur">
                <dd className="text-2xl font-bold">{s.value}</dd>
                <dt className="text-[11px] text-cyan-50/80">{s.label}</dt>
              </div>
            ))}
          </dl>
        </section>

        {/* Tracker */}
        <section aria-labelledby="lab-tracking">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="lab-tracking" className="text-lg font-bold">Test tracking</h2>
            <span className="text-xs text-muted-foreground">Updates as your sample moves</span>
          </div>
          {ordersLoading && <div className="h-32 animate-pulse rounded-2xl bg-muted" />}
          {!ordersLoading && orders.length === 0 && (
            <div className="rounded-2xl border border-dashed bg-background p-8 text-center">
              <FlaskConical className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 font-semibold">No lab tests yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                When a doctor orders a test during your consultation, it appears here with live progress.
              </p>
              <Button className="mt-4" onClick={() => navigate("/consultation")}>Talk to a doctor</Button>
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {orders.map((o: any) => {
              const idx = Math.max(0, STAGES.findIndex((s) => s.key === o.status));
              const done = o.status === "completed";
              return (
                <article key={o.id} className="rounded-2xl border bg-background p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${done ? "bg-emerald-100 text-emerald-700" : "bg-cyan-100 text-cyan-700"}`}>
                        {done ? <CheckCircle2 className="h-5 w-5" /> : <TestTube2 className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-semibold truncate">{o.test_name}</h3>
                        <p className="text-xs text-muted-foreground">Ordered {new Date(o.ordered_at ?? o.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <Badge variant={done ? "default" : "secondary"}>{STAGES[idx].label}</Badge>
                  </div>
                  <ol className="mt-4 grid grid-cols-4 gap-1" aria-label={`Progress for ${o.test_name}`}>
                    {STAGES.map((s, i) => (
                      <li key={s.key}>
                        <div className={`h-1.5 rounded-full ${i <= idx ? (done ? "bg-emerald-500" : "bg-cyan-600") : "bg-muted"}`} />
                        <p className={`mt-1.5 text-[10px] sm:text-[11px] leading-tight ${i <= idx ? "font-medium text-foreground" : "text-muted-foreground"}`}>{s.label}</p>
                      </li>
                    ))}
                  </ol>
                  {done && o.result_url && (
                    <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                      <a href={o.result_url} target="_blank" rel="noopener noreferrer"><Download className="mr-2 h-4 w-4" /> Download result</a>
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          {/* Categories */}
          <section aria-labelledby="lab-categories">
            <h2 id="lab-categories" className="mb-3 text-lg font-bold">What each test checks</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={open === c.name}
                  onClick={() => setOpen(c.name)}
                  className={`rounded-2xl border p-3 text-left transition-all ${open === c.name ? "border-cyan-600 bg-cyan-50 shadow-sm dark:bg-cyan-950/40" : "bg-background hover:border-cyan-300"}`}
                >
                  <c.icon className={`h-5 w-5 ${open === c.name ? "text-cyan-700" : "text-muted-foreground"}`} />
                  <p className="mt-2 text-sm font-semibold leading-tight">{c.name}</p>
                </button>
              ))}
            </div>
            {CATEGORIES.filter((c) => c.name === open).map((c) => (
              <div key={c.name} className="mt-3 rounded-2xl border bg-background p-4">
                <h3 className="font-semibold">{c.name}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {c.tests.map((t) => <li key={t} className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{t}</li>)}
                </ul>
                <p className="mt-3 text-sm text-muted-foreground"><span className="font-medium text-foreground">How to prepare:</span> {c.prep}</p>
                <Button variant="link" className="mt-1 h-auto p-0" onClick={() => navigate("/consultation")}>
                  Ask a doctor to order this <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            ))}
          </section>

          {/* Result checker */}
          <section aria-labelledby="lab-checker" className="rounded-2xl border bg-background p-4 shadow-sm h-fit">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><ScanLine className="h-5 w-5" /></span>
              <div>
                <h2 id="lab-checker" className="font-bold">Lab result checker</h2>
                <p className="text-xs text-muted-foreground">Photo or PDF, explained in plain English</p>
              </div>
            </div>
            <ul className="mt-4 space-y-2">
              {scans.length === 0 && <li className="text-sm text-muted-foreground">You haven't checked a result yet.</li>}
              {scans.map((s: any) => (
                <li key={s.id}>
                  <Link to={`/scan-results/${s.id}`} className="flex items-center gap-3 rounded-xl border p-2.5 hover:bg-muted/50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{s.file_name || "Lab result"}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(s.created_at).toLocaleDateString()} · {s.findings_count ?? 0} values{s.flagged_count ? ` · ${s.flagged_count} flagged` : ""}
                      </p>
                    </div>
                    <Badge variant="outline">{SCAN_STATUS[s.status] ?? s.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
            <Button className="mt-4 w-full" onClick={() => navigate("/scan-results")}>Check a new result</Button>
            <p className="mt-3 text-[11px] text-muted-foreground">This explains your result; it is not a diagnosis. Talk to a doctor about anything flagged.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
