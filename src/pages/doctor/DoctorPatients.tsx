import { useState, useEffect, useMemo } from "react";
import { useDoctorPatients } from "@/hooks/useDoctorPatients";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Users, Search, UserCheck, Calendar, FileText, Phone, Mail } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { DoctorLayout } from "@/components/DoctorLayout";

interface Patient {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  gender?: string;
  date_of_birth?: string;
  avatar_url?: string;
  total_appointments: number;
  last_appointment: string;
}

export const DoctorPatients = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  // Patients from both live consultations and appointments, in any status.
  const { data: directory = [], isLoading: loading, isError } = useDoctorPatients();

  useEffect(() => {
    if (isError) toast.error('Failed to load patients');
  }, [isError]);

  const patients: Patient[] = useMemo(
    () =>
      directory.map((d) => ({
        user_id: d.patient_id,
        first_name: d.first_name || "Patient",
        last_name: d.last_name,
        email: d.email ?? "",
        phone: d.phone ?? undefined,
        gender: d.gender ?? undefined,
        date_of_birth: d.date_of_birth ?? undefined,
        avatar_url: d.avatar_url ?? undefined,
        total_appointments: d.visits,
        last_appointment: d.last_seen,
      })),
    [directory],
  );

  const filteredPatients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) => `${p.first_name} ${p.last_name}`.toLowerCase().includes(q) || p.email.toLowerCase().includes(q),
    );
  }, [searchTerm, patients]);

  const calculateAge = (dateOfBirth: string) => {
    if (!dateOfBirth) return null;
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const handleManagePatient = (patientId: string) => {
    navigate(`/doctor/patients/${patientId}`);
  };

  if (loading) {
    return (
      <DoctorLayout title="My Patients" subtitle="Manage your patient records and medical histories">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="animate-pulse bg-white shadow-sm rounded-xl border border-gray-200">
              <CardContent className="p-6">
                <div className="h-20 bg-gray-200 rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </DoctorLayout>
    );
  }

  return (
    <DoctorLayout title="My Patients" subtitle="Manage your patient records and medical histories">
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-white shadow-sm rounded-xl border border-gray-200 hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg text-teal-600">
                <Users className="w-5 h-5" />
                Total Patients
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-slate-900">{patients.length}</p>
              <p className="text-sm text-slate-600">registered</p>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-sm rounded-xl border border-gray-200 hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg text-green-600">
                <UserCheck className="w-5 h-5" />
                Active Cases
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-slate-900">{patients.filter(p => {
                const lastAppointment = new Date(p.last_appointment);
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                return lastAppointment > thirtyDaysAgo;
              }).length}</p>
              <p className="text-sm text-slate-600">recent patients</p>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-sm rounded-xl border border-gray-200 hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg text-orange-600">
                <Calendar className="w-5 h-5" />
                Total Visits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-slate-900">
                {patients.reduce((sum, patient) => sum + patient.total_appointments, 0)}
              </p>
              <p className="text-sm text-slate-600">consultations and appointments</p>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
            <Input
              placeholder="Search patients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-white border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
            />
          </div>
        </div>

        {/* Patients Grid */}
        {filteredPatients.length === 0 ? (
          <Card className="bg-white shadow-sm rounded-xl border border-gray-200">
            <CardContent className="p-12 text-center">
              <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-slate-900 mb-2">
                {searchTerm ? "No patients found" : "You haven't treated any patients yet"}
              </h3>
              <p className="text-slate-600">
                {searchTerm 
                  ? "Try adjusting your search terms" 
                  : "Patients appear here as soon as they consult or book with you"
                }
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPatients.map((patient) => {
              const age = calculateAge(patient.date_of_birth || '');
              
              return (
                <Card key={patient.user_id} className="bg-white shadow-sm rounded-xl border border-gray-200 hover:shadow-md transition-all cursor-pointer group">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <Avatar className="w-12 h-12">
                        <AvatarImage src={patient.avatar_url} />
                        <AvatarFallback className="bg-teal-100 text-teal-600">
                          {patient.first_name?.[0]}{patient.last_name?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-slate-900 truncate">
                          {patient.first_name} {patient.last_name}
                        </h3>
                        
                        <div className="flex items-center gap-2 mt-1">
                          {age && (
                            <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-700">
                              {age} years
                            </Badge>
                          )}
                          {patient.gender && (
                            <Badge variant="outline" className="text-xs border-gray-300">
                              {patient.gender}
                            </Badge>
                          )}
                        </div>
                        
                        <div className="space-y-1 mt-3">
                          <div className="flex items-center gap-2 text-sm text-slate-600">
                            <Mail className="w-3 h-3" />
                            <span className="truncate">{patient.email}</span>
                          </div>
                          {patient.phone && (
                            <div className="flex items-center gap-2 text-sm text-slate-600">
                              <Phone className="w-3 h-3" />
                              <span>{patient.phone}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2 text-sm text-slate-600">
                            <FileText className="w-3 h-3" />
                            <span>{patient.total_appointments} visit{patient.total_appointments !== 1 ? 's' : ''} · last {new Date(patient.last_appointment).toLocaleDateString()}</span>
                          </div>
                        </div>
                        
                        <Button 
                          size="sm" 
                          className="w-full mt-4 bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow-sm"
                          onClick={() => handleManagePatient(patient.user_id)}
                        >
                          View Records
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DoctorLayout>
  );
};

export default DoctorPatients;