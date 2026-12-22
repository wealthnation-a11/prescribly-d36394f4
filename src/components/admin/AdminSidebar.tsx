import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/Logo";
import {
  PanelsTopLeft,
  FlaskConical,
  BarChart3,
  Users,
  UserCog,
  CreditCard,
  Stethoscope,
  Leaf,
  Package,
  FileText,
  Calendar,
  DollarSign,
  Brain,
  BookOpen,
  Home,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Shield,
  UserCircle,
  UserPlus,
  Star,
  Megaphone,
  Truck,
  LogOut,
} from "lucide-react";

interface AdminSidebarProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
  pendingCounts?: {
    doctors?: number;
    hospitals?: number;
    herbalPractitioners?: number;
    herbalRemedies?: number;
    herbalArticles?: number;
  };
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  badge?: number;
  color?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { id: "analytics", label: "Analytics", icon: BarChart3, color: "text-blue-500" },
    ],
  },
  {
    title: "Users & Roles",
    items: [
      { id: "users", label: "Users", icon: Users, color: "text-violet-500" },
      { id: "roles", label: "Roles", icon: UserCog, color: "text-indigo-500" },
      { id: "subscriptions", label: "Subscriptions", icon: CreditCard, color: "text-emerald-500" },
    ],
  },
  {
    title: "Healthcare Providers",
    items: [
      { id: "doctors", label: "Doctors", icon: Stethoscope, color: "text-cyan-500" },
      { id: "pharmacies", label: "Pharmacies", icon: Package, color: "text-green-500" },
      { id: "logistics", label: "Logistics", icon: Truck, color: "text-amber-600" },
      { id: "laboratories", label: "Laboratories", icon: FlaskConical, color: "text-sky-600" },
      { id: "lab-scans", label: "Lab Scans", icon: Truck, color: "text-sky-600" },
    ],
  },
  {
    title: "Content Moderation",
    items: [
      { id: "banners", label: "App Banners", icon: PanelsTopLeft, color: "text-primary" },
      { id: "blog", label: "Blog", icon: BookOpen, color: "text-pink-500" },
    ],
  },
  {
    title: "Facilities",
    items: [
      { id: "facilities", label: "Facilities", icon: Package, color: "text-orange-500" },
      { id: "hospital-applications", label: "Hospital Apps", icon: Home, color: "text-amber-500" },
      { id: "registration-codes", label: "Reg. Codes", icon: FileText, color: "text-sky-500" },
      { id: "facility-staff", label: "Facility Staff", icon: UserPlus, color: "text-teal-500" },
    ],
  },
  {
    title: "Operations",
    items: [
      { id: "appointments", label: "Appointments", icon: Calendar, color: "text-teal-500" },
      { id: "consultations", label: "Consultations", icon: Stethoscope, color: "text-cyan-400" },
      { id: "payments", label: "Payments", icon: DollarSign, color: "text-lime-500" },
      { id: "ambassador-payouts", label: "Ambassador Payouts", icon: CreditCard, color: "text-emerald-600" },
      { id: "patient-records", label: "Patient Records", icon: FileText, color: "text-rose-400" },
      { id: "ai-logs", label: "AI Diagnosis", icon: Brain, color: "text-purple-500" },
      { id: "home-visit-feedback", label: "Home Visit Reviews", icon: Star, color: "text-yellow-500" },
      { id: "broadcasts", label: "Popup Broadcasts", icon: Megaphone, color: "text-fuchsia-500" },
    ],
  },
  {
    title: "Account",
    items: [
      { id: "profile", label: "My Profile", icon: UserCircle, color: "text-rose-500" },
    ],
  },
];

export function AdminSidebar({
  activeSection,
  onSectionChange,
  pendingCounts = {},
}: AdminSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const getBadgeCount = (id: string) => {
    switch (id) {
      case "doctors":
        return pendingCounts.doctors;
      case "hospital-applications":
        return pendingCounts.hospitals;
      default:
        return undefined;
    }
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border/50">
        <div className="flex items-center justify-between">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <Logo size="sm" />
              <h2 className="text-sm font-bold text-foreground">
                Admin Panel
              </h2>
            </div>
          )}
          {collapsed && (
            <Logo compact />
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex hover:bg-muted/50"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>
        {!collapsed && (
          <Link to="/" className="mt-4 block">
            <Button variant="outline" size="sm" className="w-full gap-2 hover:bg-primary/5 hover:border-primary/30 transition-colors">
              <Home className="h-4 w-4" />
              View Landing Page
            </Button>
          </Link>
        )}
        {collapsed && (
          <Link to="/" className="mt-4 block">
            <Button variant="outline" size="icon" className="w-full hover:bg-primary/5 hover:border-primary/30">
              <Home className="h-4 w-4" />
            </Button>
          </Link>
        )}
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 py-4">
        <nav className="space-y-6 px-3">
          {navGroups.map((group) => (
            <div key={group.title}>
              {!collapsed && (
                <h3 className="mb-2 px-3 text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-widest">
                  {group.title}
                </h3>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const badge = getBadgeCount(item.id);
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <Button
                      key={item.id}
                      variant="ghost"
                      className={cn(
                        "w-full justify-start gap-3 relative transition-all duration-150",
                        collapsed && "justify-center px-2",
                        isActive 
                          ? "bg-primary/10 text-primary hover:bg-primary/15 shadow-sm border border-primary/20" 
                          : "hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => {
                        onSectionChange(item.id);
                        setMobileOpen(false);
                      }}
                    >
                      <Icon className={cn(
                        "h-4 w-4 flex-shrink-0 transition-colors",
                        isActive ? "text-primary" : item.color
                      )} />
                      {!collapsed && (
                        <>
                          <span className="truncate text-sm">{item.label}</span>
                          {badge !== undefined && badge > 0 && (
                            <Badge
                              variant="destructive"
                              className="ml-auto h-5 min-w-5 px-1.5 text-xs animate-pulse"
                            >
                              {badge}
                            </Badge>
                          )}
                        </>
                      )}
                      {collapsed && badge !== undefined && badge > 0 && (
                        <span className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center px-1 animate-pulse">
                          {badge}
                        </span>
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Footer */}
      <div className="p-4 border-t border-border/50 space-y-2">
        {!collapsed && (
          <div className="rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 p-3">
            <p className="text-xs text-muted-foreground">
              Logged in as <span className="font-medium text-foreground">Admin</span>
            </p>
          </div>
        )}
        <Button
          variant="outline"
          size={collapsed ? "icon" : "sm"}
          className={cn(
            "w-full gap-2 border-destructive/25 text-destructive hover:bg-destructive/10 hover:text-destructive",
            collapsed && "justify-center px-2"
          )}
          onClick={handleSignOut}
          disabled={signingOut}
          aria-label="Log out of the admin panel"
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && <span>{signingOut ? "Signing out…" : "Log Out"}</span>}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Toggle Button */}
      <Button
        variant="outline"
        size="icon"
        className="fixed top-3 left-3 z-50 lg:hidden shadow-lg bg-background/95 backdrop-blur-sm h-10 w-10"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 bg-card/95 backdrop-blur-md border-r border-border/50 shadow-2xl transform transition-transform duration-150 ease-out lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <SidebarContent />
      </aside>

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col h-screen bg-card/50 backdrop-blur-sm border-r border-border/50 sticky top-0 transition-all duration-150",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <SidebarContent />
      </aside>
    </>
  );
}
