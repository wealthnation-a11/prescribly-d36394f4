import { Logo } from "@/components/Logo";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Heart, Stethoscope, Bot, Globe, MessageSquare, Check, Linkedin, Instagram, Twitter, HelpCircle, Shield, Lock, FileText, Users, Truck, Building2, FlaskConical, Microscope, ScanLine, ClipboardCheck } from "lucide-react";
import { NearbyHospitals } from "./landing/NearbyHospitals";
import { FeatureCard } from "./FeatureCard";
import { TestimonialCard } from "./TestimonialCard";
import { StatCounter } from "./StatCounter";
import { FloatingIcons } from "./FloatingIcons";
import { Header } from "./Header";
import { EnterpriseDemoModal } from "./EnterpriseDemoModal";
import { SupportForm } from "./SupportForm";
import { CustomTeamContactForm } from "./CustomTeamContactForm";

import { AdMobBanner } from "@/components/ads/AdMobBanner";
import { BannerAdPosition } from "@capacitor-community/admob";
import heroImage from "@/assets/hero-doctors-team.jpg";
import gdprCertification from "@/assets/gdpr-certification.png";
import hipaaCertification from "@/assets/hipaa-certification.png";
import { Link } from "react-router-dom";
import { useTranslation } from 'react-i18next';
export const LandingPage = () => {
  const {
    t
  } = useTranslation();
  const navigate = useNavigate();
  const {
    user,
    userProfile,
    loading
  } = useAuth();
  const [isEnterpriseDemoModalOpen, setIsEnterpriseDemoModalOpen] = useState(false);
  

  // Don't auto-redirect admins if they want to visit landing page
  useEffect(() => {
    if (!loading && user && userProfile) {
      const role = userProfile.role;
      const currentPath = window.location.pathname;

      // Don't redirect if already on landing page or signing out
      if (currentPath === '/' || currentPath === '/login') {
        return;
      }

      // Redirect based on user role
      if (role === 'admin') {
        // Allow admins to visit landing page without redirect
        if (currentPath !== '/admin' && currentPath !== '/') {
          navigate('/admin');
        }
      } else if (role === 'doctor') {
        navigate('/doctor-dashboard');
      } else {
        navigate('/user-dashboard');
      }
    }
  }, [user, userProfile, loading, navigate]);
  const features = [{
    icon: Bot,
    title: "Health Companion",
    description: "Understand symptoms before your consultation",
    details: "Record symptoms, answer guided health questions and prepare a clear summary to discuss with a licensed doctor."
  }, {
    icon: Stethoscope,
    title: "Doctor Consultations",
    description: "Chat, voice or video care",
    details: "Book now or later and connect with a verified doctor through secure chat, voice or video."
  }, {
    icon: MessageSquare,
    title: "Pharmacy Orders",
    description: "Send prescriptions and compare prices",
    details: "Choose an approved pharmacy, chat with a pharmacist and follow your medicine order through delivery."
  }, {
    icon: FileText,
    title: "Health Records",
    description: "Your care history in one secure place",
    details: "Keep consultation notes, prescriptions, appointments and uploaded records together for easier continuity of care."
  }, {
    icon: Heart,
    title: "Women's Health & Cycle Tracking",
    description: "Cycle, fertility and pregnancy insights",
    details: "Track your period, ovulation and symptoms with Gift, your private AI companion — and optionally share access with a trusted partner."
  }, {
    icon: Heart,
    title: "Wellness Challenges",
    description: "Sleep, water, steps, meds & meditation",
    details: "Daily goals, streaks and scores that keep your everyday health on track."
  }, {
    icon: Building2,
    title: "Home Visits & Facility Care",
    description: "Care at home or at a nearby clinic",
    details: "Request a doctor at home, find nearby hospitals and check in securely at a participating facility."
  }, {
    icon: Truck,
    title: "Tracked Medicine Delivery",
    description: "Pharmacy orders delivered by approved partners",
    details: "Follow delivery progress from pharmacy pickup to your door with rider and status updates."
  }];
  const testimonials = [{
    quote: "I was able to speak to a doctor the same day I booked—helped me feel seen and cared for.",
    author: "Amara",
    role: "Lagos",
    avatar: "👩🏾‍💼"
  }, {
    quote: "Affordable, reliable, and empathetic. I trust PrescriblyCare like I would a clinic.",
    author: "James",
    role: "London",
    avatar: "👨🏻‍💼"
  }, {
    quote: "The video call was so easy. The doctor listened, diagnosed, and I got a prescription without leaving my house.",
    author: "Fatima",
    role: "Accra",
    avatar: "👩🏿‍💼"
  }, {
    quote: "Keeping my appointments, health records and wellness goals together makes it much easier to stay consistent.",
    author: "Chidinma",
    role: "Abuja",
    avatar: "👩🏾"
  }, {
    quote: "I sent my prescription to a pharmacy, chatted about availability and followed the delivery from one place.",
    author: "Tunde",
    role: "Lagos",
    avatar: "👨🏾"
  }];
  const faqs = [{
    question: "Is PrescriblyCare really free to register?",
    answer: "Yes — creating an account on PrescriblyCare is 100% free. There is no monthly subscription. You only pay when you book a service: ₦3,500 for a doctor consultation, or ₦47,000 for a home visit."
  }, {
    question: "How much does it cost to book a doctor?",
    answer: "An online doctor consultation (chat / video / voice) costs ₦3,500. A home visit, where the doctor comes to your address, costs ₦47,000. There are no other fees."
  }, {
    question: "How does the doctor get paid?",
    answer: "Consultation fees and home-visit fees are split between the doctor and PrescriblyCare to cover platform, payment, and support costs. Doctors receive their share directly to their payout account."
  }, {
    question: "Can I talk to a real doctor?",
    answer: "Absolutely. All PrescriblyCare doctors are licensed medical professionals who are verified before they appear on the platform. Our AI helps with quick symptom analysis, but every consultation is with a real doctor."
  }, {
    question: "Which payment methods can I use?",
    answer: "Payments are processed securely through Flutterwave. You can pay with debit/credit card, bank account, bank transfer, USSD, or mobile money — pick whichever works best for you at checkout."
  }, {
    question: "How is my data protected?",
    answer: "Your medical information is encrypted in transit and at rest, and stored on HIPAA-aligned infrastructure. Your records are never shared with anyone without your explicit consent."
  }, {
    question: "How do I get started as a doctor?",
    answer: "Apply through the Doctor portal with your medical license and credentials. Our admin team verifies new doctors within 24–48 hours, after which you'll get full access to your doctor dashboard."
  }];
  return <div className="min-h-screen bg-background">
      <Header />
      {/* Hero Section */}
      <section id="home" className="relative min-h-screen flex items-center justify-center overflow-hidden pt-20 pb-12 px-4 sm:px-6">
        <FloatingIcons />
        <div className="container mx-auto relative z-10">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            <div className="space-y-6 sm:space-y-8 animate-fade-in text-center lg:text-left">
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-foreground fade-in-up leading-tight">
                Real Doctors. Real Care.{" "}
                <span className="text-primary bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                  Anytime, Anywhere.
                </span>
              </h1>
              <p className="text-base sm:text-lg lg:text-xl text-muted-foreground fade-in-up stagger-1 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                PrescriblyCare connects you with licensed healthcare professionals you can trust — fast, affordable, and always accessible.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center lg:justify-start fade-in-up stagger-2 max-w-md mx-auto lg:mx-0">
                {user ? <Button variant="cta" size="lg" className="button-enhanced w-full sm:w-auto text-base px-8 py-6 min-h-[3.5rem]" onClick={() => {
                const role = userProfile?.role;
                if (role === 'admin') {
                  navigate('/admin');
                } else if (role === 'doctor') {
                  navigate('/doctor-dashboard');
                } else {
                  navigate('/user-dashboard');
                }
              }}>
                    Go to Dashboard
                  </Button> : <>
                    <Button variant="cta" size="lg" className="button-enhanced w-full sm:w-auto text-base px-8 py-6 min-h-[3.5rem]" asChild>
                      <Link to="/register">Get Started</Link>
                    </Button>
                    <Button variant="medical" size="lg" className="button-enhanced w-full sm:w-auto text-base px-8 py-6 min-h-[3.5rem]" asChild>
                      <Link to="/register">Book a Doctor</Link>
                    </Button>
                  </>}
              </div>
              <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center lg:justify-start gap-3 sm:gap-4 text-xs sm:text-sm text-muted-foreground fade-in-up stagger-4 bg-gradient-to-r from-card/80 to-medical-light/50 rounded-xl p-4 sm:p-5 border border-prescribly-accent/20 backdrop-blur-sm max-w-2xl mx-auto lg:mx-0">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-success-green animate-pulse"></div>
                  <Check className="w-4 h-4 text-success-green flex-shrink-0" />
                  <span className="font-medium whitespace-nowrap">Licensed Professionals</span>
                </div>
                <div className="w-1 h-1 rounded-full bg-muted-foreground/30 hidden sm:block"></div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-success-green animate-pulse"></div>
                  <Check className="w-4 h-4 text-success-green flex-shrink-0" />
                  <span className="font-medium whitespace-nowrap">Secure & Private</span>
                </div>
              </div>
            </div>
            <div className="relative fade-in-up stagger-2 mt-8 lg:mt-0">
              <img src={heroImage} alt="Professional healthcare consultation" width={1200} height={800} className="w-full h-auto rounded-xl lg:rounded-2xl medical-shadow floating-animation" />
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="offer" className="py-12 sm:py-16 lg:py-20 bg-secondary/30">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-3 sm:mb-4 fade-in-up px-4">
              {t('features')}
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground fade-in-up stagger-1 px-4">
              Comprehensive healthcare solutions at your fingertips
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {features.map((feature, index) => <FeatureCard key={feature.title} icon={feature.icon} title={feature.title} description={feature.description} details={feature.details} delay={`stagger-${index + 1}`} />)}
          </div>
        </div>
      </section>

      {/* Ad Banner */}
      <section className="py-8 bg-background">
        <div className="container mx-auto px-4 sm:px-6">
          <AdMobBanner position={BannerAdPosition.TOP_CENTER} />
        </div>
      </section>

      {/* Why PrescriblyCare Section */}
      <section id="why-prescribly" className="py-12 sm:py-16 lg:py-20">
        <div className="container mx-auto px-4 sm:px-6">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-center text-foreground mb-12 sm:mb-16 fade-in-up px-4">
            Why Patients Choose PrescriblyCare
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up text-center">
              <CardHeader>
                <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Heart className="w-8 h-8 text-primary" />
                </div>
                <CardTitle className="text-lg">Care That Fits Your Day</CardTitle>
                <CardDescription>Book now or later, then consult by chat, voice, video or home visit.</CardDescription>
              </CardHeader>
            </Card>
            
            <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-1 text-center">
              <CardHeader>
                <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Check className="w-8 h-8 text-primary" />
                </div>
                <CardTitle className="text-lg">Clear, Fair Pricing</CardTitle>
                <CardDescription>See the service cost before booking, with no monthly fee to join.</CardDescription>
              </CardHeader>
            </Card>

            <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-2 text-center">
              <CardHeader>
                <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Stethoscope className="w-8 h-8 text-primary" />
                </div>
                <CardTitle className="text-lg">Verified Care Partners</CardTitle>
                <CardDescription>Connect with approved doctors, hospitals, pharmacies and delivery companies.</CardDescription>
              </CardHeader>
            </Card>

            <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-3 text-center">
              <CardHeader>
                <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Globe className="w-8 h-8 text-primary" />
                </div>
                <CardTitle className="text-lg">Private Records You Control</CardTitle>
                <CardDescription>Your health history stays secure and is shared only when care requires it.</CardDescription>
              </CardHeader>
            </Card>

            <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-4 text-center">
              <CardHeader>
                <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Heart className="w-8 h-8 text-primary" />
                </div>
                <CardTitle className="text-lg">Everyday Health Support</CardTitle>
                <CardDescription>Track sleep, water, steps, medication, meditation and women's health.</CardDescription>
              </CardHeader>
            </Card>

            <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-5 text-center">
              <CardHeader>
                <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Truck className="w-8 h-8 text-primary" />
                </div>
                <CardTitle className="text-lg">Connected From Care to Delivery</CardTitle>
                <CardDescription>Move from consultation to pharmacy order and tracked delivery without starting over.</CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section id="how-it-works" className="py-12 sm:py-16 lg:py-20 bg-secondary/30">
        <div className="container mx-auto px-4 sm:px-6">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-center text-foreground mb-12 sm:mb-16 fade-in-up px-4">
            How PrescriblyCare Works
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 sm:gap-8 max-w-6xl mx-auto">
            <div className="text-center fade-in-up">
              <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center mb-3 sm:mb-4 text-xl sm:text-2xl font-bold">
                1
              </div>
              <h3 className="font-semibold text-foreground mb-2 text-base sm:text-lg">Create Your Account</h3>
              <p className="text-xs sm:text-sm text-muted-foreground px-2">Join free and set up your health profile</p>
            </div>
            
            <div className="text-center fade-in-up stagger-1">
              <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center mb-3 sm:mb-4 text-xl sm:text-2xl font-bold">
                2
              </div>
              <h3 className="font-semibold text-foreground mb-2 text-base sm:text-lg">Choose the Care You Need</h3>
              <p className="text-xs sm:text-sm text-muted-foreground px-2">Consult a doctor, request a home visit or find a facility</p>
            </div>

            <div className="text-center fade-in-up stagger-2">
              <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center mb-3 sm:mb-4 text-xl sm:text-2xl font-bold">
                3
              </div>
              <h3 className="font-semibold text-foreground mb-2 text-base sm:text-lg">Book Now or Later</h3>
              <p className="text-xs sm:text-sm text-muted-foreground px-2">Pick a suitable time and complete secure payment when required</p>
            </div>

            <div className="text-center fade-in-up stagger-3">
              <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center mb-3 sm:mb-4 text-xl sm:text-2xl font-bold">
                4
              </div>
              <h3 className="font-semibold text-foreground mb-2 text-base sm:text-lg">Receive Your Care</h3>
              <p className="text-xs sm:text-sm text-muted-foreground px-2">Meet securely by chat, voice, video, at home or in a facility</p>
            </div>

            <div className="text-center fade-in-up stagger-4">
              <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center mb-3 sm:mb-4 text-xl sm:text-2xl font-bold">
                5
              </div>
              <h3 className="font-semibold text-foreground mb-2 text-base sm:text-lg">Continue Your Care</h3>
              <p className="text-xs sm:text-sm text-muted-foreground px-2">Access records, order from a pharmacy and track delivery</p>
            </div>
          </div>
        </div>
      </section>


      {/* Our Promise Section */}
      <section id="our-promise" className="py-12 sm:py-16 lg:py-20 bg-secondary/30">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-6 sm:mb-8 fade-in-up px-4">
              Our Promise to You
            </h2>
            <div className="prose prose-lg mx-auto text-muted-foreground fade-in-up stagger-1 px-4">
              <p className="text-base sm:text-lg leading-relaxed">
                At PrescriblyCare, we believe health care should be human first. Our platform connects you with compassionate, licensed healthcare professionals who truly care about your well-being. 
              </p>
              <p className="text-base sm:text-lg leading-relaxed mt-4 sm:mt-6">
                We promise transparent pricing, secure data handling, and healthcare that puts your needs first—from AI symptom checks to live consultations, home visits and everyday wellness tracking. Every consultation is designed to make you feel heard, understood, and cared for—because your health deserves nothing less.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Laboratory Section */}
      <section id="laboratory" className="py-12 sm:py-16 lg:py-20">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <Badge variant="secondary" className="mb-3"><FlaskConical className="mr-1.5 h-3.5 w-3.5" /> Laboratory</Badge>
              <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Lab tests and results, without the confusion</h2>
              <p className="mt-3 text-base sm:text-lg text-muted-foreground">
                Ask a doctor for the right test, follow it from sample to result, and get your lab report explained in plain language.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <Button variant="cta" size="lg" onClick={() => navigate(user ? "/lab" : "/login")}>
                  {user ? "Open Laboratory" : "Sign In to Open Laboratory"}
                </Button>
                {!user && (
                  <Button variant="outline" size="lg" onClick={() => navigate("/register")}>Create an account</Button>
                )}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { Icon: Microscope, title: "Guide to common tests", text: "Blood, urine, hormone, heart and more — what each test is for and how to prepare." },
                { Icon: ClipboardCheck, title: "Track every test", text: "See each step from doctor's request to sample taken, processing and result ready." },
                { Icon: ScanLine, title: "Result checker", text: "Upload a photo or PDF of your lab report and get a clear explanation of the values." },
                { Icon: Stethoscope, title: "Doctor follow-up", text: "Share the result with a licensed doctor and get advice on the next step." },
              ].map(({ Icon, title, text }) => (
                <Card key={title} className="border-border/60">
                  <CardContent className="p-5">
                    <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-foreground">{title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-12 sm:py-16 lg:py-20 bg-secondary/30">
        <div className="container mx-auto px-4 sm:px-6">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-center text-foreground mb-12 sm:mb-16 fade-in-up px-4">
            What Our Patients Say
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {testimonials.map((testimonial, index) => <div key={testimonial.author} className={`fade-in-up stagger-${index + 1}`}>
                <TestimonialCard {...testimonial} />
              </div>)}
          </div>
        </div>
      </section>


      {/* Pricing Section */}
      <section id="pricing" className="py-12 sm:py-16 lg:py-20 bg-secondary/30">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-3 sm:mb-4 fade-in-up px-4">
              {t('pricing')}
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground fade-in-up stagger-1 px-4">
              Flexible pricing options for individuals and organizations
            </p>
          </div>
          
          <Tabs defaultValue="monthly" className="w-full">
            <div className="flex justify-center mb-12">
              <TabsList className="grid w-full max-w-md grid-cols-2 fade-in-up">
                <TabsTrigger value="monthly">Monthly</TabsTrigger>
                <TabsTrigger value="yearly">Yearly</TabsTrigger>
              </TabsList>
            </div>
            
            <TabsContent value="monthly" className="space-y-6 sm:space-y-8">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 max-w-6xl mx-auto">
                {/* Individual Plan */}
                <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up relative">
                  <CardHeader className="text-center pb-8">
                    <CardTitle className="text-2xl mb-2">Individual</CardTitle>
                    <CardDescription>Free to register — pay only when you book</CardDescription>
                     <div className="mt-4">
                       <span className="text-4xl font-bold text-primary">Free</span>
                       <span className="text-muted-foreground"> to register</span>
                     </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-3"><Check className="w-5 h-5 text-primary flex-shrink-0" /><span>AI Symptom Analysis</span></div>
                    <div className="flex items-center gap-3"><Check className="w-5 h-5 text-primary flex-shrink-0" /><span>Browse & chat with verified doctors</span></div>
                    <div className="flex items-center gap-3"><Check className="w-5 h-5 text-primary flex-shrink-0" /><span>Medical Records Storage</span></div>
                    <div className="flex items-center gap-3"><Check className="w-5 h-5 text-primary flex-shrink-0" /><span>Prescription Management</span></div>
                    <div className="flex items-center gap-3"><Check className="w-5 h-5 text-primary flex-shrink-0" /><span>Women's Health & Wellness Tracking</span></div>

                    <div className="pt-3 border-t border-border/30 mt-4 space-y-2">
                      <div className="flex justify-between text-sm"><span>Doctor Consultation</span><span className="font-semibold">₦3,500</span></div>
                      <div className="flex justify-between text-sm"><span>Doctor Home Visit</span><span className="font-semibold">₦47,000</span></div>
                    </div>
                     <Button variant="medical" className="w-full mt-6" asChild>
                      <Link to="/register">{t('get_started')}</Link>
                    </Button>
                  </CardContent>
                </Card>

                {/* Healthcare Plans for Organizations (Monthly) */}
                <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-1 relative ring-1 ring-primary/20">
                  <CardHeader className="text-center pb-6 pt-8 space-y-2">
                    <div className="flex justify-center gap-2">
                      <Badge variant="secondary" className="px-3 py-1 rounded-full">
                        Perfect for Hospitals & Clinics
                      </Badge>
                    </div>
                    <CardTitle className="text-2xl mb-1">Healthcare Plans for Organizations</CardTitle>
                    <CardDescription>
                      Register your hospital, clinic, or pharmacy to join the PrescriblyCare network and connect with patients.
                    </CardDescription>
                     <div className="mt-4">
                       <span className="text-4xl font-bold text-primary">Free</span>
                       <span className="text-muted-foreground"> to register</span>
                     </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Get discovered on the nearby hospital map</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Receive direct patient appointment bookings</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Featured in AI-powered doctor & facility recommendations</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Free digital profile page for your hospital</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Real-time appointment & consultation alerts</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Patient reviews and engagement analytics</span>
                    </div>
                    <div className="pt-2 text-xs text-muted-foreground font-medium border-t border-border/20 mt-4">
                      Registration is free during our launch period
                    </div>
                    <Button variant="cta" className="w-full mt-4" aria-label="Register Your Hospital" onClick={() => navigate("/hospital")}>
                      Register Your Hospital
                    </Button>
                  </CardContent>
                </Card>

                {/* Custom Team Plan */}
                <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-2">
                  <CardHeader className="text-center pb-8">
                    <CardTitle className="text-2xl mb-2">Custom Team</CardTitle>
                    <CardDescription>Tailored solutions for your organization</CardDescription>
                    <div className="mt-4">
                      <span className="text-4xl font-bold text-primary">Custom</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Custom Feature Development</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Dedicated Account Manager</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>On-premise Deployment</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>24/7 Premium Support</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Training & Onboarding</span>
                    </div>
                    <CustomTeamContactForm />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
            
            <TabsContent value="yearly" className="space-y-8">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 max-w-6xl mx-auto">
                {/* Individual Plan - Yearly */}
                <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up relative">
                  <CardHeader className="text-center pb-8">
                    <CardTitle className="text-2xl mb-2">Individual</CardTitle>
                    <CardDescription>Free to register — pay only when you book</CardDescription>
                     <div className="mt-4">
                       <span className="text-4xl font-bold text-primary">Free</span>
                       <span className="text-muted-foreground"> to register</span>
                     </div>
                     <div className="text-xs text-muted-foreground">No subscription. Pay per booking.</div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>AI Symptom Analysis</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>24/7 Doctor Consultations</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Medical Records Storage</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Prescription Management</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Women's Health & Wellness Tracking</span>
                    </div>
                    <div className="pt-2 text-xs text-orange-600 font-medium border-t border-border/20 mt-4">
                      * Extra charges are applied for doctor consultations
                    </div>
                    <Button variant="medical" className="w-full mt-6" asChild>
                      <Link to="/register">Get Started</Link>
                    </Button>
                  </CardContent>
                </Card>

                {/* Healthcare Plans for Organizations (Yearly) */}
                <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-1 relative ring-1 ring-primary/20">
                  <CardHeader className="text-center pb-6 pt-8 space-y-2">
                    <div className="flex justify-center gap-2">
                      <Badge variant="secondary" className="px-3 py-1 rounded-full">
                        Perfect for Hospitals & Clinics
                      </Badge>
                    </div>
                    <CardTitle className="text-2xl mb-1">Healthcare Plans for Organizations</CardTitle>
                    <CardDescription>
                      Register your hospital, clinic, or pharmacy to join the PrescriblyCare network and connect with patients.
                    </CardDescription>
                     <div className="mt-4">
                       <span className="text-4xl font-bold text-primary">Free</span>
                       <span className="text-muted-foreground"> to register</span>
                     </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Get discovered on the nearby hospital map</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Receive direct patient appointment bookings</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Featured in AI-powered doctor & facility recommendations</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Free digital profile page for your hospital</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Real-time appointment & consultation alerts</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Patient reviews and engagement analytics</span>
                    </div>
                    <div className="pt-2 text-xs text-muted-foreground font-medium border-t border-border/20 mt-4">
                      Registration is free during our launch period
                    </div>
                    <Button variant="cta" className="w-full mt-4" aria-label="Register Your Hospital" onClick={() => navigate("/hospital")}>
                      Register Your Hospital
                    </Button>
                  </CardContent>
                </Card>

                {/* Custom Team Plan - Yearly */}
                <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-2">
                  <CardHeader className="text-center pb-8">
                    <CardTitle className="text-2xl mb-2">Custom Team</CardTitle>
                    <CardDescription>Tailored solutions for your organization</CardDescription>
                    <div className="mt-4">
                      <span className="text-4xl font-bold text-primary">Custom</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Custom Feature Development</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Dedicated Account Manager</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>On-premise Deployment</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>24/7 Premium Support</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-primary flex-shrink-0" />
                      <span>Training & Onboarding</span>
                    </div>
                    <CustomTeamContactForm />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </section>

      {/* Partner with PrescriblyCare */}
      <section id="partners" className="py-12 sm:py-16 lg:py-20">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-10 sm:mb-14">
            <Badge variant="secondary" className="mb-4 px-3 py-1 rounded-full">Now open for partners</Badge>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-3 sm:mb-4">
              Partner with PrescriblyCare
            </h2>
            <p className="text-base sm:text-lg text-muted-foreground max-w-3xl mx-auto">
               Doctors, hospitals, pharmacies and logistics companies work together on PrescriblyCare. Registration is free —
               apply, get verified and manage your services from one place.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
            <Card className="card-gradient border-0 medical-shadow hover-lift">
              <CardHeader>
                <Stethoscope className="w-8 h-8 text-primary mb-2" />
                <CardTitle className="text-xl">Doctors</CardTitle>
                <CardDescription>Consult from anywhere and get paid per session.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>· Chat, voice and video consultations</p>
                <p>· Digital prescriptions and patient records</p>
                <p>· Home visit and clinic bookings</p>
                <Button variant="medical" className="w-full mt-4" asChild>
                  <Link to="/doctor-register">Join as a Doctor</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="card-gradient border-0 medical-shadow hover-lift">
              <CardHeader>
                <Truck className="w-8 h-8 text-primary mb-2" />
                <CardTitle className="text-xl">Logistics Companies</CardTitle>
                <CardDescription>Deliver pharmacy orders assigned to your company.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>· Receive delivery jobs from partner pharmacies</p>
                <p>· Assign riders and update each delivery stage</p>
                <p>· Track completed jobs and delivery earnings</p>
                <Button variant="medical" className="w-full mt-4" asChild>
                  <Link to="/logistics-portal">Register or Log in</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="card-gradient border-0 medical-shadow hover-lift ring-1 ring-primary/20">
              <CardHeader>
                <Heart className="w-8 h-8 text-primary mb-2" />
                <CardTitle className="text-xl">Pharmacies</CardTitle>
                <CardDescription>Receive prescription orders from nearby patients.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>· Pharmacy dashboard with your own price list</p>
                <p>· Real-time chat with patients on every order</p>
                <p>· Delivery tracking and order history</p>
                <Button variant="cta" className="w-full mt-4" aria-label="Register your Pharmacy" asChild>
                  <Link to="/pharmacy-portal">Register your Pharmacy</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="card-gradient border-0 medical-shadow hover-lift">
              <CardHeader>
                <Users className="w-8 h-8 text-primary mb-2" />
                <CardTitle className="text-xl">Hospitals & Clinics</CardTitle>
                <CardDescription>Appear on the map and take patient check-ins.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>· Facility dashboard for staff and records</p>
                <p>· Secure 6-digit patient check-in codes</p>
                <p>· Appointment and visit history</p>
                <Button variant="medical" className="w-full mt-4" onClick={() => navigate("/hospital")}>
                  Register your Hospital
                </Button>
              </CardContent>
            </Card>
          </div>

          <p className="text-center text-sm text-muted-foreground mt-8">
            Already registered?{" "}
            <Link to="/pharmacy-portal" className="text-primary hover:underline font-medium">Pharmacy login</Link>
            {" · "}
            <Link to="/doctor-login" className="text-primary hover:underline font-medium">Doctor login</Link>
            {" · "}
            <Link to="/facility-login" className="text-primary hover:underline font-medium">Hospital login</Link>
            {" · "}
            <Link to="/logistics-portal" className="text-primary hover:underline font-medium">Logistics login</Link>
          </p>
        </div>
      </section>

      {/* Hospitals Near You - Location-based */}
      <NearbyHospitals />

      {/* Certifications Section */}
      <section className="py-12 sm:py-16 lg:py-20 bg-secondary/50">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-10 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-3 sm:mb-4 fade-in-up px-4">
              Trusted & Certified
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-muted-foreground fade-in-up stagger-1 max-w-3xl mx-auto px-4">
              Our platform meets the highest standards of data protection and healthcare compliance, 
              ensuring your sensitive health information is always secure and protected.
            </p>
          </div>
          
          <div className="max-w-6xl mx-auto">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 lg:gap-12 items-center">
              {/* GDPR Certification */}
              <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up p-6 sm:p-8 text-center">
                <div className="flex flex-col items-center space-y-4 sm:space-y-6">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
                    <img src={gdprCertification} alt="GDPR Compliance Certification" className="w-full h-full object-contain" />
                  </div>
                  <div className="space-y-2 sm:space-y-3">
                    <h3 className="text-xl sm:text-2xl font-bold text-foreground">GDPR Compliant</h3>
                    <p className="text-sm sm:text-base text-muted-foreground">
                      Full compliance with European Union General Data Protection Regulation, 
                      ensuring maximum privacy and data protection for all our users.
                    </p>
                    <div className="flex items-center justify-center gap-2 text-sm text-primary font-medium">
                      <Check className="w-4 h-4" />
                      <span>EU Data Protection Standards</span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* HIPAA Certification */}
              <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-1 p-6 sm:p-8 text-center">
                <div className="flex flex-col items-center space-y-4 sm:space-y-6">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
                    <img src={hipaaCertification} alt="HIPAA Compliance Certification" className="w-full h-full object-contain" />
                  </div>
                  <div className="space-y-2 sm:space-y-3">
                    <h3 className="text-xl sm:text-2xl font-bold text-foreground">HIPAA Compliant</h3>
                    <p className="text-sm sm:text-base text-muted-foreground">
                      Meets all Health Insurance Portability and Accountability Act requirements, 
                      providing enterprise-grade security for Protected Health Information (PHI).
                    </p>
                    <div className="flex items-center justify-center gap-2 text-sm text-primary font-medium">
                      <Check className="w-4 h-4" />
                      <span>Healthcare Data Security</span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* CAC Certification */}
              <Card className="card-gradient border-0 medical-shadow hover-lift fade-in-up stagger-2 p-6 sm:p-8 text-center sm:col-span-2 lg:col-span-1 sm:max-w-md sm:mx-auto lg:max-w-none">
                <div className="flex flex-col items-center space-y-4 sm:space-y-6">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
                    <img src="/cac-logo.png" alt="Corporate Affairs Commission Nigeria Certification" className="w-full h-full object-contain" />
                  </div>
                  <div className="space-y-2 sm:space-y-3">
                    <h3 className="text-xl sm:text-2xl font-bold text-foreground">CAC Registered</h3>
                    <p className="text-sm sm:text-base text-muted-foreground">
                      Registered with Nigeria's Corporate Affairs Commission, ensuring compliance 
                      with local regulations and standards for healthcare service providers.
                    </p>
                    <div className="flex items-center justify-center gap-2 text-sm text-primary font-medium">
                      <Check className="w-4 h-4" />
                      <span>Nigeria Compliance</span>
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Additional Security Features */}
            <div className="mt-10 sm:mt-16 grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 fade-in-up stagger-2">
              <div className="text-center space-y-2 sm:space-y-3">
                <div className="w-12 h-12 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                  <Shield className="w-6 h-6 text-primary" />
                </div>
                <h4 className="font-semibold text-foreground">End-to-End Encryption</h4>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  All data is encrypted in transit and at rest using industry-standard AES-256 encryption
                </p>
              </div>
              
              <div className="text-center space-y-2 sm:space-y-3">
                <div className="w-12 h-12 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                  <Lock className="w-6 h-6 text-primary" />
                </div>
                <h4 className="font-semibold text-foreground">Secure Authentication</h4>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Multi-factor authentication and secure access controls protect your account
                </p>
              </div>
              
              <div className="text-center space-y-2 sm:space-y-3 sm:col-span-2 lg:col-span-1">
                <div className="w-12 h-12 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                  <FileText className="w-6 h-6 text-primary" />
                </div>
                <h4 className="font-semibold text-foreground">Audit Trails</h4>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Complete audit logging and monitoring for all healthcare data access
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Nearby Hospitals - removed from here, moved below pricing */}

      {/* FAQ Section */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="container mx-auto px-4 sm:px-6 max-w-4xl">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-center text-foreground mb-10 sm:mb-16 fade-in-up px-4">
            {t('faq')}
          </h2>
          <Accordion type="single" collapsible className="space-y-3 sm:space-y-4 fade-in-up">
            {faqs.map((faq, index) => <AccordionItem key={index} value={`item-${index}`} className="card-gradient border-0 medical-shadow rounded-lg px-4 sm:px-6">
                <AccordionTrigger className="text-left font-semibold text-foreground hover:no-underline text-sm sm:text-base">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm sm:text-base">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>)}
          </Accordion>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-12 sm:py-16 lg:py-20 bg-secondary/30">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-10 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-3 sm:mb-4 fade-in-up px-4">
              Need Help?
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-muted-foreground fade-in-up stagger-1 px-4">
              Our support team is here to assist you
            </p>
          </div>
          <div className="max-w-md mx-auto">
            <SupportForm trigger={<Button variant="cta" className="w-full" size="lg">
                  <HelpCircle className="w-5 h-5 mr-2" />
                  Contact Support
                </Button>} title="Get Support" description="Have a question or need assistance? We're here to help!" />
          </div>
        </div>
      </section>

      {/* Ambassador Program teaser */}
      <section id="ambassador" className="py-12 sm:py-16">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-blue-800 p-6 sm:p-10 text-primary-foreground shadow-xl">
            <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10" aria-hidden="true" />
            <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-center">
              <div>
                <Badge className="bg-white/15 text-primary-foreground hover:bg-white/15">Ambassador Program</Badge>
                <h2 className="mt-3 text-2xl sm:text-3xl font-bold">Earn ₦500 every time someone you invite sees a doctor</h2>
                <p className="mt-2 text-primary-foreground/85 text-sm sm:text-base">
                  Share your personal link. When a patient you referred completes a consultation, ₦500 is added to your balance — paid straight to your Nigerian bank account.
                </p>
                <Button variant="secondary" size="lg" className="mt-5" onClick={() => navigate(user ? "/ambassador" : "/login")}>
                  {user ? "Open Ambassador Dashboard" : "Sign In to Join"}
                </Button>
              </div>
              <ul className="space-y-3 text-sm">
                {["₦500 per confirmed consultation", "Withdraw after 5 referred patients", "Direct transfer to any Nigerian bank"].map((t) => (
                  <li key={t} className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3">
                    <Check className="h-4 w-4 shrink-0" /> {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="demo" className="py-12 sm:py-16 lg:py-20">
        <div className="container mx-auto px-4 sm:px-6 text-center">
          <div className="max-w-3xl mx-auto space-y-6 sm:space-y-8 fade-in-up px-4">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground">
              {t('get_started')}{" "}
              <span className="text-primary">{t('app_name')}</span>
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-muted-foreground">
              Join thousands of patients and doctors who trust PrescriblyCare for better healthcare outcomes.
            </p>
            <Button variant="cta" size="lg" className="text-lg sm:text-xl px-8 sm:px-12 py-5 sm:py-6" asChild aria-label="Navigate to registration page">
              <Link to="/register">Sign Up Now</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="bg-foreground text-background py-10 sm:py-16">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-6 sm:gap-8">
            <div className="col-span-2 md:col-span-1 space-y-3 sm:space-y-4">
              <Logo size="md" withLink inverse />
              <p className="text-background/80 text-sm sm:text-base">Doctor in Your Pocket</p>
              <p className="text-xs sm:text-sm text-background/60">
                Revolutionizing healthcare with AI-powered solutions for patients and doctors worldwide.
              </p>
            </div>
            <div className="space-y-3 sm:space-y-4">
              <h4 className="font-semibold text-background text-sm sm:text-base">Company</h4>
              <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-background/80 list-disc list-inside">
                <li><Link to="/about" className="hover:underline">About</Link></li>
                <li><Link to="/lab" className="hover:underline">Laboratory</Link></li>
                <li><Link to="/blog" className="hover:underline">Blog</Link></li>
                <li><Link to="/press" className="hover:underline">Press</Link></li>
                <li><Link to="/careers" className="hover:underline">Careers</Link></li>
              </ul>
            </div>
            <div className="space-y-3 sm:space-y-4">
              <h4 className="font-semibold text-background text-sm sm:text-base">For Partners</h4>
              <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-background/80 list-disc list-inside">
                <li><Link to="/doctor-register" className="hover:underline">Join as a Doctor</Link></li>
                <li><Link to="/pharmacy-portal" className="hover:underline">Register your Pharmacy</Link></li>
                <li><Link to="/hospital" className="hover:underline">Hospital &amp; Clinic Portal</Link></li>
                <li><Link to="/logistics-portal" className="hover:underline">Logistics Portal</Link></li>
              </ul>
            </div>
            <div className="space-y-3 sm:space-y-4">
              <h4 className="font-semibold text-background text-sm sm:text-base">Legal</h4>
              <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-background/80 list-disc list-inside">
                <li><Link to="/terms" className="hover:underline">Terms of Use</Link></li>
                <li><Link to="/privacy" className="hover:underline">Privacy Policy</Link></li>
                <li><Link to="/cookies" className="hover:underline">Cookies Policy</Link></li>
                <li><Link to="/hipaa-compliance" className="hover:underline">HIPAA Compliance</Link></li>
              </ul>
            </div>
            <div className="col-span-2 md:col-span-1 space-y-3 sm:space-y-4">
              <h4 className="font-semibold text-background text-sm sm:text-base">Contact</h4>
              <div className="space-y-2 sm:space-y-3 text-xs sm:text-sm text-background/80">
                <div>
                  <a href="mailto:prescribly@gmail.com" className="hover:underline">prescribly@gmail.com</a>
                </div>
                <nav aria-label="Social media" className="flex items-center gap-4">
                  <a href="https://www.linkedin.com/in/bonaventure-joshua-augustine-526b81374?utm_source=share&utm_campaign=share_via&utm_content=profile&utm_medium=android_app" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="text-background hover:text-primary transition-colors">
                    <Linkedin className="w-5 h-5" />
                  </a>
                  <a href="https://www.instagram.com/prescribly?igsh=MWo5azZ5bXVia2FpNQ==" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="text-background hover:text-primary transition-colors">
                    <Instagram className="w-5 h-5" />
                  </a>
                  <a href="https://x.com/prescribly?t=WvKfzzmqXkht038Y1Mxjog&s=09" target="_blank" rel="noopener noreferrer" aria-label="Twitter/X" className="text-background hover:text-primary transition-colors">
                    <Twitter className="w-5 h-5" />
                  </a>
                </nav>
              </div>
            </div>
          </div>
          <div className="border-t border-background/20 mt-8 sm:mt-12 pt-6 sm:pt-8 text-center text-xs sm:text-sm text-background/60">
            © 2025 PrescriblyCare. All rights reserved.
          </div>
        </div>
      </footer>
      
      <EnterpriseDemoModal open={isEnterpriseDemoModalOpen} onOpenChange={setIsEnterpriseDemoModalOpen} />
      
    </div>;
};