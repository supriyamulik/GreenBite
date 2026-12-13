import { useEffect, useState } from "react";
import { onValue, ref } from "firebase/database";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Bell,
  Camera,
  CheckCircle2,
  ChefHat,
  Gift,
  HandHeart,
  Menu,
  Moon,
  ScanText,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  User,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLES } from "@/constants/roles";
import { database } from "@/firebaseConfig";
import { getDaysUntilExpiry } from "@/lib/dateUtils";
import { useTheme } from "@/ThemeContext";
import { useAuth } from "@/UserContext";

const FEATURES = [
  {
    title: "AI Food Detection",
    description:
      "Point your camera at groceries and let YOLOv5 detect items and add them to your pantry automatically.",
    icon: Camera,
  },
  {
    title: "OCR Expiry Scanning",
    description:
      "Snap a photo of packaging labels to extract and normalize expiry dates via Tesseract OCR.",
    icon: ScanText,
  },
  {
    title: "Scheduled Email Alerts",
    description:
      "Set a daily reminder time and receive automated alerts for items expiring within 7 days.",
    icon: Bell,
  },
  {
    title: "Expiring-First Recipes",
    description:
      "Turn ingredients nearing expiry into meals with Spoonacular recipe matching and saved favorites.",
    icon: ChefHat,
  },
  {
    title: "Verified NGO Donations",
    description:
      "Donate surplus food directly to admin-approved NGOs with real-time pickup status tracking.",
    icon: Gift,
  },
  {
    title: "Impact Analytics & XP",
    description:
      "Monitor freshness ratios, category breakdowns, items saved, and sustainability milestones.",
    icon: TrendingUp,
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Log or Scan Your Pantry",
    description:
      "Add groceries with categories and units manually, detect food items via camera, or scan expiry labels with OCR.",
  },
  {
    step: "02",
    title: "Get Alerted & Cook Smarter",
    description:
      "Track Fresh, Expiring Soon, and Expired items on your dashboard and generate recipes from expiring ingredients.",
  },
  {
    step: "03",
    title: "Mark Used or Donate Surplus",
    description:
      "Mark consumed items to earn XP, or route extra food to verified local NGOs and track pickup progress live.",
  },
];

const ROLE_CARDS = [
  {
    role: ROLES.USER,
    title: "Households & Individuals",
    description:
      "Track pantry items, receive daily expiry emails, discover leftover recipes, and earn sustainability badges.",
    icon: User,
    cta: "Start as User",
  },
  {
    role: ROLES.NGO,
    title: "Food Rescue NGOs",
    description:
      "Receive surplus donation requests from nearby donors, accept pickups, and coordinate food distribution.",
    icon: HandHeart,
    cta: "Register NGO",
  },
  {
    role: ROLES.ADMIN,
    title: "Platform Admins",
    description:
      "Verify NGO onboarding requests, oversee platform users, resolve support tickets, and monitor backend health.",
    icon: ShieldCheck,
    cta: "Admin Sign In",
  },
];

