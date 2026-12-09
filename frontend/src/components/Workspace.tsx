import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Cloud, LayoutDashboard, Server, Boxes, History, LogOut, Menu, X, ShieldCheck, ChevronRight, Plus } from "lucide-react";
import { getProfile, logoutUser } from "../services/api";

const links = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/infrastructure", label: "Infrastructure", icon: Server },
  { to: "/resources", label: "Resource inventory", icon: Boxes },
  { to: "/history", label: "Deployment history", icon: History },
  { to: "/connect-aws", label: "AWS connection", icon: Cloud },
];

export default function Workspace({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null);

  useEffect(() => {
    let active = true;
    getProfile().then((data) => { if (active) setProfile(data); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => { setOpen(false); }, [location.pathname]);

  const current = links.find((link) => location.pathname.startsWith(link.to));
  const title = location.pathname.startsWith("/infrastructure/") ? "Deployment details" : current?.label || "Workspace";

  function signOut() {
    logoutUser();
    navigate("/login", { replace: true });
  }

  return (
    <div className="forge-shell">
      {open && <button type="button" className="forge-overlay" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <aside id="forge-navigation" className={`forge-sidebar ${open ? "is-open" : ""}`}>
        <NavLink to="/dashboard" className="forge-logo">
          <span className="forge-logo-mark"><Cloud size={24} strokeWidth={2.3} /></span>
          <span>CloudForge<small>CLOUD CONTROL PLANE</small></span>
        </NavLink>
        <button type="button" className="forge-close" aria-label="Close menu" onClick={() => setOpen(false)}><X size={21} /></button>
        <div className="forge-workspace-label"><span className="forge-workspace-symbol">CF</span><div><strong>Personal workspace</strong><small>AWS cloud</small></div></div>
        <div className="forge-nav-label">WORKSPACE</div>
        <nav aria-label="Workspace navigation" className="forge-nav">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/dashboard"} className={({ isActive }) => `forge-nav-link ${isActive ? "is-active" : ""}`}>
              <Icon size={18} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="forge-sidebar-foot">
          <div className="forge-security"><ShieldCheck size={19} /><div><strong>Approval-based</strong><small>Review before deployment</small></div></div>
          <div className="forge-profile"><span className="forge-avatar">{profile?.name?.charAt(0).toUpperCase() || "C"}</span><div><strong>{profile?.name || "CloudForge user"}</strong><small>{profile?.email || "Personal workspace"}</small></div></div>
          <button type="button" className="forge-logout" onClick={signOut}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>
      <div className="forge-workspace">
        <header className="forge-topbar">
          <div className="forge-crumb"><button type="button" className="forge-menu" aria-label="Open navigation" aria-expanded={open} aria-controls="forge-navigation" onClick={() => setOpen(true)}><Menu size={22} /></button><span>Workspace</span><ChevronRight size={15} /><strong>{title}</strong></div>
          <NavLink to="/infrastructure" className="forge-top-action"><Plus size={17} /><span>New infrastructure</span></NavLink>
        </header>
        <main id="forge-content" className="forge-main">{children}</main>
        <footer className="forge-footer"><span>CloudForge / AWS infrastructure studio</span><span>AWS · Terraform · Local AI</span></footer>
      </div>
    </div>
  );
}
