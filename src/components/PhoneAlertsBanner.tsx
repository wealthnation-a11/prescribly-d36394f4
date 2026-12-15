import { useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { enablePhoneAlerts, phoneAlertsEnabled, phoneAlertsSupported } from "@/lib/pushAlerts";

interface Props {
  title?: string;
  description?: string;
  successMessage?: string;
  /** Use "dark" on pages with a dark background of their own. */
  tone?: "default" | "dark";
}

const DISMISS_KEY = "phone-alerts-dismissed";

/**
 * Invites the signed-in person to let PrescriblyCare alert this phone like a
 * text message, even when the app is closed. Hidden once the device is linked.
 */
export function PhoneAlertsBanner({
  title = "Turn on phone alerts",
  description = "Get medication, water, bedtime, consultation and admin alerts on your screen like a text message, even when PrescriblyCare is closed.",
  successMessage = "Phone alerts are on for this device.",
  tone = "default",
}: Props) {
  const { user } = useAuth();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || !phoneAlertsSupported() || sessionStorage.getItem(DISMISS_KEY)) return;
    let cancelled = false;
    phoneAlertsEnabled()
      .then((on) => { if (!cancelled) setShow(!on); })
      .catch(() => { if (!cancelled) setShow(true); });
    return () => { cancelled = true; };
  }, [user]);

  if (!show || !user) return null;
  const blocked = Notification.permission === "denied";
  const dark = tone === "dark";
  const heading = dark ? "text-white" : "text-foreground";
  const muted = dark ? "text-white/65" : "text-muted-foreground";

  const enable = async () => {
    setBusy(true);
    try {
      await enablePhoneAlerts();
      toast.success(successMessage);
      setShow(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not turn on alerts");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-4 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:p-4 flex items-start gap-3">
      <BellRing className="w-5 h-5 text-primary mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className={`font-semibold text-sm ${heading}`}>{title}</p>
        <p className={`text-xs mt-0.5 ${muted}`}>{description}</p>
        {blocked ? (
          <div className={`mt-2 rounded-lg p-2.5 text-xs ${dark ? "bg-white/5 text-white" : "bg-background/70 text-foreground"}`}>
            <p className="font-semibold">Notifications are blocked for this site. To allow them:</p>
            <ol className={`mt-1 list-decimal pl-4 space-y-0.5 ${muted}`}>
              <li>Tap the lock (or tune) icon beside the web address.</li>
              <li>Open <span className={`font-medium ${heading}`}>Site settings</span> or <span className={`font-medium ${heading}`}>Permissions</span>.</li>
              <li>Set <span className={`font-medium ${heading}`}>Notifications</span> to <span className={`font-medium ${heading}`}>Allow</span>.</li>
              <li>Reload this page, then tap "Turn on phone alerts".</li>
            </ol>
          </div>
        ) : (
          <Button size="sm" className="mt-2" onClick={enable} disabled={busy}>
            {busy ? "Turning on…" : "Turn on phone alerts"}
          </Button>
        )}
      </div>
      <button
        aria-label="Dismiss"
        className={dark ? "text-white/60 hover:text-white" : "text-muted-foreground hover:text-foreground"}
        onClick={() => { sessionStorage.setItem(DISMISS_KEY, "1"); setShow(false); }}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export default PhoneAlertsBanner;