export default function HomePage() {
  const { user, role } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveSummary, setLiveSummary] = useState(null);

  useEffect(() => {
    if (!user?.uid || role === ROLES.ADMIN || role === ROLES.NGO) {
      setLiveSummary(null);
      return;
    }

    let itemsCount = 0;
    let expiringCount = 0;
    let savedCount = 0;

    const unsubItems = onValue(ref(database, `users/${user.uid}/foodItems`), (snapshot) => {
      let total = 0;
      let soon = 0;
      snapshot.forEach((child) => {
        total += 1;
        const days = getDaysUntilExpiry(child.val()?.expiryDate);
        if (days !== null && days >= 0 && days <= 7) soon += 1;
      });
      itemsCount = total;
      expiringCount = soon;
      setLiveSummary({ itemsCount, expiringCount, savedCount });
    });

    const unsubStats = onValue(ref(database, `users/${user.uid}/stats`), (snapshot) => {
      const val = snapshot.val() || {};
      savedCount = (val.itemsConsumed || 0) + (val.donationsCount || 0);
      setLiveSummary({ itemsCount, expiringCount, savedCount });
    });

    return () => {
      unsubItems();
      unsubStats();
    };
  }, [user?.uid, role]);

  const primaryCtaPath = !user
    ? "/role"
    : role === ROLES.ADMIN
    ? "/admin"
    : role === ROLES.NGO
    ? "/ngo"
    : "/dashboard";

  const primaryCtaLabel = !user
    ? "Get Started"
    : role === ROLES.ADMIN
    ? "Open Admin Console"
    : role === ROLES.NGO
    ? "Open NGO Portal"
    : "Open Dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Public Top Navbar */}
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
        <div className="container mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <img src="/icon.png" alt="GreenBite Logo" className="h-6 w-6 object-contain" />
            </div>
            <span className="text-lg font-bold tracking-tight">GreenBite</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How It Works
            </a>
            <a href="#roles" className="hover:text-foreground transition-colors">
              Roles
            </a>
            <Link to="/about" className="hover:text-foreground transition-colors">
              About
            </Link>
            <Link to="/docs" className="hover:text-foreground transition-colors">
              Docs
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            {!user && (
              <Button variant="ghost" asChild>
                <Link to="/role">Sign In</Link>
              </Button>
            )}
            <Button asChild>
              <Link to={primaryCtaPath}>
                {primaryCtaLabel}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="flex md:hidden items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-background px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2 text-sm font-medium">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-muted-foreground hover:text-foreground"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-muted-foreground hover:text-foreground"
              >
                How It Works
              </a>
              <a
                href="#roles"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-muted-foreground hover:text-foreground"
              >
                Roles
              </a>
              <Link to="/about" className="py-1 text-muted-foreground hover:text-foreground">
                About
              </Link>
              <Link to="/docs" className="py-1 text-muted-foreground hover:text-foreground">
                Docs
              </Link>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <Button asChild className="w-full">
                <Link to={primaryCtaPath}>{primaryCtaLabel}</Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b bg-gradient-to-b from-secondary/50 via-background to-background">
          <div className="container mx-auto max-w-6xl px-4 py-16 md:py-24">
            <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
              <div className="space-y-6">
                <Badge variant="secondary" className="inline-flex items-center gap-1.5 px-3 py-1">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Smart Food Waste Management</span>
                </Badge>

                <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                  Keep every meal{" "}
                  <span className="text-primary">fresh, cooked, or shared.</span>
                </h1>

                <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
                  GreenBite combines real-time pantry tracking, YOLOv5 food scanning, OCR
                  expiry reading, leftover recipe discovery, and verified NGO donation
                  workflows in one unified platform.
                </p>

                <div className="flex flex-wrap gap-3">
                  <Button size="lg" asChild>
                    <Link to={primaryCtaPath}>
                      {primaryCtaLabel}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button size="lg" variant="outline" asChild>
                    <a href="#how-it-works">See How It Works</a>
                  </Button>
                </div>

                {liveSummary && (
                  <div className="grid grid-cols-3 gap-3 pt-2 max-w-md">
                    <div className="rounded-lg border bg-card p-3">
                      <p className="text-xs text-muted-foreground">Active Items</p>
                      <p className="text-xl font-bold">{liveSummary.itemsCount}</p>
                    </div>
                    <div className="rounded-lg border bg-card p-3">
                      <p className="text-xs text-muted-foreground">Expiring Soon</p>
                      <p className="text-xl font-bold text-amber-600">
                        {liveSummary.expiringCount}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-card p-3">
                      <p className="text-xs text-muted-foreground">Items Saved</p>
                      <p className="text-xl font-bold text-green-600">
                        {liveSummary.savedCount}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Product Preview Card */}
              <Card className="border shadow-xl bg-card/95">
                <CardHeader className="border-b pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base">Pantry & Rescue Snapshot</CardTitle>
                      <CardDescription>Real-time freshness & donation workflow</CardDescription>
                    </div>
                    <Badge className="bg-primary text-primary-foreground">Live Sync</Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                        <div>
                          <p className="text-sm font-medium">Organic Apples · Produce</p>
                          <p className="text-xs text-muted-foreground">Detected via YOLOv5</p>
                        </div>
                      </div>
                      <Badge className="bg-green-800 text-white">Fresh</Badge>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div className="flex items-center gap-3">
                        <Bell className="h-5 w-5 text-amber-500 shrink-0" />
                        <div>
                          <p className="text-sm font-medium">Whole Milk · Dairy</p>
                          <p className="text-xs text-muted-foreground">OCR expiry · 2 days left</p>
                        </div>
                      </div>
                      <Badge className="bg-yellow-400 text-black">Expiring Soon</Badge>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div className="flex items-center gap-3">
                        <Gift className="h-5 w-5 text-blue-600 shrink-0" />
                        <div>
                          <p className="text-sm font-medium">Bakery Surplus · 6 packs</p>
                          <p className="text-xs text-muted-foreground">Routed to Partner NGO</p>
                        </div>
                      </div>
                      <Badge variant="secondary">Accepted</Badge>
                    </div>
                  </div>

                  <div className="rounded-lg bg-secondary/70 p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Award className="h-5 w-5 text-primary" />
                      <span className="text-sm font-medium">
                        Earn XP for every item cooked or donated
                      </span>
                    </div>
                    <Button size="sm" variant="outline" asChild>
                      <Link to={primaryCtaPath}>Try Now</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="container mx-auto max-w-6xl px-4 py-16 md:py-20">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <Badge variant="outline">Platform Features</Badge>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Everything needed to eliminate preventable food waste
            </h2>
            <p className="text-muted-foreground">
              Built end-to-end with React, Firebase Realtime Sync, Express Email Alerts,
              and a Python YOLOv5 + Tesseract OCR microservice.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="h-full transition-shadow hover:shadow-md">
                  <CardHeader>
                    <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-6 w-6" />
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    {feature.description}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="border-y bg-secondary/35">
          <div className="container mx-auto max-w-6xl px-4 py-16 md:py-20">
            <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
              <Badge variant="outline">Workflow</Badge>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                From grocery shelf to zero waste in three steps
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => (
                <Card key={item.step} className="relative">
                  <CardHeader>
                    <span className="text-3xl font-extrabold text-primary/30">{item.step}</span>
                    <CardTitle className="text-xl pt-1">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    {item.description}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Roles Section */}
        <section id="roles" className="container mx-auto max-w-6xl px-4 py-16 md:py-20">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <Badge variant="outline">Role-Based Access</Badge>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Dedicated workspaces for every participant
            </h2>
            <p className="text-muted-foreground">
              Choose your role to sign up or sign in directly to your workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.role} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-6 w-6" />
                    </div>
                    <CardTitle className="text-xl">{card.title}</CardTitle>
                    <CardDescription>{card.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => navigate("/auth", { state: { role: card.role } })}
                    >
                      {card.cta}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="container mx-auto max-w-6xl px-4 pb-16">
          <Card className="bg-primary text-primary-foreground border-none">
            <CardContent className="p-8 md:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-2xl sm:text-3xl font-bold">
                  Ready to take control of your food inventory?
                </h2>
                <p className="text-primary-foreground/85 text-sm sm:text-base">
                  Create an account or connect your NGO to start tracking freshness,
                  cooking leftovers, and rescuing surplus food today.
                </p>
              </div>
              <Button size="lg" variant="secondary" asChild className="shrink-0">
                <Link to={primaryCtaPath}>
                  {primaryCtaLabel}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t bg-card/50">
        <div className="container mx-auto max-w-6xl px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <img src="/icon.png" alt="GreenBite" className="h-5 w-5 object-contain" />
            <span className="font-semibold text-foreground">GreenBite</span>
            <span>· Digital Food Waste Manager</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <Link to="/about" className="hover:text-foreground">
              About
            </Link>
            <Link to="/docs" className="hover:text-foreground">
              Documentation
            </Link>
            <Link to="/role" className="hover:text-foreground">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
