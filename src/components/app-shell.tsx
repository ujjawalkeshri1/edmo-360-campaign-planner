import { Link, useLocation } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Megaphone,
  Plus,
  Palette,
  ShieldCheck,
  Rocket,
  History,
  Sparkles,
  ChevronDown,
  ChevronsLeft,
  GraduationCap,
  Bell,
  Search,
  HelpCircle,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  Building2,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useWorkspace } from "@/features/workspace";
import { api, isMockMode } from "@/services/api";
import { LoginView, AccessDeniedView } from "@/features/auth";
const nav = [
  { to: "/" as const, label: "Overview", icon: LayoutDashboard },
  { to: "/campaigns" as const, label: "Campaigns", icon: Megaphone },
  { to: "/campaigns/new" as const, label: "Create Campaign", icon: Plus },
  { to: "/creative-studio" as const, label: "Creative Studio", icon: Palette },
  { to: "/approvals" as const, label: "Approval Center", icon: ShieldCheck },
  { to: "/launch" as const, label: "Launch Center", icon: Rocket },
  { to: "/audit" as const, label: "Audit History", icon: History },
  { to: "/workspace-settings" as const, label: "Workspace Settings", icon: Building2 },
];
export function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark">
        <span>e</span>
        <i />
      </div>
      <div>
        <strong>
          EDMO<span>360</span>
        </strong>
        <small>CAMPAIGN PLANNER</small>
      </div>
    </div>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const path = useLocation().pathname;
  const { user, campaigns, audit, act } = useWorkspace();
  const institutionName = user?.workspace?.institution_name ?? "Connected University";
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [panel, setPanel] = useState<"help" | "notifications" | "profile" | null>(null);
  if (path === "/login" || path === "/create-workspace") return <>{children}</>;
  if (!user) return <LoginView />;
  if (user.role !== "MARKETING") return <AccessDeniedView />;
  const awaiting = campaigns.filter((c) => c.status === "ASSETS_DRAFTED").length;
  const current =
    path === "/"
      ? "Overview"
      : path === "/campaigns/new"
        ? "Create Campaign"
        : (nav.find((n) => n.to === path)?.label ??
          (path.startsWith("/campaigns/")
            ? "Campaign details"
            : path === "/assistant"
              ? "AI Campaign Assistant"
              : "Workspace"));
  return (
    <div className={`app ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <Link to="/" className="brand-link">
          <Brand />
        </Link>
        <button className="institution-switch" onClick={() => setPanel("profile")}>
          <span className="institution-icon">
            <GraduationCap size={19} />
          </span>
          <span>
            <strong>{institutionName}</strong>
            <small>Marketing workspace</small>
          </span>
          <ChevronDown size={14} />
        </button>
        <div className="nav-caption">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              aria-label={n.label}
              onClick={() => setMobile(false)}
              className={`nav-item ${path === n.to || (n.to === "/campaigns" && path.startsWith("/campaigns/") && path !== "/campaigns/new") ? "active" : ""}`}
            >
              <n.icon size={18} />
              <span>{n.label}</span>
              {n.to === "/approvals" && awaiting > 0 && <b>{awaiting}</b>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-rule" />
        <Link
          to="/assistant"
          aria-label="AI Campaign Assistant"
          className={`nav-item assistant-nav ${path === "/assistant" ? "active" : ""}`}
        >
          <Sparkles size={18} />
          <span>AI Campaign Assistant</span>
          <span className="new-badge">AI</span>
        </Link>
        <div className="sidebar-bottom">
          <div className="assistant-card">
            <span className="assistant-card-icon">
              <Sparkles size={19} />
            </span>
            <strong>A little inspiration goes a long way.</strong>
            <p>Turn your next idea into a thoughtful campaign.</p>
            <Link to="/assistant">
              Meet your AI assistant <ArrowUpRight size={14} />
            </Link>
          </div>
          <button
            className="nav-item"
            aria-label="Help & resources"
            onClick={() => setPanel("help")}
          >
            <HelpCircle size={18} />
            <span>Help & resources</span>
            <ArrowUpRight size={14} />
          </button>
          <button
            className="nav-item collapse-toggle"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed(!collapsed)}
          >
            <ChevronsLeft size={18} />
            <span>Collapse sidebar</span>
          </button>
          <div className="sidebar-footer">
            <span className="connection-dot" />
            <span>All systems operational</span>
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="app-main">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobile(!mobile)}
            >
              {mobile ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span className="breadcrumb-home">
              <LayoutDashboard size={15} />
            </span>
            <span>/</span>
            <span>{current}</span>
          </div>
          <div className="topbar-right">
            <span className="topbar-institution">
              <Building2 size={15} />
              {institutionName}
            </span>
            <span className="topbar-separator" />
            <Link
              className="icon-button global-search"
              to="/campaigns"
              aria-label="Search campaigns"
            >
              <Search size={18} />
            </Link>
            <button
              className="icon-button notification-button"
              aria-label="View notifications"
              onClick={() => setPanel("notifications")}
            >
              <Bell size={18} />
              {awaiting > 0 && <i />}
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="profile-button">
                  <span className="avatar">AM</span>
                  <span>
                    <strong>{user.name}</strong>
                    <small>
                      Marketing <ChevronDown size={11} />
                    </small>
                  </span>
                  <ChevronDown size={14} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setPanel("profile")}>
                  <UserRound size={15} />
                  My profile
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => void act(() => api.logout(), "You have signed out.")}
                >
                  <LogOut size={15} />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="page-content">{children}</main>
        <footer className="main-footer">
          <span>© 2026 EDMO 360. Thoughtful campaigns. Meaningful connections.</span>
          <span>
            {isMockMode ? "Demo workspace · Fictional data" : "Connected to FastAPI"}
            <span className="footer-dot" />
            v1.0
          </span>
        </footer>
      </div>
      <Dialog open={panel !== null} onOpenChange={() => setPanel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {panel === "help"
                ? "Your campaign toolkit"
                : panel === "profile"
                  ? "Your workspace"
                  : "Notifications"}
            </DialogTitle>
            <DialogDescription>
              {panel === "help"
                ? "Everything you need to move from idea to launch."
                : panel === "profile"
                  ? `${institutionName} · Marketing team`
                  : "Recent updates from your campaign workspace."}
            </DialogDescription>
          </DialogHeader>
          {panel === "help" ? (
            <div className="help-list">
              <p>
                <strong>1. Start with a brief.</strong> Define your event, audience, goal, and
                budget.
              </p>
              <p>
                <strong>2. Make a plan.</strong> Review six channel recommendations and approve your
                allocation.
              </p>
              <p>
                <strong>3. Review every asset.</strong> Edit content, check compliance, and
                explicitly approve it.
              </p>
              <p>
                <strong>4. Launch with confidence.</strong> All required assets must be approved.
                Launch is simulated.
              </p>
              <p className="muted">
                Demo data is fictional. FastAPI integration instructions are included in the project
                documentation.
              </p>
            </div>
          ) : panel === "profile" ? (
            <div className="profile-details">
              <span className="avatar avatar-large">AM</span>
              <h3>{user.name}</h3>
              <p>{user.email}</p>
              <span className="status-badge status-plan_approved">Marketing</span>
              <p className="muted">Institution: {institutionName}</p>
            </div>
          ) : (
            <div className="notification-list">
              {audit.slice(0, 5).map((a) => (
                <div key={a.id}>
                  <ShieldCheck size={18} />
                  <p>
                    <strong>{a.action.replaceAll("_", " ").toLowerCase()}</strong>
                    <span>{a.campaign}</span>
                  </p>
                </div>
              ))}
              {audit.length === 0 && <p>No notifications yet.</p>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
