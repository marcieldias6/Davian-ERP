import { createFileRoute, Outlet, redirect, Link, useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useCompanies } from "@/lib/companies";
import { useI18n } from "@/lib/i18n";
import {
  LayoutDashboard,
  FileText,
  Users,
  Package,
  Boxes,
  BarChart3,
  Settings,
  Building2,
  LogOut,
  Languages,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/login" });
  },
  component: AppLayout,
});

function AppLayout() {
  const { signOut } = useAuth();
  const { companies, current, setCurrent, loading } = useCompanies();
  const { t, lang, setLang } = useI18n();
  const router = useRouter();

  // If user is authenticated but has no company yet, force onboarding
  const pathname = router.state.location.pathname;
  if (!loading && companies.length === 0 && pathname !== "/onboarding") {
    throw redirect({ to: "/onboarding" });
  }

  const navItems = [
    { to: "/dashboard", icon: LayoutDashboard, label: t("nav.dashboard") },
    { to: "/invoices", icon: FileText, label: t("nav.invoices") },
    { to: "/customers", icon: Users, label: t("nav.customers") },
    { to: "/products", icon: Package, label: t("nav.products") },
    { to: "/inventory", icon: Boxes, label: t("nav.inventory") },
    { to: "/reports", icon: BarChart3, label: t("nav.reports") },
    { to: "/settings", icon: Settings, label: t("nav.settings") },
  ];

  const handleLogout = async () => {
    await signOut();
    router.navigate({ to: "/login" });
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="hidden w-60 shrink-0 border-r bg-sidebar text-sidebar-foreground md:flex md:flex-col">
        <div className="flex items-center gap-2 border-b px-4 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-none">DAVIAN ERP</p>
            <p className="text-[11px] text-muted-foreground">{t("app.tagline")}</p>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 p-2">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t p-2">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="h-4 w-4" />
            {t("auth.logout")}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b bg-background px-4 py-3">
          <div className="min-w-0 flex-1">
            {companies.length > 0 && (
              <Select value={current?.id ?? ""} onValueChange={setCurrent}>
                <SelectTrigger className="h-9 w-full max-w-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => setLang(lang === "pt" ? "en" : "pt")}>
              <Languages className="mr-1 h-4 w-4" />
              {lang.toUpperCase()}
            </Button>
            <Button variant="ghost" size="icon" className="md:hidden" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
