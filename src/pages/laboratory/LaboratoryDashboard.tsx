import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, FlaskConical, LogOut, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLaboratoryAccount } from "@/hooks/useLaboratoryAccount";
import { useLogout } from "@/hooks/useLogout";
import { usePageSEO } from "@/hooks/usePageSEO";
import { Logo } from "@/components/Logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const STATUS: Record<string, { title: string; text: string; Icon: typeof Clock; tone: string }> = {
  pending: {
    title: "Awaiting approval",
    text: "Our team is reviewing your laboratory. You can keep your details up to date while you wait.",
    Icon: Clock,
    tone: "text-amber-600",
  },
  approved: {
    title: "Verified laboratory",
    text: "Your laboratory is verified on PrescriblyCare. Keep your tests and opening hours current.",
    Icon: CheckCircle2,
    tone: "text-emerald-600",
  },
  suspended: {
    title: "Laboratory suspended",
    text: "Your laboratory is currently suspended. Please read the note from our team below.",
    Icon: ShieldAlert,
    tone: "text-destructive",
  },
  rejected: {
    title: "Application not approved",
    text: "Your application was not approved. Please read the note from our team below.",
    Icon: ShieldAlert,
    tone: "text-destructive",
  },
};

export default function LaboratoryDashboard() {
  usePageSEO({
    title: "Laboratory Dashboard | PrescriblyCare",
    description: "Manage your laboratory details and the tests you offer on PrescriblyCare.",
  });

  const queryClient = useQueryClient();
  const { laboratory, isLoading } = useLaboratoryAccount();
  const { handleLogout } = useLogout();
  const [form, setForm] = useState({
    phone: "",
    address: "",
    city: "",
    state: "",
    tests_offered: "",
    opening_hours: "",
    description: "",
    home_collection: false,
  });

  useEffect(() => {
    if (!laboratory) return;
    setForm({
      phone: laboratory.phone ?? "",
      address: laboratory.address ?? "",
      city: laboratory.city ?? "",
      state: laboratory.state ?? "",
      tests_offered: laboratory.tests_offered ?? "",
      opening_hours: laboratory.opening_hours ?? "",
      description: laboratory.description ?? "",
      home_collection: laboratory.home_collection,
    });
  }, [laboratory]);

  const save = useMutation({
    mutationFn: async () => {
      if (!laboratory) return;
      const { error } = await supabase
        .from("laboratories")
        .update({
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          city: form.city.trim() || null,
          state: form.state.trim() || null,
          tests_offered: form.tests_offered.trim() || null,
          opening_hours: form.opening_hours.trim() || null,
          description: form.description.trim() || null,
          home_collection: form.home_collection,
        })
        .eq("id", laboratory.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Laboratory details saved");
      queryClient.invalidateQueries({ queryKey: ["my-laboratory"] });
    },
    onError: () => toast.error("We could not save your changes. Please try again."),
  });

  if (isLoading || !laboratory) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  const status = STATUS[laboratory.status] ?? STATUS.pending;
  const text = (key: "phone" | "address" | "city" | "state" | "opening_hours", label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={key}>{label}</Label>
      <Input id={key} value={form[key]} onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))} />
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <Logo size="sm" withLink />
          <div className="min-w-0">
            <h1 className="font-semibold truncate">{laboratory.name}</h1>
            <p className="text-xs text-muted-foreground">Laboratory dashboard</p>
          </div>
          <Button variant="ghost" size="icon" className="ml-auto" onClick={handleLogout} aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <Card>
          <CardContent className="pt-6 flex items-start gap-4">
            <status.Icon className={`h-8 w-8 shrink-0 ${status.tone}`} />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">{status.title}</h2>
                <Badge variant="secondary" className="capitalize">{laboratory.status}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{status.text}</p>
              {laboratory.admin_notes && (
                <p className="text-sm text-foreground">Note from PrescriblyCare: {laboratory.admin_notes}</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="h-5 w-5 text-primary" />
              Laboratory details
            </CardTitle>
            <CardDescription>
              Registration number: {laboratory.registration_number || "N/A"}. Contact: {laboratory.contact_person || "N/A"},{" "}
              {laboratory.email || "N/A"}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="tests_offered">Tests you offer</Label>
              <Textarea
                id="tests_offered"
                rows={4}
                maxLength={1000}
                value={form.tests_offered}
                onChange={(e) => setForm((p) => ({ ...p, tests_offered: e.target.value }))}
              />
            </div>
            {text("opening_hours", "Opening hours")}
            <div className="flex items-center justify-between rounded-lg border p-3">
              <Label htmlFor="home_collection">We collect samples at the patient's home</Label>
              <Switch
                id="home_collection"
                checked={form.home_collection}
                onCheckedChange={(checked) => setForm((p) => ({ ...p, home_collection: checked }))}
              />
            </div>
            {text("phone", "Phone")}
            {text("address", "Address")}
            <div className="grid grid-cols-2 gap-3">
              {text("city", "City")}
              {text("state", "State")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">About your laboratory</Label>
              <Textarea
                id="description"
                maxLength={500}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <Button className="w-full" onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? "Saving..." : "Save changes"}
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
