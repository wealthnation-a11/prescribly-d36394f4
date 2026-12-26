import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useUserRole } from '@/hooks/useUserRole';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { 
  Activity,
  Stethoscope, 
  Pill, 
  Calendar,
  FileText,
  Users,
  Brain,
  CheckCircle,
  Clock,
  AlertCircle
} from 'lucide-react';

interface ActivityItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  status?: string;
  icon?: React.ReactNode;
}

const EnhancedRecentActivity = () => {
  const { user } = useAuth();
  const { isDoctor } = useUserRole();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(isDoctor ? 'appointments' : 'diagnostics');

  // Fetch Health Diagnostics for patients
  const { data: diagnostics = [], isLoading: diagnosticsLoading } = useQuery({
    queryKey: ['patient-diagnostics', user?.id],
    queryFn: async () => {
      if (!user?.id || isDoctor) return [];
      
      const activities: ActivityItem[] = [];
      
      // Query user_history for diagnosis activities
      const { data: historyData } = await supabase
        .from('user_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      // Query user_diagnosis_history for detailed diagnosis records
      const { data: diagnosisHistoryData } = await supabase
        .from('user_diagnosis_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      // Query chat_sessions for AI diagnostic activities
      const { data: chatData } = await supabase
        .from('chat_sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      const { data: assessmentData } = await supabase
        .from('user_assessments')
        .select('id, assessment_type, score, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      // Only request the safe summary fields here; paid interpretation details remain behind get_scan_report.
      const { data: scanData } = await supabase
        .from('medical_result_scans')
        .select('id, file_name, status, summary_teaser, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);
      
      // Add user_history data
      if (historyData) {
        activities.push(...historyData.map(item => {
          const meta = (item.metadata || {}) as any;
          const conditions = Array.isArray(meta?.suggested_conditions) ? meta.suggested_conditions : [];
          return {
            id: item.id,
            title: 'Health Diagnostic Completed',
            description: conditions.length > 0
              ? `AI diagnosis: ${conditions[0]?.condition || 'Condition analyzed'}`
              : meta?.input_text || item.description || 'Health diagnostic session completed',
            timestamp: item.created_at,
            status: 'completed',
            icon: <Brain className="h-4 w-4 text-purple-600" />
          };
        }));
      }

      // Add user_diagnosis_history data
      if (diagnosisHistoryData) {
        activities.push(...diagnosisHistoryData.map(item => ({
          id: item.id,
          title: 'AI Diagnosis Completed',
          description: item.diagnosis 
            ? `Diagnosis: ${typeof item.diagnosis === 'string' ? item.diagnosis : JSON.stringify(item.diagnosis).substring(0, 50)}`
            : (Array.isArray(item.symptoms) ? item.symptoms.join(', ') : item.symptoms) || 'Health assessment completed',
          timestamp: item.created_at,
          status: 'completed',
          icon: <Brain className="h-4 w-4 text-purple-600" />
        })));
      }

      // Add chat session data
      if (chatData) {
        activities.push(...chatData.map(item => {
          const meta = (item.metadata || {}) as any;
          return {
            id: item.id,
            title: 'AI Health Chat Session',
            description: meta?.confidence_score 
              ? `Interactive diagnosis with confidence: ${(meta.confidence_score * 100).toFixed(1)}%`
              : 'AI-powered health consultation',
            timestamp: item.created_at,
            status: meta?.status || 'completed',
            icon: <Brain className="h-4 w-4 text-purple-600" />
          };
        }));
      }

      if (assessmentData) {
        activities.push(...assessmentData.map(item => {
          const label = (item.assessment_type || 'symptom check').replace(/[_-]/g, ' ');
          return {
            id: item.id,
            title: 'Symptom Assessment',
            description: item.score !== null && item.score !== undefined
              ? `${label.charAt(0).toUpperCase()}${label.slice(1)} completed • Score ${item.score}`
              : `${label.charAt(0).toUpperCase()}${label.slice(1)} completed`,
            timestamp: item.created_at,
            status: 'completed',
            icon: <Stethoscope className="h-4 w-4 text-primary" />
          };
        }));
      }

      if (scanData) {
        activities.push(...scanData.map(item => ({
          id: item.id,
          title: item.status === 'paid' ? 'Lab Result Interpreted' : 'Lab Result Submitted',
          description: item.summary_teaser || item.file_name || 'Lab result submitted for interpretation',
          timestamp: item.created_at,
          status: item.status === 'paid' ? 'completed' : item.status || 'pending',
          icon: <FileText className="h-4 w-4 text-blue-600" />
        })));
      }

      // Sort by timestamp, remove duplicates, and limit to 10
      const uniqueActivities = activities
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .filter((activity, index, self) => 
          index === self.findIndex(a => a.id === activity.id)
        )
        .slice(0, 10);

      return uniqueActivities;
    },
    enabled: !!user?.id && !isDoctor,
    refetchInterval: 30000, // Refetch every 30 seconds for real-time updates
  });

  // Fetch Prescriptions for patients
  const { data: prescriptions = [], isLoading: prescriptionsLoading } = useQuery({
    queryKey: ['patient-prescriptions', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      if (!isDoctor) {
        const { data, error } = await supabase
          .from('prescriptions')
          .select('id, medication, dosage, frequency, duration, status, created_at')
          .eq('patient_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10);

        if (error) {
          console.error('Error fetching patient prescriptions:', error);
          return [];
        }

        return (data || []).map(item => ({
          id: item.id,
          title: item.medication || 'Prescription Received',
          description: [item.dosage, item.frequency, item.duration].filter(Boolean).join(' • ') || 'Doctor-issued prescription',
          timestamp: item.created_at,
          status: item.status || 'active',
          icon: <Pill className="h-4 w-4 text-green-600" />
        }));
      }
      
      const column = isDoctor ? 'doctor_id' : 'patient_id';
      
      // Try patient_prescriptions table first
      const { data: patientPrescData, error: patientPrescError } = await supabase
        .from('patient_prescriptions')
        .select('*')
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!patientPrescError && patientPrescData?.length > 0) {
        return patientPrescData.map(item => ({
          id: item.id,
          title: 'Prescription Received',
          description: item.drug_name || 'Medical prescription generated',
          timestamp: item.created_at,
          status: item.status || 'active',
          icon: <Pill className="h-4 w-4 text-green-600" />
        }));
      }

      // Fallback to prescriptions_v2 table
      const { data, error } = await supabase
        .from('prescriptions_v2')
        .select('*')
        .eq(column, user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      
      if (error) {
        console.error('Error fetching prescriptions:', error);
        return [];
      }
      
      return (data || []).map(item => ({
        id: item.id,
        title: isDoctor ? 'Prescription Written' : 'Prescription Received',
        description: item.diagnosis || 'Medical prescription',
        timestamp: item.created_at,
        status: item.status || 'active',
        icon: <Pill className="h-4 w-4 text-green-600" />
      }));
    },
    enabled: !!user?.id,
  });

  // Fetch Appointments
  const { data: appointments = [], isLoading: appointmentsLoading } = useQuery({
    queryKey: ['user-appointments', user?.id, isDoctor],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const column = isDoctor ? 'doctor_id' : 'patient_id';
      const otherColumn = isDoctor ? 'patient_id' : 'doctor_id';
      
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq(column, user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      
      if (error) {
        console.error('Error fetching appointments:', error);
        return [];
      }

      // Get profiles for the other person in each appointment
      const appointmentsWithProfiles = await Promise.all(
        (data || []).map(async (item) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('first_name, last_name')
            .eq('user_id', item[otherColumn])
            .maybeSingle();

          const otherPersonName = profile
            ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
            : isDoctor ? 'Patient' : 'Doctor';
            
          const dateStr = item.scheduled_date 
            ? format(new Date(item.scheduled_date + 'T00:00:00'), 'MMM dd, yyyy')
            : 'Date TBD';
          return {
            id: item.id,
            title: isDoctor ? 'Appointment Scheduled' : 'Appointment Booked',
            description: `${item.notes || 'Consultation'}: ${dateStr}${item.scheduled_time ? ` at ${item.scheduled_time}` : ''}${otherPersonName !== 'Patient' && otherPersonName !== 'Doctor' ? ` with ${otherPersonName}` : ''}`,
            timestamp: item.created_at,
            status: item.status,
            icon: <Calendar className="h-4 w-4 text-blue-600" />
          };
        })
      );

      if (isDoctor) return appointmentsWithProfiles;

      const { data: sessionData, error: sessionError } = await supabase
        .from('consultation_sessions')
        .select('id, doctor_id, status, mode, consult_type, created_at, updated_at')
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (sessionError) {
        console.error('Error fetching patient consultation sessions:', sessionError);
      }

      const sessionsWithProfiles = await Promise.all(
        (sessionData || []).map(async (item) => {
          const { data: profile } = item.doctor_id
            ? await supabase
                .from('profiles')
                .select('first_name, last_name')
                .eq('user_id', item.doctor_id)
                .maybeSingle()
            : { data: null };
          const doctorName = profile
            ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
            : '';
          const mode = item.mode || item.consult_type || 'Consultation';
          return {
            id: item.id,
            title: 'Doctor Consultation',
            description: `${mode.charAt(0).toUpperCase()}${mode.slice(1)}${doctorName ? ` with Dr. ${doctorName}` : ' consultation'}`,
            timestamp: item.updated_at || item.created_at,
            status: item.status,
            icon: <Stethoscope className="h-4 w-4 text-primary" />
          };
        })
      );

      return [...appointmentsWithProfiles, ...sessionsWithProfiles]
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 10);
    },
    enabled: !!user?.id,
    refetchInterval: 30000, // Refetch every 30 seconds for real-time updates
  });

  // Fetch Doctor-specific data
  const { data: patientConsultations = [], isLoading: consultationsLoading } = useQuery({
    queryKey: ['doctor-consultations', user?.id],
    queryFn: async () => {
      if (!user?.id || !isDoctor) return [];
      
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('doctor_id', user.id)
        .eq('status', 'completed')
        .order('updated_at', { ascending: false })
        .limit(10);
      
      if (error) {
        console.error('Error fetching consultations:', error);
        return [];
      }

      // Get patient profiles for completed consultations
      const consultationsWithProfiles = await Promise.all(
        (data || []).map(async (item) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('first_name, last_name')
            .eq('user_id', item.patient_id)
            .maybeSingle();

          const patientName = profile
            ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
            : 'Patient';
            
          return {
            id: item.id,
            title: 'Patient Consultation',
            description: `Consultation with ${patientName} completed`,
            timestamp: item.updated_at,
            status: 'completed',
            icon: <Users className="h-4 w-4 text-teal-600" />
          };
        })
      );

      return consultationsWithProfiles;
    },
    enabled: !!user?.id && isDoctor,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  useEffect(() => {
    if (!user?.id || isDoctor) return;

    const channel = supabase
      .channel(`patient-recent-activity-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_history', filter: `user_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['patient-diagnostics', user.id] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_diagnosis_history', filter: `user_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['patient-diagnostics', user.id] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_assessments', filter: `user_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['patient-diagnostics', user.id] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'medical_result_scans', filter: `user_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['patient-diagnostics', user.id] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_sessions', filter: `user_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['patient-diagnostics', user.id] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prescriptions', filter: `patient_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['patient-prescriptions', user.id] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments', filter: `patient_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['user-appointments', user.id, false] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'consultation_sessions', filter: `patient_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['user-appointments', user.id, false] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isDoctor, queryClient, user?.id]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'approved':
        return 'bg-blue-100 text-blue-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-3 w-3" />;
      case 'approved':
        return <CheckCircle className="h-3 w-3" />;
      case 'pending':
        return <Clock className="h-3 w-3" />;
      case 'cancelled':
        return <AlertCircle className="h-3 w-3" />;
      default:
        return <Activity className="h-3 w-3" />;
    }
  };

  const ActivityList = ({ items, isLoading }: { items: ActivityItem[], isLoading: boolean }) => {
    if (isLoading) {
      return (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-start space-x-3 p-3">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="space-y-2 flex-1">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (items.length === 0) {
      return (
        <div className="text-center py-8">
          <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No recent activity</p>
        </div>
      );
    }

    return (
      <ScrollArea className="h-64">
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-start space-x-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="flex-shrink-0 p-2 rounded-full bg-muted">
                {item.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium text-foreground">
                    {item.title}
                  </p>
                  {item.status && (
                    <Badge className={`${getStatusColor(item.status)} text-xs flex items-center gap-1`}>
                      {getStatusIcon(item.status)}
                      {item.status}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-1">
                  {item.description}
                </p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(item.timestamp), 'MMM dd, yyyy • h:mm a')}
                </p>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    );
  };

  const patientTabs = [
    {
      value: 'diagnostics',
      label: 'Health Diagnostics',
      icon: <Stethoscope className="h-4 w-4" />,
      count: diagnostics.length,
      content: <ActivityList items={diagnostics} isLoading={diagnosticsLoading} />
    },
    {
      value: 'prescriptions',
      label: 'Prescriptions',
      icon: <Pill className="h-4 w-4" />,
      count: prescriptions.length,
      content: <ActivityList items={prescriptions} isLoading={prescriptionsLoading} />
    },
    {
      value: 'appointments',
      label: 'Appointments',
      icon: <Calendar className="h-4 w-4" />,
      count: appointments.length,
      content: <ActivityList items={appointments} isLoading={appointmentsLoading} />
    }
  ];

  const doctorTabs = [
    {
      value: 'appointments',
      label: 'Appointments',
      icon: <Calendar className="h-4 w-4" />,
      count: appointments.length,
      content: <ActivityList items={appointments} isLoading={appointmentsLoading} />
    },
    {
      value: 'prescriptions',
      label: 'Prescriptions Written',
      icon: <FileText className="h-4 w-4" />,
      count: prescriptions.length,
      content: <ActivityList items={prescriptions} isLoading={prescriptionsLoading} />
    },
    {
      value: 'consultations',
      label: 'Patient Consultations',
      icon: <Users className="h-4 w-4" />,
      count: patientConsultations.length,
      content: <ActivityList items={patientConsultations} isLoading={consultationsLoading} />
    }
  ];

  const tabs = isDoctor ? doctorTabs : patientTabs;

  return (
    <Card className="h-[500px] flex flex-col">
      <CardHeader className="flex-shrink-0">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden p-0">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
          <TabsList className="grid w-full grid-cols-3 mx-6 mb-4">
            {tabs.map((tab) => (
              <TabsTrigger 
                key={tab.value} 
                value={tab.value}
                className="flex items-center gap-2 text-xs font-medium"
              >
                {tab.icon}
                <span className="hidden sm:inline">{tab.label}</span>
                <Badge variant="secondary" className="text-xs">
                  {tab.count}
                </Badge>
              </TabsTrigger>
            ))}
          </TabsList>
          
          <div className="flex-1 overflow-hidden px-6 pb-6">
            {tabs.map((tab) => (
              <TabsContent 
                key={tab.value} 
                value={tab.value} 
                className="h-full mt-0 data-[state=active]:flex data-[state=active]:flex-col"
              >
                {tab.content}
              </TabsContent>
            ))}
          </div>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default EnhancedRecentActivity;