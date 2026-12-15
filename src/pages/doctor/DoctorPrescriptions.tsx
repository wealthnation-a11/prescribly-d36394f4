import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useDoctorPatients } from "@/hooks/useDoctorPatients";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { DoctorLayout } from "@/components/DoctorLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClipboardEdit, FileText, Pill, Users } from "lucide-react";

const empty = { diagnosis: "", medication: "", dosage: "", frequency: "", duration: "", instructions: "" };

export const DoctorPrescriptions = () => {
  const { user } = useAuth();
  const { isDoctor, loading: roleLoading } = useUserRole();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [patientId, setPatientId] = useState("");
  const [form, setForm] = useState(empty);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  // Any patient seen in a consultation or an appointment can be prescribed for.
  const { data: patients = [], isLoading: patientsLoading } = useDoctorPatients();
  const nameOf = (id: string) => patients.find((p) => p.patient_id === id)?.name ?? "Patient";

  const { data: prescriptions = [], isLoading } = useQuery({
    queryKey: ["doctor-prescriptions", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("id, patient_id, diagnosis, medication, dosage, frequency, duration, instructions, status, created_at")
        .eq("doctor_id", user!.id)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const patient = patients.find((p) => p.patient_id === patientId);
      if (!patient) throw new Error("Choose a patient first.");
      const c = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as typeof empty;
      if (!c.medication || !c.dosage || !c.frequency || !c.duration) {
        throw new Error("Medication, dosage, frequency and duration are required.");
      }
      const { error } = await supabase.from("prescriptions").insert({
        doctor_id: user!.id,
        patient_id: patient.patient_id,
        session_id: patient.last_session_id,
        appointment_id: patient.last_session_id ? null : patient.last_appointment_id,
        diagnosis: c.diagnosis || null,
        medication: c.medication,
        dosage: c.dosage,
        frequency: c.frequency,
        duration: c.duration,
        instructions: c.instructions || null,
        status: "active",
      } as any);
      if (error) throw new Error("The prescription could not be saved. Please try again.");
    },
    onSuccess: () => {
      toast({ title: "Prescription sent", description: "It now shows in the patient's prescriptions." });
      setForm(empty);
      setPatientId("");
      qc.invalidateQueries({ queryKey: ["doctor-prescriptions"] });
      qc.invalidateQueries({ queryKey: ["prescriptions-count"] });
    },
    onError: (e: Error) => toast({ title: "Not saved", description: e.message, variant: "destructive" }),
  });

  if (roleLoading) {
    return <div className="min-h-[40vh] flex items-center justify-center text-muted-foreground">Loading...</div>;
  }
  if (!isDoctor) return <Navigate to="/doctor-login" replace />;

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const thisMonth = prescriptions.filter((p: any) => new Date(p.created_at).getTime() >= monthStart).length;

  return (
    <DoctorLayout title="Write Prescription" subtitle="Create and manage prescriptions for your patients">
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: FileText, label: "This month", value: thisMonth },
            { icon: Pill, label: "All time", value: prescriptions.length },
            { icon: Users, label: "Patients", value: patients.length },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4">
                <s.icon className="w-4 h-4 text-primary" />
                <p className="text-2xl font-bold mt-1">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ClipboardEdit className="w-5 h-5 text-primary" /> New prescription
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Patient</Label>
                  <Select value={patientId} onValueChange={setPatientId}>
                    <SelectTrigger aria-label="Patient">
                      <SelectValue placeholder={patientsLoading ? "Loading patients…" : "Select a patient"} />
                    </SelectTrigger>
                    <SelectContent>
                      {patients.length === 0 && (
                        <div className="px-3 py-2 text-sm text-muted-foreground">
                          No patients yet. They appear after a consultation or booking.
                        </div>
                      )}
                      {patients.map((p) => (
                        <SelectItem key={p.patient_id} value={p.patient_id}>
                          {p.name} · {p.last_type} · {new Date(p.last_seen).toLocaleDateString()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dp-diagnosis">Diagnosis</Label>
                  <Input id="dp-diagnosis" value={form.diagnosis} onChange={set("diagnosis")} maxLength={200} placeholder="e.g. Acute pharyngitis" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dp-medication">Medication name</Label>
                  <Input id="dp-medication" value={form.medication} onChange={set("medication")} maxLength={200} required placeholder="e.g. Amoxicillin" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dp-dosage">Dosage</Label>
                  <Input id="dp-dosage" value={form.dosage} onChange={set("dosage")} maxLength={100} required placeholder="e.g. 500 mg" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dp-frequency">Frequency</Label>
                  <Input id="dp-frequency" value={form.frequency} onChange={set("frequency")} maxLength={100} required placeholder="e.g. Every 8 hours" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dp-duration">Duration</Label>
                  <Input id="dp-duration" value={form.duration} onChange={set("duration")} maxLength={100} required placeholder="e.g. 7 days" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="dp-instructions">Instructions</Label>
                <Textarea id="dp-instructions" value={form.instructions} onChange={set("instructions")} maxLength={1000} rows={3} placeholder="e.g. Take after meals. Finish the full course." />
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Send prescription"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-lg">Previous prescriptions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
            {!isLoading && prescriptions.length === 0 && <p className="text-sm text-muted-foreground">No prescriptions yet.</p>}
            {prescriptions.map((p: any) => (
              <div key={p.id} className="rounded-xl border p-3 flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Pill className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{p.medication}</p>
                    <Badge variant="secondary" className="capitalize">{p.status ?? "active"}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {[p.dosage, p.frequency, p.duration].filter(Boolean).join(" · ") || "—"}
                  </p>
                  {p.diagnosis && <p className="text-sm mt-1">Diagnosis: {p.diagnosis}</p>}
                  {p.instructions && <p className="text-sm text-muted-foreground mt-0.5 whitespace-pre-wrap">{p.instructions}</p>}
                  <p className="text-xs text-muted-foreground mt-1">
                    {nameOf(p.patient_id)} · {new Date(p.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </DoctorLayout>
  );
};

export default DoctorPrescriptions;
