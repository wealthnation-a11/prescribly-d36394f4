import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { usePageSEO } from "@/hooks/usePageSEO";
import { FlaskConical, Loader2, CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/Logo";

const schema = z.object({
  name: z.string().trim().min(2, "Laboratory name is required").max(120),
  email: z.string().trim().email("Enter a valid email").max(255),
  phone: z.string().trim().min(7, "Enter a valid phone number").max(30),
  address: z.string().trim().min(5, "Address is required").max(300),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().max(80).optional().or(z.literal("")),
  registration_number: z.string().trim().min(3, "Registration or licence number is required").max(80),
  contact_person: z.string().trim().min(2, "Contact person is required").max(120),
  tests_offered: z.string().trim().min(3, "List the tests you offer").max(1000),
  opening_hours: z.string().trim().max(200).optional().or(z.literal("")),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

const empty = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  registration_number: "",
  contact_person: "",
  tests_offered: "",
  opening_hours: "",
  description: "",
  password: "",
};

export default function LaboratoryPortal() {
  usePageSEO({
    title: "Laboratory Portal | PrescriblyCare",
    description:
      "Register your medical laboratory on PrescriblyCare, get verified and manage your lab details in one place.",
  });

  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [homeCollection, setHomeCollection] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const set = (k: keyof typeof empty, v: string) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: "" }));
  };

  const handleRegister = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        fieldErrors[i.path[0] as string] = i.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: {
            account_type: "laboratory",
            first_name: form.contact_person.split(" ")[0],
            last_name: form.contact_person.split(" ").slice(1).join(" ") || "",
            role: "user",
          },
        },
      });
      if (authError) throw authError;

      const ownerId = authData.user?.id;
      if (!ownerId) throw new Error("Could not create your laboratory account");

      const { error } = await supabase.from("laboratories").insert({
        owner_user_id: ownerId,
        name: form.name,
        contact_person: form.contact_person,
        email: form.email,
        phone: form.phone,
        address: form.address,
        city: form.city,
        state: form.state || null,
        registration_number: form.registration_number,
        tests_offered: form.tests_offered,
        opening_hours: form.opening_hours || null,
        home_collection: homeCollection,
        description: form.description || null,
      });
      if (error) throw error;

      void supabase.functions.invoke('send-onboarding-welcome', { body: {} });
      setSubmitted(true);
      toast({
        title: "Application submitted",
        description: "Our team will review your laboratory. You can sign in to follow the review.",
      });
    } catch (err: any) {
      toast({ title: "Registration failed", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });
      if (error) throw error;

      const { data: company } = await supabase
        .from("laboratories")
        .select("id")
        .eq("owner_user_id", authData.user.id)
        .maybeSingle();

      if (!company) {
        await supabase.auth.signOut();
        toast({
          title: "No laboratory found",
          description: "This account isn't linked to a laboratory. Register first.",
          variant: "destructive",
        });
        return;
      }

      navigate("/laboratory-dashboard");
    } catch (err: any) {
      toast({ title: "Login failed", description: err.message, variant: "destructive" });
    } finally {
      setLoggingIn(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background to-muted/30">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-10 pb-8 space-y-3">
            <CheckCircle2 className="h-14 w-14 text-emerald-500 mx-auto" />
            <h1 className="text-xl font-bold">Application received</h1>
            <p className="text-sm text-muted-foreground">
              Our team is reviewing {form.name}. Sign in any time to follow the review and keep your
              laboratory details up to date.
            </p>
            <Button className="w-full" onClick={() => setSubmitted(false)}>
              Back to portal
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const field = (k: keyof typeof empty, label: string, placeholder: string, type = "text") => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input
        id={k}
        type={type}
        value={form[k]}
        placeholder={placeholder}
        onChange={(e) => set(k, e.target.value)}
      />
      {errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background to-muted/30">
      <Card className="w-full max-w-lg border-border/50 shadow-lg">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto flex items-center gap-2">
            <Logo size="lg" withLink priority />
            <FlaskConical className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>PrescriblyCare Laboratory Portal</CardTitle>
          <CardDescription>
            Register your medical laboratory, get verified and manage your lab details and the tests
            you offer.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="register">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="register">Register</TabsTrigger>
              <TabsTrigger value="login">Sign in</TabsTrigger>
            </TabsList>

            <TabsContent value="register" className="pt-4 space-y-3">
              {field("name", "Laboratory name", "Your laboratory name")}
              {field("contact_person", "Contact person", "Full name")}
              {field("email", "Email", "lab@email.com", "email")}
              {field("phone", "Phone", "080...")}
              {field("registration_number", "Registration or licence number", "MLSCN or CAC number")}
              {field("address", "Address", "Street address")}
              <div className="grid grid-cols-2 gap-3">
                {field("city", "City", "Lagos")}
                {field("state", "State", "Lagos")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tests_offered">Tests you offer</Label>
                <Textarea
                  id="tests_offered"
                  value={form.tests_offered}
                  placeholder="Full blood count, malaria test, urinalysis, lipid profile"
                  onChange={(e) => set("tests_offered", e.target.value)}
                />
                {errors.tests_offered && <p className="text-xs text-destructive">{errors.tests_offered}</p>}
              </div>
              {field("opening_hours", "Opening hours", "Monday to Saturday, 8am to 6pm")}
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="home_collection">We collect samples at the patient's home</Label>
                <Switch id="home_collection" checked={homeCollection} onCheckedChange={setHomeCollection} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">About your laboratory</Label>
                <Textarea
                  id="description"
                  value={form.description}
                  placeholder="Equipment, turnaround time, anything patients and doctors should know"
                  onChange={(e) => set("description", e.target.value)}
                />
              </div>
              {field("password", "Password", "At least 8 characters", "password")}
              <Button className="w-full" onClick={handleRegister} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Submit application
              </Button>
            </TabsContent>

            <TabsContent value="login" className="pt-4">
              <form className="space-y-3" onSubmit={handleLogin}>
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Password</Label>
                  <Input
                    id="login-password"
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                  />
                </div>
                <Button className="w-full" type="submit" disabled={loggingIn}>
                  {loggingIn && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Sign in
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
