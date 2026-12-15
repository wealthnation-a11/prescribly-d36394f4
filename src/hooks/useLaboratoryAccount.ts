import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function useLaboratoryAccount() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ["my-laboratory", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("laboratories")
        .select("*")
        .eq("owner_user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  return {
    laboratory: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    isApproved: query.data?.status === "approved" && !!query.data?.is_active,
  };
}
