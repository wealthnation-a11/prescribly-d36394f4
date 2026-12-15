import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Appointment {
  id: string;
  patient_name: string;
  doctor_name: string;
  scheduled_time: string;
  status: string;
  consultation_fee: number;
  notes: string;
}

const AppointmentManagement = () => {
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-appointments", status, page],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("admin-appointments", {
        body: { action: "list", status: status === "all" ? undefined : status, page, limit: 50 },
      });
      if (error) throw error;
      return data as { appointments: Appointment[]; totalPages: number };
    },
  });

  return (
    <Tabs value={status} onValueChange={value => { setStatus(value); setPage(1); }}>
      <TabsList>
        <TabsTrigger value="all">All</TabsTrigger>
        <TabsTrigger value="pending">Pending</TabsTrigger>
        <TabsTrigger value="approved">Approved</TabsTrigger>
        <TabsTrigger value="completed">Completed</TabsTrigger>
      </TabsList>
      <TabsContent value={status}>
        {isLoading ? <p>Loading appointments...</p> : isError ? <p role="alert">Could not load appointments. Please try again.</p> : (
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Patient</TableHead><TableHead>Doctor</TableHead><TableHead>Scheduled Time</TableHead>
                <TableHead>Status</TableHead><TableHead>Fee</TableHead><TableHead>Notes</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {!data?.appointments.length && <TableRow><TableCell colSpan={6}>No appointments found.</TableCell></TableRow>}
                {data?.appointments.map(apt => (
                  <TableRow key={apt.id}>
                    <TableCell>{apt.patient_name}</TableCell><TableCell>{apt.doctor_name}</TableCell>
                    <TableCell>{new Date(apt.scheduled_time).toLocaleString()}</TableCell>
                    <TableCell><Badge variant={apt.status === "cancelled" ? "destructive" : apt.status === "pending" ? "secondary" : "default"}>{apt.status}</Badge></TableCell>
                    <TableCell>₦{Number(apt.consultation_fee || 0).toLocaleString()}</TableCell>
                    <TableCell className="max-w-xs truncate">{apt.notes || "N/A"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between gap-2">
          <Button variant="outline" disabled={isLoading || page <= 1} onClick={() => setPage(p => p - 1)}>Previous appointments</Button>
          <span>Page {page} of {Math.max(1, data?.totalPages ?? 1)}</span>
          <Button variant="outline" disabled={isLoading || page >= (data?.totalPages ?? 1)} onClick={() => setPage(p => p + 1)}>Next appointments</Button>
        </div>
      </TabsContent>
    </Tabs>
  );
};
export default AppointmentManagement;
