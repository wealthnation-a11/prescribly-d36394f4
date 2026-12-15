import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { CheckCircle2, Eye, EyeOff, MailCheck, ShieldCheck, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useToast } from "@/hooks/use-toast";
import { PasswordValidator } from "@/components/PasswordValidator";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { lovable } from "@/integrations/lovable";
import { claimStoredReferral } from "@/lib/referral";

type Step = "details" | "verify" | "health" | "done";
const STEPS: { key: Step; label: string }[] = [
  { key: "details", label: "Your details" },
  { key: "verify", label: "Verify email" },
  { key: "health", label: "Emergency & health" },
  { key: "done", label: "All set" },
];

/** Read the real message an edge function returned instead of the generic one. */
async function functionError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.json();
      if (body?.error) return String(body.error);
    } catch { /* fall through */ }
  }
  return "Something went wrong. Please try again.";
}

export const Register = () => {
  const [step, setStep] = useState<Step>("details");
  const [form, setForm] = useState({
    firstName: "", lastName: "", phone: "", email: "", gender: "", password: "", confirmPassword: "",
    dateOfBirth: "", country: "",
    emergencyContactName: "", emergencyContactPhone: "", emergencyContactRelationship: "",
    medicalHistory: "", allergies: "", currentMedications: "",
  });
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPasswordValid, setIsPasswordValid] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const { toast } = useToast();
  const navigate = useNavigate();

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const email = form.email.trim().toLowerCase();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendCode = async () => {
    setLoading(true);
    const { error } = await supabase.functions.invoke("registration-otp", {
      body: { action: "send", email, first_name: form.firstName.trim() },
    });
    setLoading(false);
    if (error) {
      toast({ title: "Code not sent", description: await functionError(error), variant: "destructive" });
      return false;
    }
    setCooldown(60);
    toast({ title: "Verification code sent", description: `Check ${email} for a 6-digit code.` });
    return true;
  };

  // Step 1 → send the code
  const submitDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.gender) {
      toast({ title: "Select your sex", variant: "destructive" });
      return;
    }
    if (!isPasswordValid) {
      toast({ title: "Check your password", description: "It must meet every rule and both entries must match.", variant: "destructive" });
      return;
    }
    if (await sendCode()) {
      setCode("");
      setStep("verify");
    }
  };

  // Step 2 → check the code; the account is created only when it matches
  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return;
    setLoading(true);
    const { error } = await supabase.functions.invoke("registration-otp", {
      body: {
        action: "verify", email, code, password: form.password,
        first_name: form.firstName.trim(), last_name: form.lastName.trim(), phone: form.phone.trim(), gender: form.gender,
      },
    });
    if (error) {
      setLoading(false);
      setCode("");
      toast({ title: "Code not accepted", description: await functionError(error), variant: "destructive" });
      return;
    }
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: form.password });
    setLoading(false);
    if (signInError) {
      toast({ title: "Email verified", description: "Your account is ready. Please sign in to continue." });
      navigate("/login");
      return;
    }
    void claimStoredReferral();
    toast({ title: "Email verified", description: "Now add your emergency contact." });
    setStep("health");
  };

  // Step 3 → emergency contact and the rest
  const submitHealth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      toast({ title: "Please sign in", description: "Your session ended. Sign in to finish setting up.", variant: "destructive" });
      navigate("/login");
      return;
    }
    const [intake, profile] = await Promise.all([
      supabase.from("patient_intake" as any).upsert({
        user_id: user.id,
        emergency_contact_name: form.emergencyContactName.trim(),
        emergency_contact_phone: form.emergencyContactPhone.trim(),
        emergency_contact_relationship: form.emergencyContactRelationship.trim() || null,
        medical_history: form.medicalHistory.trim() || null,
        allergies: form.allergies.trim() || null,
        current_medications: form.currentMedications.trim() || null,
      }, { onConflict: "user_id" }),
      supabase.from("profiles").update({
        date_of_birth: form.dateOfBirth || null,
        country: form.country.trim() || null,
      }).eq("user_id", user.id),
    ]);
    setLoading(false);
    if (intake.error || profile.error) {
      toast({ title: "Not saved", description: "We couldn't save these details. Please try again.", variant: "destructive" });
      return;
    }
    setStep("done");
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/dashboard" });
      if (result.error) {
        toast({ title: "Google sign-in failed", description: (result.error as Error).message, variant: "destructive" });
        setLoading(false);
        return;
      }
      if (result.redirected) return;
      navigate("/dashboard");
    } catch (e: any) {
      toast({ title: "Google sign-in failed", description: e?.message ?? "Unknown error", variant: "destructive" });
      setLoading(false);
    }
  };

  const stepIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-xl">
        <CardHeader className="space-y-4">
          <div className="flex justify-center"><Logo size="lg" priority /></div>
          <CardTitle className="flex items-center justify-center gap-2 text-center">
            <User className="w-5 h-5 text-primary" /> Patient Registration
          </CardTitle>
          <ol className="flex items-center gap-2" aria-label="Registration steps">
            {STEPS.map((s, i) => (
              <li key={s.key} className="flex-1" aria-current={i === stepIndex ? "step" : undefined}>
                <div className={`h-1.5 rounded-full ${i <= stepIndex ? "bg-primary" : "bg-muted"}`} />
                <p className={`mt-1 text-[11px] sm:text-xs ${i === stepIndex ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                  {i + 1}. {s.label}
                </p>
              </li>
            ))}
          </ol>
        </CardHeader>

        <CardContent>
          {step === "details" && (
            <>
              <form onSubmit={submitDetails} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input id="firstName" name="firstName" value={form.firstName} onChange={onChange} required maxLength={80} placeholder="First name" autoComplete="given-name" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input id="lastName" name="lastName" value={form.lastName} onChange={onChange} required maxLength={80} placeholder="Last name" autoComplete="family-name" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input id="phone" name="phone" type="tel" value={form.phone} onChange={onChange} required minLength={6} maxLength={25} placeholder="e.g. 0803 123 4567" autoComplete="tel" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" value={form.email} onChange={onChange} required maxLength={254} placeholder="you@example.com" autoComplete="email" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gender">Sex</Label>
                  <Select value={form.gender} onValueChange={(v) => setForm((f) => ({ ...f, gender: v }))}>
                    <SelectTrigger id="gender" aria-label="Sex"><SelectValue placeholder="Select sex" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                      <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input id="password" name="password" type={showPassword ? "text" : "password"} value={form.password} onChange={onChange} required maxLength={72} placeholder="Create a password" className="pr-10" autoComplete="new-password" />
                    <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <div className="relative">
                    <Input id="confirmPassword" name="confirmPassword" type={showConfirmPassword ? "text" : "password"} value={form.confirmPassword} onChange={onChange} required maxLength={72} placeholder="Confirm your password" className="pr-10" autoComplete="new-password" />
                    <button type="button" aria-label={showConfirmPassword ? "Hide password" : "Show password"} onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <PasswordValidator password={form.password} confirmPassword={form.confirmPassword} onValidationChange={setIsPasswordValid} />
                <Button type="submit" className="w-full" disabled={loading || !isPasswordValid} variant="medical">
                  {loading ? "Sending code…" : "Continue and send verification code"}
                </Button>
              </form>

              <div className="mt-3">
                <Button type="button" variant="oauth" className="w-full" onClick={handleGoogleSignIn} aria-label="Continue with Google">
                  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.6 32.4 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 19.5-8.9 19.5-20c0-1.3-.1-2.7-.4-3.5z"/>
                    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.5 16 18.9 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 15.5 4 8.2 8.6 6.3 14.7z"/>
                    <path fill="#4CAF50" d="M24 44c5.2 0 10.1-2 13.6-5.2l-6.3-5.2C29.1 35.6 26.7 36 24 36c-5.2 0-9.6-3.6-11.2-8.4l-6.5 5C8.2 39.4 15.5 44 24 44z"/>
                    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1 2.9-3.3 5.1-6.7 6.6l6.3 5.2C38.1 37.7 44 33 44 24c0-1.3-.1-2.7-.4-3.5z"/>
                  </svg>
                  Continue with Google
                </Button>
              </div>
              <div className="text-center text-sm text-muted-foreground mt-4">
                Already have an account?{" "}
                <Link to="/login" className="text-primary hover:underline font-medium">Sign in here</Link>
              </div>
            </>
          )}

          {step === "verify" && (
            <form onSubmit={verifyCode} className="space-y-5 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary/10 text-primary">
                <MailCheck className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Enter your verification code</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span>. It expires in 10 minutes.
                </p>
              </div>
              <div className="flex justify-center">
                <InputOTP maxLength={6} value={code} onChange={setCode} aria-label="Verification code" autoFocus>
                  <InputOTPGroup>
                    {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="h-12 w-11 text-lg" />)}
                  </InputOTPGroup>
                </InputOTP>
              </div>
              <Button type="submit" className="w-full" variant="medical" disabled={loading || code.length !== 6}>
                {loading ? "Checking…" : "Verify code"}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setStep("details")} disabled={loading}>
                  Change email
                </button>
                <button type="button" className="text-primary font-medium disabled:text-muted-foreground" disabled={loading || cooldown > 0} onClick={sendCode}>
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
                </button>
              </div>
            </form>
          )}

          {step === "health" && (
            <form onSubmit={submitHealth} className="space-y-4">
              <div className="flex items-center gap-2 rounded-lg bg-primary/5 p-3 text-sm">
                <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                Email verified. These details help your doctor care for you safely.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="emergencyContactName">Emergency Contact Name</Label>
                  <Input id="emergencyContactName" name="emergencyContactName" value={form.emergencyContactName} onChange={onChange} required maxLength={120} placeholder="Full name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="emergencyContactPhone">Emergency Contact Phone</Label>
                  <Input id="emergencyContactPhone" name="emergencyContactPhone" type="tel" value={form.emergencyContactPhone} onChange={onChange} required minLength={6} maxLength={25} placeholder="Phone number" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergencyContactRelationship">Relationship</Label>
                <Input id="emergencyContactRelationship" name="emergencyContactRelationship" value={form.emergencyContactRelationship} onChange={onChange} maxLength={60} placeholder="e.g. Spouse, parent, sibling" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">Date of Birth</Label>
                  <Input id="dateOfBirth" name="dateOfBirth" type="date" value={form.dateOfBirth} onChange={onChange} required max={new Date().toISOString().slice(0, 10)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="country">Country</Label>
                  <Input id="country" name="country" value={form.country} onChange={onChange} required maxLength={80} placeholder="e.g. Nigeria" autoComplete="country-name" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="medicalHistory">Medical History</Label>
                <Textarea id="medicalHistory" name="medicalHistory" value={form.medicalHistory} onChange={onChange} rows={3} maxLength={2000} placeholder="Any significant medical history (or 'None')" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="allergies">Allergies</Label>
                <Textarea id="allergies" name="allergies" value={form.allergies} onChange={onChange} rows={2} maxLength={1000} placeholder="Known allergies (or 'None')" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="currentMedications">Current Medications</Label>
                <Textarea id="currentMedications" name="currentMedications" value={form.currentMedications} onChange={onChange} rows={2} maxLength={1000} placeholder="Medications you take now (or 'None')" />
              </div>
              <Button type="submit" className="w-full" variant="medical" disabled={loading}>
                {loading ? "Saving…" : "Save and continue"}
              </Button>
            </form>
          )}

          {step === "done" && (
            <div className="py-6 text-center space-y-4">
              <CheckCircle2 className="mx-auto h-16 w-16 text-primary" />
              <div>
                <h2 className="text-xl font-bold">You're all set, {form.firstName.trim()}!</h2>
                <p className="text-sm text-muted-foreground mt-1">Your PrescriblyCare account is ready.</p>
              </div>
              <Button className="w-full" variant="medical" size="lg" onClick={() => navigate("/dashboard")}>
                Proceed to dashboard
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
