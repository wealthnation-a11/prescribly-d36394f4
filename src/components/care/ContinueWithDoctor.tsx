import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Sparkles, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useAuth } from "@/contexts/AuthContext";
import { careKeys, careRpc, PreviousDoctor } from "@/lib/careApi";
import { followUpDoctors, followUpLink } from "@/lib/followUpDoctors";

/** Shown to a patient when a consultation ends: book the same doctor again, or pick another past doctor. */
export default function ContinueWithDoctor({ lastDoctorId, lastDoctorName }: { lastDoctorId: string; lastDoctorName: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const previous = useQuery({
    queryKey: [...careKeys.doctors, user?.id],
    enabled: !!user,
    queryFn: () => careRpc<PreviousDoctor[]>("my_previous_doctors"),
    retry: false,
  });
  const doctors = followUpDoctors({ doctor_id: lastDoctorId, name: lastDoctorName }, previous.data ?? []);
  if (!doctors.length) return null;
  const many = doctors.length > 1;

  return (
    <section aria-label="Continue with your last doctor" className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-left">
      <div className="flex gap-3">
        <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <Stethoscope className="h-6 w-6" />
          <Sparkles className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-card text-primary" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-foreground">Need to come back later?</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {many ? "Pick up with a doctor who already knows your story." : `${lastDoctorName} already knows your story.`}
          </p>
        </div>
      </div>
      {many ? (
        <Button className="mt-3 h-11 w-full rounded-xl" onClick={() => setOpen(true)}>
          Continue with your last doctor
          <ChevronRight className="ml-2 h-4 w-4" />
        </Button>
      ) : (
        <Button asChild className="mt-3 h-11 w-full rounded-xl">
          <Link to={followUpLink(doctors[0].doctor_id)}>Continue with your last doctor</Link>
        </Button>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">This starts a new consultation with the usual booking and payment steps.</p>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="max-h-[85svh]">
          <div className="mx-auto w-full max-w-md overflow-y-auto p-5">
            <DrawerHeader className="px-0 text-left">
              <DrawerTitle>Doctors you have consulted</DrawerTitle>
              <DrawerDescription>Choose the doctor you would like to see again.</DrawerDescription>
            </DrawerHeader>
            <ul className="space-y-2">
              {doctors.map((d, i) => (
                <li key={d.doctor_id}>
                  <Link to={followUpLink(d.doctor_id)} className="flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-muted">
                    {d.avatar_url ? (
                      <img src={d.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                    ) : (
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary"><Stethoscope className="h-4 w-4" /></span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{d.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {[d.specialization, d.last_visit && `Last visit ${new Date(d.last_visit).toLocaleDateString()}`].filter(Boolean).join(" · ") || "Your doctor"}
                      </span>
                    </span>
                    {i === 0 && <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">Last doctor</span>}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
