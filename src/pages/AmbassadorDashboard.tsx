import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Banknote, CheckCircle2, Copy, Lock, MessageCircle, Stethoscope, Users, Wallet } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { usePageSEO } from "@/hooks/usePageSEO";
import { useAmbassadorPayouts, useAmbassadorSummary, useRequestPayout } from "@/hooks/useAmbassador";
import { AmbassadorJoinBanner } from "@/components/ambassador/AmbassadorJoinBanner";
import { AMBASSADOR_COMMUNITY_URL, milestone, naira, NIGERIAN_BANKS, referralLink, REFERRAL_REWARD_NAIRA } from "@/lib/ambassador";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-blue-100 text-blue-800",
  paid: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
};

export default function AmbassadorDashboard() {
  usePageSEO({ title: "Ambassador Program | PrescriblyCare", description: "Refer patients and earn on every completed consultation.", canonicalPath: "/ambassador" });
  const { data, isLoading, isError } = useAmbassadorSummary();
  const { data: payouts = [] } = useAmbassadorPayouts();
  const request = useRequestPayout();
  const [bank, setBank] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [amount, setAmount] = useState("");

  const code = data?.referral_code ?? "";
  const link = code ? referralLink(code) : "";
  const ms = milestone(data?.completed_patients ?? 0);
  const available = Number(data?.available_balance ?? 0);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy. Press and hold to copy it instead.");
    }
  };
  const shareWhatsApp = () => {
    const msg = `I use PrescriblyCare to talk to real doctors from my phone. Join with my link and book your first consultation: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };

  const submitPayout = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!bank) return toast.error("Choose your bank.");
    if (!/^\d{10}$/.test(accountNumber)) return toast.error("Account number must be 10 digits.");
    if (accountName.trim().length < 3) return toast.error("Enter the account name.");
    if (!value || value <= 0 || value > available) return toast.error(`Enter an amount up to ${naira(available)}.`);
    request.mutate(
      { bank_name: bank, account_number: accountNumber, account_name: accountName.trim(), amount: value },
      {
        onSuccess: () => {
          toast.success("Payout request sent. We'll review it shortly.");
          setAmount("");
        },
        onError: (err: Error) => toast.error(err.message || "The request could not be sent."),
      },
    );
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
          <Button asChild variant="ghost" size="icon" aria-label="Back to dashboard"><Link to="/dashboard"><ArrowLeft className="h-4 w-4" /></Link></Button>
          <Logo size="sm" withLink />
          <h1 className="ml-auto text-sm sm:text-base font-semibold">Ambassador Program</h1>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
        {isLoading && <p className="text-sm text-muted-foreground">Loading your ambassador dashboard…</p>}
        {isError && <p className="text-sm text-destructive">We couldn't load your ambassador details. Please refresh.</p>}

        {!isLoading && !isError && !data?.enrolled && (
          <div className="space-y-4">
            <AmbassadorJoinBanner />
            <p className="text-sm text-muted-foreground">Accept the program rules to get your referral link and dashboard.</p>
          </div>
        )}

        {data?.enrolled && (
          <>
            {/* Referral link */}
            <section className="rounded-2xl bg-gradient-to-br from-primary to-blue-800 p-5 sm:p-6 text-primary-foreground shadow-lg">
              <p className="text-sm text-primary-foreground/80">Your referral code</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <p className="text-3xl font-bold tracking-wider">{code}</p>
                <Button size="sm" variant="secondary" onClick={() => copy(code, "Code")}><Copy className="mr-1 h-3.5 w-3.5" /> Copy code</Button>
              </div>
              <div className="mt-4 flex flex-col sm:flex-row gap-2">
                <Input readOnly value={link} aria-label="Your referral link" className="bg-white/95 text-slate-900" onFocus={(e) => e.currentTarget.select()} />
                <Button variant="secondary" onClick={() => copy(link, "Link")}><Copy className="mr-1 h-4 w-4" /> Copy link</Button>
                <Button className="bg-[#25D366] text-white hover:bg-[#1ebe5b]" onClick={shareWhatsApp}><MessageCircle className="mr-1 h-4 w-4" /> Share on WhatsApp</Button>
              </div>
              <p className="mt-3 text-xs text-primary-foreground/80">
                You earn {naira(REFERRAL_REWARD_NAIRA)} each time a patient who joined with your link completes a consultation.
              </p>
            </section>

            <Card>
              <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1"><h2 className="font-semibold">You’re one of our MVPs</h2><p className="text-sm text-muted-foreground mt-1">Join our WhatsApp community for ambassador updates and encouragement. Joining is optional.</p></div>
                <Button asChild><a href={AMBASSADOR_COMMUNITY_URL} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4 mr-2" />Join WhatsApp Community</a></Button>
              </CardContent>
            </Card>
            {/* KPIs */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { icon: Users, label: "Total referred patients", value: data.referred_patients ?? 0 },
                { icon: Stethoscope, label: "Completed consultations", value: data.completed_consultations ?? 0 },
                { icon: Banknote, label: "Total earned", value: naira(data.total_earned ?? 0) },
                { icon: Wallet, label: "Available balance", value: naira(available) },
              ].map((k) => (
                <Card key={k.label}>
                  <CardContent className="p-4">
                    <k.icon className="h-4 w-4 text-primary" />
                    <p className="mt-2 text-2xl font-bold">{k.value}</p>
                    <p className="text-xs text-muted-foreground">{k.label}</p>
                  </CardContent>
                </Card>
              ))}
            </section>

            {/* Milestone */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  {ms.unlocked ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Lock className="h-4 w-4 text-muted-foreground" />}
                  Withdrawal milestone
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Progress value={ms.percent} className="h-3" aria-label="Milestone progress" />
                <p className="mt-2 text-sm">
                  <span className="font-semibold">{ms.done} of {ms.target}</span> referred patients have completed a consultation
                  {ms.unlocked ? ", withdrawal unlocked." : `, ${ms.remaining} more to unlock withdrawal.`}
                </p>
              </CardContent>
            </Card>

            <div className="grid gap-5 lg:grid-cols-2">
              {/* Payout */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Request a bank payout</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={submitPayout} className="space-y-3">
                    <fieldset disabled={!ms.unlocked || available <= 0} className="space-y-3 disabled:opacity-60">
                      <div className="space-y-1">
                        <Label>Bank</Label>
                        <Select value={bank} onValueChange={setBank} disabled={!ms.unlocked || available <= 0}>
                          <SelectTrigger aria-label="Bank"><SelectValue placeholder="Choose your bank" /></SelectTrigger>
                          <SelectContent>{NIGERIAN_BANKS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="acct-no">Account number</Label>
                        <Input id="acct-no" inputMode="numeric" maxLength={10} value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))} placeholder="10-digit NUBAN" />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="acct-name">Account name</Label>
                        <Input id="acct-name" maxLength={120} value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Name on the account" />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="amount">Amount (₦)</Label>
                        <Input id="amount" type="number" min={1} max={available} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Up to ${naira(available)}`} />
                      </div>
                      <Button type="submit" className="w-full" disabled={request.isPending}>{request.isPending ? "Sending…" : "Request payout"}</Button>
                    </fieldset>
                    {!ms.unlocked && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><Lock className="h-3 w-3" /> Unlocks after {ms.target} referred patients complete a consultation.</p>
                    )}
                  </form>
                  {payouts.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {payouts.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-3 rounded-lg border p-2.5 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium">{naira(p.amount)} · {p.bank_name}</p>
                            <p className="text-xs text-muted-foreground truncate">{new Date(p.created_at).toLocaleDateString()}{p.admin_notes ? ` · ${p.admin_notes}` : ""}</p>
                          </div>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[p.status] ?? "bg-muted"}`}>{p.status}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              {/* History */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Referral history</CardTitle></CardHeader>
                <CardContent>
                  {(data.history ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground py-6 text-center">No referrals yet. Share your link to get started.</p>
                  ) : (
                    <ul className="space-y-2">
                      {(data.history ?? []).map((h, i) => (
                        <li key={i} className="flex items-center justify-between gap-3 rounded-lg border p-2.5">
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{h.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Joined {new Date(h.joined_at).toLocaleDateString()}
                              {h.last_consultation_at ? ` · last consultation ${new Date(h.last_consultation_at).toLocaleDateString()}` : " · no consultation yet"}
                            </p>
                          </div>
                          {h.consultations > 0 ? (
                            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">+{naira(h.earned)}</Badge>
                          ) : (
                            <Badge variant="secondary">Pending</Badge>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
