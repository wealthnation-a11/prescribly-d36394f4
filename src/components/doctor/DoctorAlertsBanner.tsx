import { PhoneAlertsBanner } from "@/components/PhoneAlertsBanner";
import { enablePhoneAlerts } from "@/lib/pushAlerts";

/** Kept for existing callers: links this device to the signed-in doctor. */
export const enableDoctorAlerts = (_userId?: string) => enablePhoneAlerts();

export function DoctorAlertsBanner() {
  return (
    <PhoneAlertsBanner
      title="Turn on phone alerts for waiting patients"
      description="Your phone will pop up and vibrate when a patient enters the waiting room, and for messages and appointments, even when this page is closed."
      successMessage="Phone alerts are on. You'll be alerted when a patient is waiting."
    />
  );
}
