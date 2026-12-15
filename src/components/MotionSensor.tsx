import { useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { Capacitor } from "@capacitor/core";
import { createStepDetector } from "@/lib/stepDetector";

interface MotionSensorProps {
  onStepDetected: () => void;
  isActive: boolean;
}

/**
 * Live pedometer. Uses Capacitor Motion in the native app and the browser's
 * motion sensor elsewhere; the counting rule lives in src/lib/stepDetector.ts.
 * The screen is kept awake while counting, because phones stop sending motion
 * readings to a page once the screen turns off.
 */
export default function MotionSensor({ onStepDetected, isActive }: MotionSensorProps) {
  const { toast } = useToast();
  const onStep = useRef(onStepDetected);
  onStep.current = onStepDetected;

  useEffect(() => {
    if (!isActive) return;
    const detector = createStepDetector();
    let cancelled = false;
    let nativeHandle: { remove: () => Promise<void> } | null = null;
    let wakeLock: { release: () => Promise<void> } | null = null;
    let gotReading = false;

    const sample = (x: number, y: number, z: number) => {
      gotReading = true;
      const steps = detector.push(Math.sqrt(x * x + y * y + z * z), performance.now());
      for (let i = 0; i < steps; i++) onStep.current();
    };

    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.accelerationIncludingGravity ?? event.acceleration;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      sample(a.x, a.y, a.z);
    };

    const keepAwake = async () => {
      try {
        const lock = await (navigator as any).wakeLock?.request?.("screen");
        if (cancelled) await lock?.release?.(); else wakeLock = lock ?? null;
      } catch { /* the screen may still dim; counting continues while it is on */ }
    };
    const onVisible = () => { if (document.visibilityState === "visible") void keepAwake(); };

    const start = async () => {
      void keepAwake();
      document.addEventListener("visibilitychange", onVisible);

      if (Capacitor.isNativePlatform()) {
        try {
          const { Motion } = await import("@capacitor/motion");
          const handle = await Motion.addListener("accel", (event: any) => {
            const a = event?.accelerationIncludingGravity ?? event?.acceleration;
            if (a) sample(a.x ?? 0, a.y ?? 0, a.z ?? 0);
          });
          if (cancelled) await handle.remove(); else nativeHandle = handle;
          return;
        } catch { /* fall through to the browser sensor */ }
      }

      if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) {
        toast({ title: "No motion sensor", description: "This device cannot count steps. Use the quick add buttons instead.", variant: "destructive" });
        return;
      }
      try {
        const request = (DeviceMotionEvent as any).requestPermission;
        if (typeof request === "function" && (await request()) !== "granted") {
          toast({ title: "Motion access denied", description: "Allow motion sensors for this site to count steps.", variant: "destructive" });
          return;
        }
      } catch { /* some browsers throw outside a tap; the listener may still work */ }
      if (cancelled) return;
      window.addEventListener("devicemotion", onMotion);
    };
    void start();

    const check = window.setTimeout(() => {
      if (!gotReading) {
        toast({ title: "No movement readings yet", description: "Your browser is not sharing the motion sensor. Check the site's permissions, or use the quick add buttons." });
      }
    }, 6000);

    return () => {
      cancelled = true;
      window.clearTimeout(check);
      window.removeEventListener("devicemotion", onMotion);
      document.removeEventListener("visibilitychange", onVisible);
      void nativeHandle?.remove().catch(() => {});
      void wakeLock?.release().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  return null;
}
