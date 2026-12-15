import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  doctorId: string;
  patientId: string;
}

const empty = { diagnosis: "", medication: "", dosage: "", frequency: "", duration: "", instructions: "" };

/** Doctor-only prescription writer used inside a live consultation. */
export function PrescriptionComposer({ open, onOpenChange, sessionId, doctorId, patientId }: Props) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as typeof empty;
    if (!clean.medication || !clean.dosage || !clean.frequency || !clean.duration) {
      toast.error("Medication, dosage, frequency and duration are required.");
      return;
    }
    setSaving(true);
    const { data: rx, error } = await supabase
      .from("prescriptions")
      .insert({
        doctor_id: doctorId,
        patient_id: patientId,
        session_id: sessionId,
        diagnosis: clean.diagnosis || null,
        medication: clean.medication,
        dosage: clean.dosage,
        frequency: clean.frequency,
        duration: clean.duration,
        instructions: clean.instructions || null,
        status: "active",
      } as any)
      .select("id")
      .single();
    if (error || !rx) {
      setSaving(false);
      toast.error("The prescription could not be saved. Please try again.");
      return;
    }
    const { error: msgErr } = await supabase.from("consultation_messages").insert({
      session_id: sessionId,
      sender_id: doctorId,
      sender_role: "doctor",
      message_type: "prescription",
      content: JSON.stringify({ prescription_id: rx.id, ...clean }),
    } as any);
    setSaving(false);
    if (msgErr) toast.warning("Prescription saved, but it could not be posted in the chat.");
    else toast.success("Prescription sent to the patient.");
    setForm(empty);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Write prescription</DialogTitle>
          <DialogDescription>It is saved to the patient's prescriptions and posted in this chat.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="rx-diagnosis">Diagnosis</Label>
            <Input id="rx-diagnosis" value={form.diagnosis} onChange={set("diagnosis")} maxLength={200} placeholder="e.g. Acute malaria" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rx-medication">Medication name</Label>
            <Input id="rx-medication" value={form.medication} onChange={set("medication")} maxLength={200} required placeholder="e.g. Artemether/Lumefantrine" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="rx-dosage">Dosage</Label>
              <Input id="rx-dosage" value={form.dosage} onChange={set("dosage")} maxLength={100} required placeholder="e.g. 80/480 mg" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rx-frequency">Frequency</Label>
              <Input id="rx-frequency" value={form.frequency} onChange={set("frequency")} maxLength={100} required placeholder="e.g. Twice daily" />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="rx-duration">Duration</Label>
            <Input id="rx-duration" value={form.duration} onChange={set("duration")} maxLength={100} required placeholder="e.g. 3 days" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rx-instructions">Instructions</Label>
            <Textarea id="rx-instructions" value={form.instructions} onChange={set("instructions")} maxLength={1000} rows={3} placeholder="e.g. Take after meals" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Sending…" : "Send prescription"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default PrescriptionComposer;
