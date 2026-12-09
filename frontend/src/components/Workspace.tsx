import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Plus } from "lucide-react";
import { getProfile, logoutUser } from "../services/api";

const links = [
  { to: "/dashboard", label: "Overview" },
  { to: "/infrastructure", label: "Infrastructure" },
  { to: "/resources", label: "Resources" },
  { to: "/history", label: "Deployments" },
  { to: "/connect-aws", label: "AWS account" },
];

export default function Workspace({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null);
  useEffect(() => {
    let active = true;
    getProfile().then(data => { if (active) setProfile(data); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    function escape(e: KeyboardEvent) { if (e.key === "Escape") setOpen(false); }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open]);
  function signOut() { logoutUser(); navigate("/login", { replace: true }); }
  return (
    <div className="forge-shell">
      <header className="product-header">
        <div className="product-header-inner">
          <NavLink to="/dashboard" className="product-brand"><span className="product-mark" aria-hidden="true"><i/><i/><i/></span>CloudForge<span className="product-brand-dot">.</span></NavLink>
          <div className="product-header-right">
            <span className="product-personal">Personal workspace</span>
            <div className="product-profile">
              <button className="product-profile-button" type="button" aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(v=>!v)}><span className="product-avatar">{profile?.name?.charAt(0).toUpperCase() || "C"}</span><span className="product-profile-name">{profile?.name || "Account"}</span><ChevronDown size={14}/></button>
              {open && <div id="account-menu" className="product-account-menu"><strong>{profile?.name || "CloudForge account"}</strong><small>{profile?.email}</small><button type="button" onClick={signOut}><LogOut size={15}/> Sign out</button></div>}
            </div>
          </div>
        </div>
        <div className="product-nav-row"><nav aria-label="Workspace" className="product-nav">{links.map(({to,label})=><NavLink key={to} to={to} end={to==="/dashboard"} className={({isActive})=>isActive?"active":""}>{label}</NavLink>)}</nav><NavLink to="/infrastructure" className="product-new"><Plus size={16}/> New infrastructure</NavLink></div>
      </header>
      <main id="forge-content" className="forge-main">{children}</main>
    </div>
  );
}
