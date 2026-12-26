import { Logo } from "@/components/Logo";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Bike, Check, ClipboardCheck, Clock, Home, MapPin, MessageCircle, Phone, Pill, Store } from "lucide-react";
import RealtimeChat from "@/components/consultation/RealtimeChat";
import { StepTracker } from "@/components/consultation/StepTracker";
import { CT, formatNaira } from "@/components/consultation/consultationTheme";

const STAGES = [
  { key: "placed", label: "Order placed", hint: "Sent to the pharmacy", Icon: ClipboardCheck },
  { key: "confirmed", label: "Being prepared", hint: "Pharmacist is packing your medicines", Icon: Store },
  { key: "dispatched", label: "On the way", hint: "Rider is heading to you", Icon: Bike },
  { key: "delivered", label: "Delivered", hint: "Enjoy your recovery", Icon: Home },
];

export default function PharmacyOrder() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<any>(null);
  const [pharmacy, setPharmacy] = useState<any>(null);
  const [tab, setTab] = useState<"tracking" | "chat">("tracking");
  const [deliveryCode, setDeliveryCode] = useState<string | null>(null);

  // The code the rider must enter to complete the delivery; only the customer can read it.
  useEffect(() => {
    if (!orderId || !order?.status || order.status === "delivered") {
      setDeliveryCode(null);
      return;
    }
    let cancelled = false;
    supabase
      .from("delivery_codes")
      .select("code")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setDeliveryCode(data?.code ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, order?.status]);

  useEffect(() => {
    if (!orderId) return;
    const load = async () => {
      const { data } = await supabase
        .from("pharmacy_orders")
        .select("*")
        .eq("id", orderId)
        .maybeSingle();
      setOrder(data);
      if (data?.pharmacy_id) {
        const { data: ph } = await supabase
          .from("pharmacies")
          .select("*")
          .eq("id", data.pharmacy_id)
          .maybeSingle();
        setPharmacy(ph);
      }
    };
    load();
    const channel = supabase
      .channel(`order-${orderId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "pharmacy_orders", filter: `id=eq.${orderId}` },
        ({ new: row }: any) => setOrder(row),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  const activeIndex = Math.max(0, STAGES.findIndex((s) => s.key === order?.status));

  const stage = STAGES[activeIndex];
  const delivered = order?.status === "delivered";
  const items: any[] = Array.isArray(order?.items) ? order.items : [];
  const shortId = orderId ? orderId.slice(0, 8).toUpperCase() : "";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <div className="flex-1 max-w-md w-full mx-auto flex flex-col min-h-0">
        {/* Live status header */}
        <div
          className="relative overflow-hidden rounded-b-[2rem] px-5 pt-4 pb-6 text-white shadow-lg"
          style={{ background: delivered ? "linear-gradient(135deg,#059669,#047857)" : "linear-gradient(135deg,#0F2A5F,#1D4ED8)" }}
        >
          <div className="flex items-center justify-between">
            <button onClick={() => navigate("/prescriptions/pharmacies")} className="-ml-1 rounded-full p-1.5 hover:bg-white/10" aria-label="Back">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <Logo compact withLink />
          </div>
          <p className="mt-4 text-xs uppercase tracking-[0.18em] text-white/70">Order #{shortId}</p>
          <h1 className="mt-1 text-2xl font-bold">{stage.label}</h1>
          <p className="text-sm text-white/80">{stage.hint}</p>

          {/* Route progress */}
          <ol className="mt-5 flex items-center" aria-label="Delivery progress">
            {STAGES.map((s, i) => {
              const done = i <= activeIndex;
              return (
                <li key={s.key} className="flex flex-1 items-center last:flex-none">
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 transition-all ${done ? "border-white bg-white" : "border-white/30 bg-white/10"} ${i === activeIndex && !delivered ? "ring-4 ring-white/25" : ""}`}
                    style={{ color: done ? (delivered ? "#047857" : "#1D4ED8") : "rgba(255,255,255,.6)" }}
                    aria-current={i === activeIndex ? "step" : undefined}
                    aria-label={s.label}
                  >
                    {i < activeIndex ? <Check className="h-4 w-4" /> : <s.Icon className="h-4 w-4" />}
                  </span>
                  {i < STAGES.length - 1 && <span className={`mx-1 h-1 flex-1 rounded-full ${i < activeIndex ? "bg-white" : "bg-white/25"}`} />}
                </li>
              );
            })}
          </ol>
          {pharmacy?.delivery_eta && !delivered && (
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs">
              <Clock className="h-3.5 w-3.5" /> Usual delivery time: {pharmacy.delivery_eta}
            </p>
          )}
        </div>

        <div className="px-5 mt-4 flex gap-2">
          {(["tracking", "chat"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2"
              style={{ backgroundColor: tab === t ? CT.navy : "#fff", color: tab === t ? "#fff" : CT.muted, border: `1px solid ${tab === t ? CT.navy : CT.border}` }}
            >
              {t === "tracking" ? <MapPin className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
              {t === "tracking" ? "Tracking" : "Chat with pharmacy"}
            </button>
          ))}
        </div>

        {tab === "tracking" ? (
          <div className="px-5 mt-4 pb-6 space-y-3 animate-fade-in">
            {/* Rider */}
            <div className="rounded-2xl bg-white border p-4 flex items-center gap-3 shadow-sm" style={{ borderColor: CT.border }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ backgroundColor: CT.blueSoft }}>
                <Bike className="w-6 h-6" style={{ color: CT.blue }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs" style={{ color: CT.muted }}>Delivery rider</p>
                <p className="font-semibold text-sm truncate" style={{ color: CT.navy }}>
                  {order?.rider_name ?? "Will be assigned when your order is ready"}
                </p>
              </div>
              {order?.rider_phone && (
                <a
                  href={`tel:${order.rider_phone}`}
                  aria-label={`Call ${order.rider_name ?? "rider"}`}
                  className="grid h-10 w-10 place-items-center rounded-full text-white"
                  style={{ backgroundColor: CT.green }}
                >
                  <Phone className="h-4 w-4" />
                </a>
              )}
            </div>

            {deliveryCode && !delivered && (
              <div className="rounded-2xl bg-white border p-4 shadow-sm" style={{ borderColor: CT.border }}>
                <p className="text-xs" style={{ color: CT.muted }}>Delivery code</p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-[0.3em]" style={{ color: CT.navy }}>
                  {deliveryCode}
                </p>
                <p className="mt-1 text-xs" style={{ color: CT.muted }}>
                  Give this code to the rider only when your medicines are in your hands.
                </p>
              </div>
            )}

            {/* Route */}
            <div className="rounded-2xl bg-white border p-4 shadow-sm" style={{ borderColor: CT.border }}>
              <div className="flex gap-3">
                <div className="flex flex-col items-center pt-1">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: CT.blue }} />
                  <span className="my-1 w-0.5 flex-1 border-l-2 border-dashed" style={{ borderColor: CT.border }} />
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: CT.green }} />
                </div>
                <div className="min-w-0 flex-1 space-y-4">
                  <div>
                    <p className="text-xs" style={{ color: CT.muted }}>Pickup</p>
                    <p className="text-sm font-semibold" style={{ color: CT.navy }}>{pharmacy?.name ?? "Pharmacy"}</p>
                    {pharmacy?.address && <p className="text-xs" style={{ color: CT.muted }}>{pharmacy.address}{pharmacy.city ? ` · ${pharmacy.city}` : ""}</p>}
                  </div>
                  <div>
                    <p className="text-xs" style={{ color: CT.muted }}>Deliver to</p>
                    <p className="text-sm font-semibold" style={{ color: CT.navy }}>{order?.delivery_address ?? "N/A"}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="rounded-2xl bg-white border p-4 shadow-sm" style={{ borderColor: CT.border }}>
              <p className="text-sm font-semibold mb-2" style={{ color: CT.navy }}>Your medicines</p>
              {items.length === 0 && <p className="text-sm" style={{ color: CT.muted }}>The pharmacy will confirm your list.</p>}
              <ul className="space-y-2">
                {items.map((it: any, i: number) => (
                  <li key={i} className="flex items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: CT.gray }}>
                      <Pill className="h-4 w-4" style={{ color: CT.blue }} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm" style={{ color: CT.text }}>{it.name ?? it.medication ?? it.drug_name ?? "Medicine"}</span>
                    {it.price != null && <span className="text-sm font-medium" style={{ color: CT.navy }}>{formatNaira(Number(it.price))}</span>}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-between border-t pt-3 font-bold" style={{ borderColor: CT.border, color: CT.navy }}>
                <span>Total</span>
                <span>{formatNaira(Number(order?.total_amount ?? 0))}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 mt-4">
            {orderId && <RealtimeChat kind="pharmacy" parentId={orderId} myRole="patient" />}
          </div>
        )}
      </div>
      <div className="max-w-md w-full mx-auto">
        <StepTracker current="prescription" />
      </div>
    </div>
  );
}
