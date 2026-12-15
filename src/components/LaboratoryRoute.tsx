import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLaboratoryAccount } from "@/hooks/useLaboratoryAccount";

export function LaboratoryRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { laboratory, isLoading } = useLaboratoryAccount();

  if (loading || (user && isLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user || !laboratory) return <Navigate to="/laboratory-portal" replace />;

  return <>{children}</>;
}
