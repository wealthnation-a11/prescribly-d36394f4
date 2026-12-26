import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useLogisticsAccount } from "@/hooks/useLogisticsAccount";
import { useLogout } from "@/hooks/useLogout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { usePageSEO } from "@/hooks/usePageSEO";
import { Truck, Package, ShieldAlert, LogOut, MapPin, Phone, Bike, CheckCircle2, Wallet, Navigation } from "lucide-react";
import { Logo } from "@/components/Logo";

const naira = (n: number) => `₦${Number(n || 0).toLocaleString()}`;

const STAGES = ["assigned", "accepted", "picked_up", "in_transit", "delivered"] as const;

interface DeliveryRow {
  id: string;
  order_id: string;
  status: string;
  delivery_fee: number;
  pickup_address: string | null;
  delivery_address: string | null;
  recipient_name: string | null;
  recipient_phone: string | null;
  rider_name: string | null;
  rider_phone: string | null;
  notes: string | null;
  created_at: string;
  delivered_at: string | null;
  pharmacy?: { name: string; phone: string | null; address: string | null } | null;
}

export default function LogisticsDashboard() {
  usePageSEO({
    title: "Logistics Dashboard | PrescriblyCare",
    description: "Manage medication delivery jobs assigned to your logistics company.",
  });

  const navigate = useNavigate();
  const { company, isLoading, refetch } = useLogisticsAccount();
  const { handleLogout } = useLogout();
  const [jobs, setJobs] = useState<DeliveryRow[]>([]);
  const [rider, setRider] = useState<Record<string, { name: string; phone: string }>>({});
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState<string | null>(null);
  const [profile, setProfile] = useState({ phone: "", city: "", coverage_areas: "", description: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!company) return;
    setProfile({
      phone: company.phone ?? "",
      city: company.city ?? "",
      coverage_areas: company.coverage_areas ?? "",
      description: company.description ?? "",
    });
    loadJobs(company.id);

    const channel = supabase
      .channel(`logistics-${company.id}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "delivery_orders", filter: `logistics_company_id=eq.${company.id}` },
        () => loadJobs(company.id),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [company?.id]);

  const loadJobs = async (companyId: string) => {
    const { data, error } = await supabase
      .from("delivery_orders")
      .select("*, pharmacy:pharmacies(name, phone, address)")
      .eq("logistics_company_id", companyId)
      .order("created_at", { ascending: false });
    if (error) return toast.error(error.message);
    setJobs((data ?? []) as unknown as DeliveryRow[]);
  };

  const advance = async (job: DeliveryRow) => {
    const i = STAGES.indexOf(job.status as (typeof STAGES)[number]);
    const next = STAGES[Math.min(STAGES.length - 1, i < 0 ? 0 : i + 1)];
    // The last step is confirmed with the customer's code, see confirmDelivery.
    if (next === "delivered") return;
    const { error } = await supabase.from("delivery_orders").update({ status: next }).eq("id", job.id);
    if (error) return toast.error(error.message);
    toast.success(`Delivery marked ${next.replace("_", " ")}`);
    if (company) loadJobs(company.id);
  };

  const confirmDelivery = async (job: DeliveryRow) => {
    const code = (codes[job.id] ?? "").trim();
    if (!/^\d{6}$/.test(code)) return toast.error("Enter the 6-digit code the customer gives you");
    setConfirming(job.id);
    const { data, error } = await supabase.rpc("confirm_delivery", { _delivery_id: job.id, _code: code });
    setConfirming(null);
    if (error) return toast.error(error.message);
    if (data === "delivered") {
      toast.success("Delivery confirmed");
      setCodes((p) => ({ ...p, [job.id]: "" }));
      if (company) loadJobs(company.id);
      return;
    }
    toast.error(
      data === "wrong_code"
        ? "That code does not match. Ask the customer to read it again."
        : data === "locked"
          ? "Too many wrong codes. Ask the pharmacy to confirm this delivery."
          : "This delivery cannot be confirmed right now.",
    );
  };

  const saveRider = async (job: DeliveryRow) => {
    const r = rider[job.id];
    if (!r?.name) return toast.error("Enter the rider's name");
    const { error } = await supabase
      .from("delivery_orders")
      .update({ rider_name: r.name, rider_phone: r.phone || null })
      .eq("id", job.id);
    if (error) return toast.error(error.message);
    toast.success("Rider assigned");
    if (company) loadJobs(company.id);
  };

  const saveProfile = async () => {
    if (!company) return;
    setSavingProfile(true);
    const { error } = await supabase
      .from("logistics_companies")
      .update({
        phone: profile.phone || null,
        city: profile.city || null,
        coverage_areas: profile.coverage_areas || null,
        description: profile.description || null,
      })
      .eq("id", company.id);
    setSavingProfile(false);
    if (error) return toast.error(error.message);
    toast.success("Company profile updated");
    refetch();
  };

  const active = useMemo(() => jobs.filter((j) => j.status !== "delivered" && j.status !== "cancelled"), [jobs]);
  const completed = useMemo(() => jobs.filter((j) => j.status === "delivered"), [jobs]);
  const earnings = useMemo(
    () => completed.reduce((s, j) => s + Number(j.delivery_fee || 0), 0),
    [completed],
  );

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  if (company && company.status !== "approved") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-10 pb-8 space-y-3">
            <ShieldAlert className="h-12 w-12 text-amber-500 mx-auto" />
            <h1 className="text-lg font-semibold">Awaiting approval</h1>
            <p className="text-sm text-muted-foreground">
              {company.name} is still being reviewed. You'll be able to receive delivery jobs once
              our team approves your company.
            </p>
            {company.admin_notes && (
              <p className="text-xs text-muted-foreground">Note: {company.admin_notes}</p>
            )}
            <Button variant="outline" className="w-full" onClick={() => navigate("/")}>
              Back home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const jobCard = (job: DeliveryRow) => (
    <Card key={job.id}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium truncate">{job.pharmacy?.name ?? "Pharmacy"}</p>
            <p className="text-xs text-muted-foreground">
              Job #{job.id.slice(0, 8)} · {naira(job.delivery_fee)}
            </p>
          </div>
          <Badge variant="secondary" className="capitalize">
            {job.status.replace("_", " ")}
          </Badge>
        </div>

        {/* Stage progress */}
        <ol className="grid grid-cols-5 gap-1" aria-label="Delivery stage">
          {STAGES.map((st, i) => {
            const reached = i <= STAGES.indexOf(job.status as (typeof STAGES)[number]);
            return (
              <li key={st}>
                <div className={`h-1.5 rounded-full ${reached ? "bg-amber-500" : "bg-muted"}`} />
                <p className={`mt-1 text-[10px] capitalize leading-tight ${reached ? "font-medium text-foreground" : "text-muted-foreground"}`}>{st.replace("_", " ")}</p>
              </li>
            );
          })}
        </ol>

        <div className="space-y-1 text-sm">
          <div className="flex gap-3 rounded-xl bg-muted/40 p-3">
            <div className="flex flex-col items-center pt-1">
              <span className="h-3 w-3 rounded-full bg-slate-900 dark:bg-slate-100" />
              <span className="my-1 w-0.5 flex-1 border-l-2 border-dashed border-muted-foreground/40" />
              <MapPin className="h-4 w-4 text-amber-600" />
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Pick up</p>
                <p className="font-medium">{job.pickup_address || job.pharmacy?.address || "N/A"}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Deliver to</p>
                <p className="font-medium">
                  {job.delivery_address || "N/A"}
                  {job.recipient_name ? ` · ${job.recipient_name}` : ""}
                </p>
              </div>
            </div>
          </div>
          {job.recipient_phone && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Phone className="h-4 w-4" />
              <a className="underline" href={`tel:${job.recipient_phone}`}>
                {job.recipient_phone}
              </a>
            </p>
          )}
          {job.notes && <p className="text-xs text-muted-foreground">Note: {job.notes}</p>}
        </div>

        {job.status !== "delivered" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="Rider name"
                value={rider[job.id]?.name ?? job.rider_name ?? ""}
                onChange={(e) =>
                  setRider((p) => ({
                    ...p,
                    [job.id]: { name: e.target.value, phone: p[job.id]?.phone ?? job.rider_phone ?? "" },
                  }))
                }
              />
              <Input
                placeholder="Rider phone"
                value={rider[job.id]?.phone ?? job.rider_phone ?? ""}
                onChange={(e) =>
                  setRider((p) => ({
                    ...p,
                    [job.id]: { name: p[job.id]?.name ?? job.rider_name ?? "", phone: e.target.value },
                  }))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => saveRider(job)}>
                Save rider
              </Button>
              {job.status !== "in_transit" && (
                <Button size="sm" onClick={() => advance(job)}>
                  Mark{" "}
                  {(STAGES[STAGES.indexOf(job.status as (typeof STAGES)[number]) + 1] ?? "delivered").replace(
                    "_",
                    " ",
                  )}
                </Button>
              )}
            </div>
            {job.status === "in_transit" && (
              <div className="space-y-2 rounded-lg border p-3">
                <Label htmlFor={`code-${job.id}`} className="text-xs">
                  Customer's delivery code
                </Label>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <Input
                    id={`code-${job.id}`}
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit code"
                    value={codes[job.id] ?? ""}
                    onChange={(e) => setCodes((p) => ({ ...p, [job.id]: e.target.value.replace(/\D/g, "") }))}
                  />
                  <Button size="sm" disabled={confirming === job.id} onClick={() => confirmDelivery(job)}>
                    {confirming === job.id ? "Checking…" : "Confirm delivery"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  The customer sees this code on their order page. Ask for it when you hand over the package.
                </p>
              </div>
            )}
          </>
        )}
        {job.rider_name && job.status === "delivered" && (
          <p className="text-xs text-muted-foreground">Delivered by {job.rider_name}</p>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-slate-950 text-white">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <Logo size="sm" withLink onDark />
          <div className="min-w-0">
            <h1 className="font-semibold truncate">{company?.name}</h1>
            <p className="text-xs text-white/60">Dispatch console</p>
          </div>
          <Button variant="ghost" size="icon" className="ml-auto text-white hover:bg-white/10 hover:text-white" onClick={handleLogout} aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pb-16">
        <section className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-amber-700 p-5 text-white shadow-xl">
          <Truck className="absolute -right-4 -bottom-5 h-32 w-32 text-white/10" aria-hidden="true" />
          <p className="text-xs uppercase tracking-[0.2em] text-amber-200">Today on the road</p>
          <p className="mt-1 text-2xl font-bold">
            {active.length === 0 ? "No active deliveries" : `${active.length} active deliver${active.length === 1 ? "y" : "ies"}`}
          </p>
          <div className="relative mt-4 grid grid-cols-3 gap-2">
            {[
              { label: "Active", value: active.length, Icon: Bike },
              { label: "Delivered", value: completed.length, Icon: CheckCircle2 },
              { label: "Earnings", value: naira(earnings), Icon: Wallet },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-white/10 p-3 backdrop-blur">
                <s.Icon className="h-4 w-4 text-amber-200" />
                <p className="mt-1.5 text-lg font-bold leading-tight">{s.value}</p>
                <p className="text-[11px] text-white/70">{s.label}</p>
              </div>
            ))}
          </div>
        </section>

        <Tabs defaultValue="active" className="pt-4">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="profile">Profile</TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="pt-4 space-y-3">
            {active.length === 0 ? (
              <div className="rounded-2xl border border-dashed py-10 text-center">
                <Navigation className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">No delivery jobs yet. Pharmacies will assign orders to you here.</p>
              </div>
            ) : (
              active.map(jobCard)
            )}
          </TabsContent>

          <TabsContent value="history" className="pt-4 space-y-3">
            {completed.length === 0 ? (
              <p className="text-sm text-muted-foreground py-10 text-center">
                Completed deliveries will appear here.
              </p>
            ) : (
              completed.map(jobCard)
            )}
          </TabsContent>

          <TabsContent value="profile" className="pt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Company profile</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={profile.phone}
                    onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="city">City</Label>
                  <Input
                    id="city"
                    value={profile.city}
                    onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="coverage">Areas you cover</Label>
                  <Input
                    id="coverage"
                    value={profile.coverage_areas}
                    onChange={(e) => setProfile((p) => ({ ...p, coverage_areas: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="about">About</Label>
                  <Textarea
                    id="about"
                    value={profile.description}
                    onChange={(e) => setProfile((p) => ({ ...p, description: e.target.value }))}
                  />
                </div>
                <Button className="w-full" onClick={saveProfile} disabled={savingProfile}>
                  Save changes
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
