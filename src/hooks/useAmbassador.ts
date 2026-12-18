import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface AmbassadorSummary {
  enrolled: boolean;
  referral_code?: string;
  status?: string;
  referred_patients?: number;
  completed_patients?: number;
  completed_consultations?: number;
  total_earned?: number;
  available_balance?: number;
  history?: { name: string; joined_at: string; consultations: number; earned: number; last_consultation_at: string | null }[];
}

export function useAmbassadorSummary() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["ambassador-summary", user?.id],
    enabled: !!user?.id,
    refetchInterval: 30000,
    queryFn: async (): Promise<AmbassadorSummary> => {
      const { data, error } = await supabase.rpc("get_ambassador_summary" as any);
      if (error) throw error;
      return (data ?? { enrolled: false }) as unknown as AmbassadorSummary;
    },
  });
}

export function useJoinAmbassador() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("join_ambassador_program" as any);
      if (error) throw error;
      // The recipient comes from the session; failure leaves the durable queue for the timer.
      void supabase.functions.invoke('send-onboarding-welcome', { body: {} });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ambassador-summary"] }),
  });
}

export function useAmbassadorPayouts() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["ambassador-payouts", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ambassador_payout_requests" as any)
        .select("id, bank_name, account_number, account_name, amount, status, admin_notes, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
}

export function useRequestPayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { bank_name: string; account_number: string; account_name: string; amount: number }) => {
      const { error } = await supabase.rpc("request_ambassador_payout" as any, {
        _bank_name: v.bank_name, _account_number: v.account_number, _account_name: v.account_name, _amount: v.amount,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ambassador-summary"] });
      qc.invalidateQueries({ queryKey: ["ambassador-payouts"] });
    },
  });
}
