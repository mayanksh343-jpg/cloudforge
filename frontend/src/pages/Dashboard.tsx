

import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Boxes,
  Cloud,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Plus,
  Server,
  ShieldCheck,
} from "lucide-react";

import { getProfile, logoutUser } from "../services/api";

export default function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState<{
    name: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    getProfile()
      .then(setUser)
      .catch(() => {
        logoutUser();
        navigate("/login");
      });
  }, [navigate]);

  function handleLogout() {
    logoutUser();
    navigate("/login");
  }

  if (!user) {
    return <div className="cf-loading">Loading CloudForge...</div>;
  }

 const navigation = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "AWS Connection", path: "/connect-aws", icon: Cloud },
  {
    label: "Create Infrastructure",
    path: "/infrastructure",
    icon: Server,
  },
  { label: "AWS Resource Inventory", path: "/resources", icon: Boxes },
  { label: "Deployment History", path: "/history", icon: History },
];

  return (
    <div className="cf-dashboard">
      <aside className="cf-sidebar">
        <div className="cf-brand">
          <div className="cf-brand-icon">
            <Cloud size={28} />
          </div>
          <div>
            <h2>CloudForge</h2>
            <span>Cloud infrastructure</span>
          </div>
        </div>

        <div className="cf-nav-heading">WORKSPACE</div>

        <nav className="cf-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/dashboard"}
                className={({ isActive }) =>
                  `cf-nav-link ${isActive ? "active" : ""}`
                }
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="cf-sidebar-bottom">
          <div className="cf-user-card">
            <div className="cf-avatar">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="cf-user-info">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
          </div>

          <button className="cf-logout" onClick={handleLogout}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <main className="cf-main">
        <header className="cf-topbar">
          <div className="cf-breadcrumb">
            <LayoutDashboard size={17} />
            <span>Dashboard</span>
          </div>

          <div className="cf-workspace">
            <span className="cf-online-dot" />
            <span>AWS Workspace</span>
            <div className="cf-top-avatar">
              {user.name.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="cf-content">
          <section className="cf-welcome">
            <div>
              <div className="cf-eyebrow">
                <Activity size={15} />
                CLOUD MANAGEMENT PLATFORM
              </div>

              <h1>Welcome back, {user.name}!</h1>

              <p>
                Manage your AWS infrastructure, create resources, and
                track your deployments from one place.
              </p>
            </div>

            <div className="cf-welcome-icon">
              <Cloud size={54} />
            </div>
          </section>

          <section className="cf-section">
            <div className="cf-section-heading">
              <div>
                <h2>Workspace overview</h2>
                <p>Quick access to your cloud operations.</p>
              </div>
            </div>

            <div className="cf-overview-grid">
              <div className="cf-overview-card">
                <div className="cf-card-icon purple">
                  <Cloud size={22} />
                </div>
                <div>
                  <h3>AWS Account</h3>
                  <p>Connect and verify your AWS account.</p>
                </div>
                <button
                  onClick={() => navigate("/connect-aws")}
                  className="cf-card-action"
                >
                  Manage connection <ArrowRight size={16} />
                </button>
              </div>

              <div className="cf-overview-card">
                <div className="cf-card-icon blue">
                  <Server size={22} />
                </div>
                <div>
                  <h3>Infrastructure</h3>
                  <p>Configure VPC, EC2, networking and storage.</p>
                </div>
                <button
                  onClick={() => navigate("/infrastructure")}
                  className="cf-card-action"
                >
                  Create resources <ArrowRight size={16} />
                </button>
              </div>

              <div className="cf-overview-card">
                <div className="cf-card-icon green">
                  <History size={22} />
                </div>
                <div>
                  <h3>Deployment History</h3>
                  <p>Review your previous infrastructure requests.</p>
                </div>
                <button
                  onClick={() => navigate("/history")}
                  className="cf-card-action"
                >
                  View history <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </section>

          <section className="cf-section">
            <div className="cf-section-heading">
              <div>
                <h2>Infrastructure workflow</h2>
                <p>How CloudForge manages your deployment process.</p>
              </div>
            </div>

            <div className="cf-workflow">
              <div className="cf-workflow-step">
                <div className="cf-workflow-icon">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <strong>Connect AWS</strong>
                  <span>Secure account verification</span>
                </div>
              </div>

              <div className="cf-workflow-arrow">
                <ArrowRight size={18} />
              </div>

              <div className="cf-workflow-step">
                <div className="cf-workflow-icon">
                  <Layers size={22} />
                </div>
                <div>
                  <strong>Configure</strong>
                  <span>Select cloud resources</span>
                </div>
              </div>

              <div className="cf-workflow-arrow">
                <ArrowRight size={18} />
              </div>

              <div className="cf-workflow-step">
                <div className="cf-workflow-icon">
                  <Activity size={22} />
                </div>
                <div>
                  <strong>Plan & Review</strong>
                  <span>Review Terraform changes</span>
                </div>
              </div>

              <div className="cf-workflow-arrow">
                <ArrowRight size={18} />
              </div>

              <div className="cf-workflow-step">
                <div className="cf-workflow-icon">
                  <Server size={22} />
                </div>
                <div>
                  <strong>Deploy</strong>
                  <span>Apply approved infrastructure</span>
                </div>
              </div>
            </div>
          </section>

          <section className="cf-quick-start">
            <div>
              <div className="cf-quick-icon">
                <Plus size={22} />
              </div>
              <div>
                <h2>Ready to build on AWS?</h2>
                <p>
                  Start by connecting your AWS account and configuring
                  your first infrastructure deployment.
                </p>
              </div>
            </div>

            <button
              onClick={() => navigate("/connect-aws")}
              className="cf-primary-button"
            >
              Get Started <ArrowRight size={17} />
            </button>
          </section>

          <footer className="cf-footer">
            CloudForge · AWS Infrastructure Management Platform
          </footer>
        </div>
      </main>
    </div>
  );
}
