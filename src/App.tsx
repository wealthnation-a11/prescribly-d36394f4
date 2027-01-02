import AutomationSetup from '@/components/patient/AutomationSetup';
import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { SubscriptionGuard } from "./components/SubscriptionGuard";
import { FacilityRoute } from "./components/FacilityRoute";
import { PharmacyRoute } from "./components/PharmacyRoute";
import { LogisticsRoute } from "./components/LogisticsRoute";
import { LaboratoryRoute } from "./components/LaboratoryRoute";
import { RealtimeNotifications } from "./components/RealtimeNotifications";
import AIChatBubble from "./components/AIChatBubble";
import BroadcastPopup from "./components/BroadcastPopup";
import PatientAppLayout from "./components/patient/PatientAppLayout";
import PatientIntro from "./components/patient/PatientIntro";

// Eagerly load the landing page for fast first paint
import Index from "./pages/Index";

// Lazy-loaded pages
const NotFound = lazy(() => import("./pages/NotFound"));
const ReferralLanding = lazy(() => import("./pages/ReferralLanding"));
const Support = lazy(() => import("./pages/Support"));
const Login = lazy(() => import("./pages/Login").then(m => ({ default: m.Login })));
const Register = lazy(() => import("./pages/Register").then(m => ({ default: m.Register })));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword").then(m => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import("./pages/ResetPassword").then(m => ({ default: m.ResetPassword })));
const DoctorLogin = lazy(() => import("./pages/DoctorLogin").then(m => ({ default: m.DoctorLogin })));
const DoctorRegister = lazy(() => import("./pages/DoctorRegister").then(m => ({ default: m.DoctorRegister })));
const UserInfoConfirmation = lazy(() => import("./pages/UserInfoConfirmation").then(m => ({ default: m.UserInfoConfirmation })));
const DoctorInfoConfirmation = lazy(() => import("./pages/DoctorInfoConfirmation").then(m => ({ default: m.DoctorInfoConfirmation })));
const DoctorPendingApproval = lazy(() => import("./pages/DoctorPendingApproval").then(m => ({ default: m.DoctorPendingApproval })));
const DoctorAppointments = lazy(() => import("./pages/doctor/DoctorAppointments"));
const DoctorPatients = lazy(() => import("./pages/doctor/DoctorPatients"));
const DoctorPrescriptions = lazy(() => import("./pages/doctor/DoctorPrescriptions"));
const PendingPrescriptionReview = lazy(() => import("./components/doctor/PendingPrescriptionReview"));
const DoctorMessages = lazy(() => import("./pages/doctor/DoctorMessages"));
const DoctorProfile = lazy(() => import("./pages/doctor/DoctorProfile"));
const DoctorAvailability = lazy(() => import("./pages/doctor/DoctorAvailability"));
const DoctorEarnings = lazy(() => import("./pages/doctor/DoctorEarnings"));
const DoctorConsultations = lazy(() => import("./pages/doctor/DoctorConsultations"));
const DoctorHomeVisits = lazy(() => import("./pages/doctor/DoctorHomeVisits"));
const PatientDetails = lazy(() => import("./pages/doctor/PatientDetails"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const CareTrackSettings = lazy(() => import("./pages/admin/CareTrackSettings"));
const HealthPassport = lazy(() => import("./pages/HealthPassport"));
const CareTrack = lazy(() => import("./pages/CareTrack"));
const Sosa = lazy(() => import("./pages/Sosa"));
const PatientMe = lazy(() => import("./pages/PatientMe"));
const PatientServices = lazy(() => import("./pages/PatientServices"));
const UserDashboard = lazy(() => import("./pages/UserDashboard"));
const DoctorDashboard = lazy(() => import("./pages/DoctorDashboard"));
const Prescription = lazy(() => import("./pages/Prescription"));
const ConsultationFlow = lazy(() => import("./pages/consultation/ConsultationFlow"));
const LiveConsultation = lazy(() => import("./pages/consultation/LiveConsultation"));
const PrescriptionResult = lazy(() => import("./pages/consultation/PrescriptionResult"));
const PharmacyList = lazy(() => import("./pages/consultation/PharmacyList"));
const PharmacyOrder = lazy(() => import("./pages/consultation/PharmacyOrder"));
const LabOrders = lazy(() => import("./pages/consultation/LabOrders"));
const ConsultationRecord = lazy(() => import("./pages/consultation/ConsultationRecord"));
const AIHealthCompanion = lazy(() => import("./pages/AIHealthCompanion"));
const HealthDiagnostic = lazy(() => import("./pages/HealthDiagnostic"));
const HealthChallenges = lazy(() => import("./pages/HealthChallenges"));
const HydrationChallenge = lazy(() => import("./pages/HydrationChallenge"));
const StepsChallenge = lazy(() => import("./pages/StepsChallenge"));
const SleepChallenge = lazy(() => import("./pages/SleepChallenge"));
const MindfulnessChallenge = lazy(() => import("./pages/MindfulnessChallenge"));
const MedicationChallenge = lazy(() => import("./pages/MedicationChallenge"));
const MedicationAdherenceHistory = lazy(() => import("./pages/MedicationAdherenceHistory"));
const EODSummary = lazy(() => import("./pages/EODSummary"));
const NotificationAlarmSettings = lazy(() => import("./pages/NotificationAlarmSettings"));
const WomensHealth = lazy(() => import("./pages/WomensHealth"));
const GamificationProfile = lazy(() => import("./pages/GamificationProfile"));
const HealthTrendsDashboard = lazy(() => import("./pages/HealthTrendsDashboard"));
const MyPrescriptions = lazy(() => import("./pages/MyPrescriptions"));
const Subscription = lazy(() => import("./pages/Subscription"));
const PaymentCallback = lazy(() => import("./pages/PaymentCallback"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const BookAppointment = lazy(() => import("./pages/BookAppointment"));
const BookingModeSelector = lazy(() => import("./pages/BookingModeSelector"));
const HomeVisit = lazy(() => import("./pages/booking/HomeVisit"));
const FacilityVisit = lazy(() => import("./pages/booking/FacilityVisit"));
const Chat = lazy(() => import("./pages/Chat"));
const About = lazy(() => import("./pages/About"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const Press = lazy(() => import("./pages/Press"));
const Careers = lazy(() => import("./pages/Careers"));
const JobApplication = lazy(() => import("./pages/JobApplication"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Cookies = lazy(() => import("./pages/Cookies"));
const HipaaCompliance = lazy(() => import("./pages/HipaaCompliance"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const InstallPWA = lazy(() => import("./pages/InstallPWA"));
const NotificationHistory = lazy(() => import("./pages/NotificationHistory"));

const HerbalMedicine = lazy(() => import("./pages/HerbalMedicine"));
const BrowseRemedies = lazy(() => import("./pages/herbal/BrowseRemedies"));
const BrowseArticles = lazy(() => import("./pages/herbal/BrowseArticles"));
const FindPractitioners = lazy(() => import("./pages/herbal/FindPractitioners"));
const HerbalPractitionerDashboard = lazy(() => import("./pages/herbal/HerbalPractitionerDashboard"));
const HerbalRemedies = lazy(() => import("./pages/herbal/HerbalRemedies"));
const HerbalArticles = lazy(() => import("./pages/herbal/HerbalArticles"));
const UserHerbalConsultations = lazy(() => import("./pages/herbal/UserHerbalConsultations"));
const HerbalConsultations = lazy(() => import("./pages/herbal/HerbalConsultations"));
const HerbalMessages = lazy(() => import("./pages/herbal/HerbalMessages"));
const HerbalProfile = lazy(() => import("./pages/herbal/HerbalProfile"));
const HerbalEarnings = lazy(() => import("./pages/herbal/HerbalEarnings"));
const ShoppingCartPage = lazy(() => import("./pages/herbal/ShoppingCartPage"));
const CheckoutPage = lazy(() => import("./pages/herbal/CheckoutPage"));
const MyOrders = lazy(() => import("./pages/herbal/MyOrders"));
const PatientHerbalMessages = lazy(() => import("./pages/herbal/PatientHerbalMessages"));
const HerbalPractitionerLogin = lazy(() => import("./pages/HerbalPractitionerLogin"));
const HerbalPractitionerRegister = lazy(() => import("./pages/HerbalPractitionerRegister"));
const VerifyCode = lazy(() => import("./pages/VerifyCode"));
const HospitalPortal = lazy(() => import("./pages/HospitalPortal"));
import { ReferralCapture } from "./components/ReferralCapture";
const AmbassadorDashboard = lazy(() => import("./pages/AmbassadorDashboard"));
const LabHub = lazy(() => import("./pages/LabHub"));
const PharmacyPortal = lazy(() => import("./pages/pharmacy/PharmacyPortal"));
const PharmacyDashboard = lazy(() => import("./pages/pharmacy/PharmacyDashboard"));
const LogisticsPortal = lazy(() => import("./pages/logistics/LogisticsPortal"));
const LogisticsDashboard = lazy(() => import("./pages/logistics/LogisticsDashboard"));
const LaboratoryPortal = lazy(() => import("./pages/laboratory/LaboratoryPortal"));
const LaboratoryDashboard = lazy(() => import("./pages/laboratory/LaboratoryDashboard"));
const ScanResults = lazy(() => import("./pages/scan/ScanResults"));
const ScanResultDetail = lazy(() => import("./pages/scan/ScanResultDetail"));
const FacilityDashboard = lazy(() => import("./pages/facility/FacilityDashboard"));
const FacilityCodeVerification = lazy(() => import("./pages/facility/FacilityCodeVerification"));
const FacilityVisitHistory = lazy(() => import("./pages/facility/FacilityVisitHistory"));
const FacilityPatientRecords = lazy(() => import("./pages/facility/FacilityPatientRecords"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Shared loading fallback
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="text-center space-y-4">
      <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent mx-auto" />
      <p className="text-muted-foreground text-sm">Loading...</p>
    </div>
  </div>
);

// Wrapper for subscription-guarded patient routes
const PatientRoute = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute requirePatient>
    <SubscriptionGuard>{children}</SubscriptionGuard>
  </ProtectedRoute>
);

// Wrapper for approved doctor routes
const DoctorRoute = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute requireDoctor requireApprovedDoctor>
    {children}
  </ProtectedRoute>
);

// Wrapper for herbal practitioner routes
const HerbalRoute = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute requireHerbalPractitioner>
    {children}
  </ProtectedRoute>
);

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <I18nextProvider i18n={i18n}>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <PWAInstallPrompt />
              <OfflineIndicator />
              <BrowserRouter>
                {/* These show links, so they must sit inside the router. */}
                <RealtimeNotifications />
                <AIChatBubble />
                <BroadcastPopup />
                <ReferralCapture />
                <PatientIntro />
                <AutomationSetup />
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<Index />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/register-user-info-confirmation" element={<UserInfoConfirmation />} />
                    <Route path="/doctor-login" element={<DoctorLogin />} />
                    <Route path="/doctor-register" element={<DoctorRegister />} />
                    <Route path="/register-doctor-info-confirmation" element={<DoctorInfoConfirmation />} />
                    <Route path="/herbal-login" element={<HerbalPractitionerLogin />} />
                    <Route path="/herbal-register" element={<HerbalPractitionerRegister />} />
                    <Route path="/doctor-pending-approval" element={<DoctorPendingApproval />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/blog" element={<Blog />} />
                    <Route path="/blog/:slug" element={<BlogPost />} />
                    <Route path="/press" element={<Press />} />
                    <Route path="/careers" element={<Careers />} />
                    <Route path="/careers/apply/:position" element={<JobApplication />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/cookies" element={<Cookies />} />
                    <Route path="/hipaa-compliance" element={<HipaaCompliance />} />
                    <Route path="/payment-callback" element={<PaymentCallback />} />
                    <Route path="/install" element={<InstallPWA />} />
                    <Route path="/verify-code" element={<VerifyCode />} />
                    <Route path="/hospital" element={<HospitalPortal />} />
                    <Route path="/hospital-portal" element={<Navigate to="/hospital" replace />} />
                    <Route path="/pharmacy" element={<Navigate to="/pharmacy-portal" replace />} />
                    <Route path="/pharmacy-register" element={<Navigate to="/pharmacy-portal" replace />} />
                    <Route path="/facility-login" element={<Navigate to="/hospital" replace />} />

                    {/* Facility Staff Routes */}
                    <Route path="/pharmacy-portal" element={<PharmacyPortal />} />
                    <Route path="/logistics" element={<Navigate to="/logistics-portal" replace />} />
                    <Route path="/logistics-portal" element={<LogisticsPortal />} />
                    <Route path="/logistics-dashboard" element={<LogisticsRoute><LogisticsDashboard /></LogisticsRoute>} />
                    <Route path="/laboratory-portal" element={<LaboratoryPortal />} />
                    <Route path="/laboratory-dashboard" element={<LaboratoryRoute><LaboratoryDashboard /></LaboratoryRoute>} />
                    <Route path="/pharmacy-dashboard" element={<PharmacyRoute><PharmacyDashboard /></PharmacyRoute>} />
                    <Route path="/facility-dashboard" element={<FacilityRoute><FacilityDashboard /></FacilityRoute>} />
                    <Route path="/facility-dashboard/verify" element={<FacilityRoute><FacilityCodeVerification /></FacilityRoute>} />
                    <Route path="/facility-dashboard/visits" element={<FacilityRoute><FacilityVisitHistory /></FacilityRoute>} />
                    <Route path="/facility-dashboard/records" element={<FacilityRoute><FacilityPatientRecords /></FacilityRoute>} />

                    <Route element={<PatientAppLayout />}>
                    <Route path="/me" element={<ProtectedRoute requirePatient><PatientMe /></ProtectedRoute>} />
                    <Route path="/services" element={<ProtectedRoute requirePatient><PatientServices /></ProtectedRoute>} />
                    <Route path="/ambassador" element={<ProtectedRoute><AmbassadorDashboard /></ProtectedRoute>} />
                    <Route path="/lab" element={<PatientRoute><LabHub /></PatientRoute>} />
                    {/* Auth-only Routes */}
                    <Route path="/subscription" element={<ProtectedRoute><Subscription /></ProtectedRoute>} />
                    <Route path="/profile" element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />
                    <Route path="/notifications" element={<ProtectedRoute><NotificationHistory /></ProtectedRoute>} />
                    <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />

                    {/* Patient Routes */}
                    <Route path="/user-dashboard" element={<PatientRoute><UserDashboard /></PatientRoute>} />
                    <Route path="/ai-health-companion" element={<Navigate to="/sosa" replace />} />
                    <Route path="/sosa" element={<PatientRoute><Sosa /></PatientRoute>} />
                    <Route path="/health-passport" element={<PatientRoute><HealthPassport /></PatientRoute>} />
                    <Route path="/caretrack" element={<PatientRoute><CareTrack /></PatientRoute>} />
                    <Route path="/health-diagnostic" element={<PatientRoute><HealthDiagnostic /></PatientRoute>} />
                    <Route path="/health-challenges" element={<PatientRoute><HealthChallenges /></PatientRoute>} />
                    <Route path="/scan-results" element={<ProtectedRoute><ScanResults /></ProtectedRoute>} />
                    <Route path="/scan-results/:id" element={<ProtectedRoute><ScanResultDetail /></ProtectedRoute>} />
                    <Route path="/health-challenges/hydration" element={<PatientRoute><HydrationChallenge /></PatientRoute>} />
                    <Route path="/health-challenges/steps" element={<PatientRoute><StepsChallenge /></PatientRoute>} />
                    <Route path="/health-challenges/sleep" element={<PatientRoute><SleepChallenge /></PatientRoute>} />
                    <Route path="/health-challenges/mindfulness" element={<PatientRoute><MindfulnessChallenge /></PatientRoute>} />
                    <Route path="/health-challenges/medication" element={<PatientRoute><MedicationChallenge /></PatientRoute>} />
                    <Route path="/health-challenges/medication/history" element={<PatientRoute><MedicationAdherenceHistory /></PatientRoute>} />
                    <Route path="/eod-summary" element={<PatientRoute><EODSummary /></PatientRoute>} />
                    <Route path="/alarm-settings" element={<ProtectedRoute><NotificationAlarmSettings /></ProtectedRoute>} />
                    <Route path="/gamification-profile" element={<PatientRoute><GamificationProfile /></PatientRoute>} />
                    <Route path="/womens-health/*" element={<PatientRoute><WomensHealth /></PatientRoute>} />
                    <Route path="/health-trends" element={<PatientRoute><HealthTrendsDashboard /></PatientRoute>} />
                    <Route path="/chat" element={<PatientRoute><Chat /></PatientRoute>} />
                    <Route path="/book-appointment" element={<PatientRoute><BookingModeSelector /></PatientRoute>} />
                    <Route path="/book-appointment/chat" element={<Navigate to="/consultation" replace />} />
                    <Route path="/book-appointment/home-visit" element={<PatientRoute><HomeVisit /></PatientRoute>} />
                    <Route path="/book-appointment/facility" element={<PatientRoute><FacilityVisit /></PatientRoute>} />
                    <Route path="/prescription" element={<PatientRoute><Prescription /></PatientRoute>} />
                    <Route path="/my-prescriptions" element={<PatientRoute><MyPrescriptions /></PatientRoute>} />

                    {/* Consultation module (self-contained) */}
                    <Route path="/consultation" element={<PatientRoute><ConsultationFlow /></PatientRoute>} />
                    <Route path="/consultation/:sessionId/live" element={<ProtectedRoute><LiveConsultation /></ProtectedRoute>} />
                    <Route path="/consultation/prescription" element={<PatientRoute><PrescriptionResult /></PatientRoute>} />
                    <Route path="/consultation/labs" element={<PatientRoute><LabOrders /></PatientRoute>} />
                    <Route path="/consultation/record" element={<PatientRoute><ConsultationRecord /></PatientRoute>} />
                    <Route path="/prescriptions/pharmacies" element={<PatientRoute><PharmacyList /></PatientRoute>} />
                    <Route path="/prescriptions/orders/:orderId" element={<PatientRoute><PharmacyOrder /></PatientRoute>} />

                    
                    <Route path="/appointments" element={<Navigate to="/book-appointment" replace />} />
                    <Route path="/support" element={<ProtectedRoute requirePatient><Support /></ProtectedRoute>} />

                    </Route>
                    {/* Doctor Routes */}
                    <Route path="/doctor-dashboard" element={<ProtectedRoute requireDoctor requireApprovedDoctor><DoctorDashboard /></ProtectedRoute>} />
                    <Route path="/doctor/appointments" element={<DoctorRoute><DoctorAppointments /></DoctorRoute>} />
                    <Route path="/doctor/patients" element={<DoctorRoute><DoctorPatients /></DoctorRoute>} />
                    <Route path="/doctor/passport/:patientId" element={<DoctorRoute><HealthPassport /></DoctorRoute>} />
                    <Route path="/doctor/patients/:patientId" element={<DoctorRoute><PatientDetails /></DoctorRoute>} />
                    <Route path="/doctor/prescriptions" element={<DoctorRoute><DoctorPrescriptions /></DoctorRoute>} />
                    <Route path="/doctor/pending-prescriptions" element={<DoctorRoute><PendingPrescriptionReview /></DoctorRoute>} />
                    <Route path="/doctor/messages" element={<DoctorRoute><DoctorMessages /></DoctorRoute>} />
                    <Route path="/doctor/profile" element={<ProtectedRoute requireDoctor><DoctorProfile /></ProtectedRoute>} />
                    <Route path="/doctor/availability" element={<DoctorRoute><DoctorAvailability /></DoctorRoute>} />
                    <Route path="/doctor/consultations" element={<DoctorRoute><DoctorConsultations /></DoctorRoute>} />
                    <Route path="/doctor/home-visits" element={<DoctorRoute><DoctorHomeVisits /></DoctorRoute>} />
                    <Route path="/doctor/earnings" element={<DoctorRoute><DoctorEarnings /></DoctorRoute>} />

                    {/* Admin Routes */}
                    <Route path="/admin/caretrack-settings" element={<ProtectedRoute requireAdmin><CareTrackSettings /></ProtectedRoute>} />
                    <Route path="/admin" element={<ProtectedRoute requireAdmin><AdminDashboard /></ProtectedRoute>} />
                    <Route path="/admin-dashboard" element={<Navigate to="/admin" replace />} />
                    <Route path="/laboratory" element={<Navigate to="/lab" replace />} />

                    {/* Herbal Practitioner Routes */}
                    <Route path="/herbal-dashboard" element={<HerbalRoute><HerbalPractitionerDashboard /></HerbalRoute>} />
                    <Route path="/herbal-remedies" element={<HerbalRoute><HerbalRemedies /></HerbalRoute>} />
                    <Route path="/herbal-articles" element={<HerbalRoute><HerbalArticles /></HerbalRoute>} />
                    <Route path="/herbal-consultations" element={<HerbalRoute><HerbalConsultations /></HerbalRoute>} />
                    <Route path="/herbal-messages" element={<HerbalRoute><HerbalMessages /></HerbalRoute>} />
                    <Route path="/herbal-profile" element={<HerbalRoute><HerbalProfile /></HerbalRoute>} />
                    <Route path="/herbal-earnings" element={<HerbalRoute><HerbalEarnings /></HerbalRoute>} />

                    {/* Ambassador links: prescriblycare.com/PC-ADE82 (anything else here is "not found"). */}
                    <Route path="/:refCode" element={<ReferralLanding />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </TooltipProvider>
          </AuthProvider>
        </I18nextProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
