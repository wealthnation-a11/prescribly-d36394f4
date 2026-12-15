import { supabase } from "@/integrations/supabase/client";

/**
 * Phone alerts: the device is registered with the browser's push service, and
 * reminders are stored in the backend so they arrive on the lock screen even
 * when PrescriblyCare is closed or signed out.
 */

// Public half of the push key pair (safe to ship in the app).
const VAPID_PUBLIC_KEY = "BDny4V49K3y5zyLFUHrdc2rEYujKXqDGweg6YgVzCxoNHBUF6pjKNaNAlPvCWC8avW8rT47_yuYbwp_CU1i3Daw";
const SW_URL = "/sw-push.js";
const SW_SCOPE = "/push/";
const DAY_MS = 86_400_000;

const toKey = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export const phoneAlertsSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** True when this device is already registered and allowed to show alerts. */
export async function phoneAlertsEnabled() {
  if (!phoneAlertsSupported() || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration(SW_SCOPE);
  return !!(await reg?.pushManager.getSubscription());
}

/** Asks for permission and links this device to the signed-in account. */
export async function enablePhoneAlerts() {
  if (!phoneAlertsSupported()) throw new Error("This browser cannot show phone alerts. On iPhone, add PrescriblyCare to your Home Screen first.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notifications were blocked. Allow them in your phone's browser settings.");
  const reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID_PUBLIC_KEY) });
  const keys = sub.toJSON().keys;
  const { error } = await supabase.rpc("register_push_subscription", {
    p_endpoint: sub.endpoint, p_p256dh: keys?.p256dh ?? "", p_auth: keys?.auth ?? "",
  });
  if (error) throw error;
}

/** The next time a daily reminder is due: today if still ahead, otherwise tomorrow. */
export function nextDailyOccurrence(at: Date, now: Date = new Date()): Date {
  const next = new Date(at);
  while (next.getTime() <= now.getTime()) next.setTime(next.getTime() + DAY_MS);
  return next;
}

export interface PhoneReminder {
  tag: string;
  fireAt: Date;
  title: string;
  body: string;
  url?: string;
  repeatDaily?: boolean;
  repeatUntil?: Date | null;
}

// Saves and removals run one after another so a removal never overtakes a save.
let chain: Promise<unknown> = Promise.resolve();
const enqueue = (job: () => Promise<unknown>) => { chain = chain.then(job, job).catch(() => {}); return chain; };

const currentUserId = async () => (await supabase.auth.getSession()).data.session?.user.id ?? null;

/** Stores (or replaces) reminders that the backend sends to the phone when due. */
export function queuePhoneReminders(reminders: PhoneReminder[]) {
  if (!reminders.length) return Promise.resolve();
  return enqueue(async () => {
    const userId = await currentUserId();
    if (!userId) return;
    await supabase.from("scheduled_push").upsert(
      reminders.map((r) => ({
        user_id: userId,
        tag: r.tag.slice(0, 200),
        title: r.title.slice(0, 120),
        body: r.body.slice(0, 300),
        url: r.url ?? "/health-challenges",
        fire_at: (r.repeatDaily ? nextDailyOccurrence(r.fireAt) : r.fireAt).toISOString(),
        repeat_daily: !!r.repeatDaily,
        repeat_until: r.repeatUntil ? r.repeatUntil.toISOString() : null,
        sent_at: null,
      })),
      { onConflict: "user_id,tag" },
    );
  });
}

/** Removes reminders by exact tag. */
export function cancelPhoneReminders(tags: string[]) {
  if (!tags.length) return Promise.resolve();
  return enqueue(async () => {
    const userId = await currentUserId();
    if (!userId) return;
    await supabase.from("scheduled_push").delete().eq("user_id", userId).in("tag", tags);
  });
}

/** Removes every reminder whose tag starts with the prefix (for example all water glasses). */
export function cancelPhoneRemindersByPrefix(prefix: string) {
  return enqueue(async () => {
    const userId = await currentUserId();
    if (!userId) return;
    const safe = prefix.replace(/[%_\\]/g, (c) => "\\" + c);
    await supabase.from("scheduled_push").delete().eq("user_id", userId).like("tag", safe + "%");
  });
}

/** Replaces the daily water reminders with one per glass of the current schedule. */
export function queueWaterReminders(userId: string, slots: { time: Date; index: number }[], glasses: number, mlPerGlass: number) {
  void cancelPhoneRemindersByPrefix(`hydra:${userId}:`);
  return queuePhoneReminders(slots.map((s) => ({
    tag: `hydra:${userId}:${s.index}`, fireAt: s.time, repeatDaily: true,
    title: "💧 Time to drink water", body: `Glass ${s.index} of ${glasses} (${mlPerGlass}ml)`,
    url: "/health-challenges",
  })));
}
