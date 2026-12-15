import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Banknote, Gift, ShieldCheck, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAmbassadorSummary, useJoinAmbassador } from "@/hooks/useAmbassador";
import { naira, REFERRAL_REWARD_NAIRA, WITHDRAWAL_MIN_PATIENTS } from "@/lib/ambassador";

const RULES = [
  { icon: Banknote, title: `Earn ${naira(REFERRAL_REWARD_NAIRA)} per confirmed consultation`, text: "Every time a patient you referred completes a consultation with a doctor." },
  { icon: Users, title: `${WITHDRAWAL_MIN_PATIENTS} patients to unlock withdrawal`, text: `Your first withdrawal opens once ${WITHDRAWAL_MIN_PATIENTS} different referred patients have completed a consultation.` },
  { icon: Wallet, title: "Paid to your Nigerian bank account", text: "Request a payout and we transfer directly to any Nigerian bank." },
  { icon: ShieldCheck, title: "Fair-play verification", text: "Only real patients and real consultations count. Self-referrals and fake accounts are removed." },
];

/** Entry banner and rules agreement; enrolled patients use the side menu. */
export function AmbassadorJoinBanner() {
  const navigate = useNavigate();
  const { data, isLoading } = useAmbassadorSummary();
  const join = useJoinAmbassador();
  const [open, setOpen] = useState(false);
  if (isLoading || !data || data.enrolled) return null;
  const enrolled = !!data?.enrolled;

  const accept = () =>
    join.mutate(undefined, {
      onSuccess: () => {
        setOpen(false);
        toast.success("Welcome to the Ambassador Program!");
        navigate("/ambassador");
      },
      onError: () => toast.error("We couldn't enrol you. Please try again."),
    });

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary to-blue-700 p-4 sm:p-5 text-primary-foreground shadow-lg">
        <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/10" aria-hidden="true" />
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15"><Gift className="h-5 w-5" /></span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold">{enrolled ? "You're a PrescriblyCare Ambassador" : "Join PrescriblyCare Ambassador Program"}</p>
            <p className="text-sm text-primary-foreground/85">
              {enrolled
                ? `${naira(data?.total_earned ?? 0)} earned · ${data?.referred_patients ?? 0} patients referred`
                : `Earn ${naira(REFERRAL_REWARD_NAIRA)} every time someone you invite completes a consultation.`}
            </p>
          </div>
          <Button variant="secondary" onClick={() => (enrolled ? navigate("/ambassador") : setOpen(true))}>
            {enrolled ? "Open ambassador dashboard" : "See how it works"}
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ambassador Program rules</DialogTitle>
            <DialogDescription>Read and accept the four rules to unlock your dashboard and referral link.</DialogDescription>
          </DialogHeader>
          <ol className="space-y-3">
            {RULES.map((r, i) => (
              <li key={r.title} className="flex gap-3 rounded-xl border p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><r.icon className="h-4 w-4" /></span>
                <div>
                  <p className="text-sm font-semibold">{i + 1}. {r.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{r.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <DialogFooter>
            <Button className="w-full" onClick={accept} disabled={join.isPending}>
              {join.isPending ? "Joining…" : "Accept & Unlock Ambassador Dashboard"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default AmbassadorJoinBanner;
