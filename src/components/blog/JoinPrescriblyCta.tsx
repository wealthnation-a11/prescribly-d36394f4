import { Link } from "react-router-dom";
import { Building2, FlaskConical, Pill, Stethoscope, Truck, User, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JOIN_ROLES } from "@/lib/blogArticle";

const ICONS: Record<(typeof JOIN_ROLES)[number]["key"], LucideIcon> = {
  patient: User,
  doctor: Stethoscope,
  pharmacy: Pill,
  logistics: Truck,
  hospital: Building2,
  laboratory: FlaskConical,
};

export default function JoinPrescriblyCta() {
  return (
    <aside
      aria-label="Join PrescriblyCare"
      className="not-prose my-10 rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:p-8"
    >
      <h2 className="text-2xl font-bold text-foreground">Join PrescriblyCare</h2>
      <p className="mt-2 text-muted-foreground">
        Care, medicines and tests in one place. Choose how you would like to join.
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {JOIN_ROLES.map((role) => {
          const Icon = ICONS[role.key];
          return (
            <Button
              key={role.key}
              variant={role.key === "patient" ? "default" : "outline"}
              className="h-auto justify-start gap-2 py-3"
              asChild
            >
              <Link to={role.to} aria-label={`Join PrescriblyCare as a ${role.label}`}>
                <Icon className="h-4 w-4 shrink-0" />
                <span>Join as {role.label}</span>
              </Link>
            </Button>
          );
        })}
      </div>
    </aside>
  );
}
