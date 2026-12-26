import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { FacilityLayout } from "@/components/FacilityLayout";
import { useFacilityStaff } from "@/hooks/useFacilityStaff";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { usePageSEO } from "@/hooks/usePageSEO";

const FacilityVisitHistory = () => {
  const { facilityId } = useFacilityStaff();
  const [params, setParams] = useSearchParams();
  const page = Math.max(0, Number(params.get("page")) || 0);

  usePageSEO({
    title: "Visit History | Facility Portal",
    description: "View all patient visit registrations",
  });

  const { data: codes, isLoading, isError } = useQuery({
    queryKey: ["facility-visit-history", facilityId, page],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_facility_visits', { p_facility: facilityId!, p_offset: page * 25, p_limit: 25 });
      if (error) throw error;
      return data || [];
    },
    enabled: !!facilityId,
  });

  const getStatusBadge = (status: string) => {
    if (status === "used") return <Badge variant="secondary">Confirmed</Badge>;
    if (status === "expired") return <Badge variant="destructive">Expired</Badge>;
    return <Badge>Active</Badge>;
  };

  return (
    <FacilityLayout>
      <div className="container mx-auto p-4 lg:p-6 max-w-6xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Visit History</h1>
          <p className="text-muted-foreground text-sm mt-1">
            All patient registration codes for your facility
          </p>
        </div>

        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-lg">Registration Codes</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : isError ? (<p className="text-destructive">Visit history could not load. Please try again.</p>) : !codes?.length ? (
              <p className="text-center text-muted-foreground py-8">No registration codes found</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Patient</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Verified</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {codes.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono font-bold tracking-wider">
                          {item.code}
                        </TableCell>
                        <TableCell>{item.patient_name}</TableCell>
                        <TableCell>{getStatusBadge(item.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {format(new Date(item.created_at), "PP")}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {item.verified_at ? format(new Date(item.verified_at), "PPp") : "N/A"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            <div className="flex justify-between mt-4"><Button variant="outline" disabled={!page} onClick={() => setParams(p => {p.set('page', String(page-1));return p;})}>Previous visits</Button><Button variant="outline" disabled={(codes?.length || 0) < 25} onClick={() => setParams(p => {p.set('page', String(page+1));return p;})}>Next visits</Button></div>
          </CardContent>
        </Card>
      </div>
    </FacilityLayout>
  );
};

export default FacilityVisitHistory;
