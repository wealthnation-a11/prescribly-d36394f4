import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { naira } from "@/lib/ambassador";
import { useAuth } from "@/contexts/AuthContext";

const NEXT: Record<string, { label: string; status: string; variant?: "outline" | "destructive" }[]> = {
  pending: [{ label: "Approve", status: "approved" }, { label: "Reject", status: "rejected", variant: "destructive" }],
  approved: [{ label: "Mark as paid", status: "paid" }, { label: "Reject", status: "rejected", variant: "destructive" }],
};

/** Admin review of ambassador withdrawal requests. */
export default function AmbassadorPayouts() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [filter, setFilter] = useState("pending");

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["admin-ambassador-payouts", filter],
    queryFn: async () => {
      let q = supabase
        .from("ambassador_payout_requests" as any)
        .select("id, user_id, bank_name, account_number, account_name, amount, status, admin_notes, created_at, reviewed_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .limit(200);
      if (filter !== "all") q = q.eq("status", filter);
      const { data, error } = await q;
      if (error) throw error;
      const list = (data ?? []) as any[];
      const ids = Array.from(new Set(list.map((r) => r.user_id)));
      const { data: profiles } = ids.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", ids)
        : { data: [] as any[] };
      return list.map((r) => ({ ...r, profile: (profiles ?? []).find((p: any) => p.user_id === r.user_id) ?? null }));
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("ambassador_payout_requests" as any)
        .update({ status, reviewed_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(`Request marked ${v.status}.`);
      qc.invalidateQueries({ queryKey: ["admin-ambassador-payouts"] });
    },
    onError: () => toast.error("The request could not be updated."),
  });

  return (
    <div className="space-y-4">
      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList className="flex-wrap h-auto">
          {["pending", "approved", "paid", "rejected", "all"].map((s) => (
            <TabsTrigger key={s} value={s} className="capitalize">{s}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading && <p className="text-sm text-muted-foreground">Loading requests…</p>}
      {!isLoading && rows.length === 0 && <p className="text-sm text-muted-foreground py-8 text-center">No {filter === "all" ? "" : filter} payout requests.</p>}

      <ul className="space-y-3">
        {rows.map((r: any) => (
          <li key={r.id} className="rounded-xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{`${r.profile?.first_name ?? ""} ${r.profile?.last_name ?? ""}`.trim() || "Ambassador"}</p>
                <p className="text-xs text-muted-foreground truncate">{r.profile?.email}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold">{naira(r.amount)}</p>
                <Badge variant="secondary" className="capitalize">{r.status}</Badge>
              </div>
            </div>
            <dl className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
              <div><dt className="text-xs text-muted-foreground">Bank</dt><dd>{r.bank_name}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Account number</dt><dd className="font-mono">{r.account_number}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Account name</dt><dd>{r.account_name}</dd></div>
            </dl>
            <p className="mt-2 text-xs text-muted-foreground">Requested {new Date(r.created_at).toLocaleString()}</p>
            {NEXT[r.status] && r.user_id === user?.id && (
              <p className="mt-3 text-xs text-muted-foreground">
                This is your own request. Another admin has to review it.
              </p>
            )}
            {NEXT[r.status] && r.user_id !== user?.id && (
              <div className="mt-3 flex flex-wrap gap-2">
                {NEXT[r.status].map((a) => (
                  <Button key={a.status} size="sm" variant={a.variant ?? "default"} disabled={update.isPending} onClick={() => update.mutate({ id: r.id, status: a.status })}>
                    {a.label}
                  </Button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
