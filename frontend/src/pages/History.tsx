
import { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Cloud,
  Boxes,
  Clock,
  History as HistoryIcon,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
} from "lucide-react";

import {
  getInfrastructureHistory,
  type InfrastructureHistoryItem,
  getProfile,
  logoutUser,
} from "../services/api";

export default function History() {
  const navigate = useNavigate();

  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [items, setItems] = useState<InfrastructureHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  async function loadHistory() {
    try {
      setLoading(true);
      setError("");
      const data = await getInfrastructureHistory();
      setItems(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load deployment history"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    getProfile()
      .then(setUser)
      .catch(() => {
        logoutUser();
        navigate("/login");
      });

    loadHistory();
  }, [navigate]);

  function handleLogout() {
    logoutUser();
    navigate("/login");
  }

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const query = search.toLowerCase();

      const matchesSearch =
        item.project_name.toLowerCase().includes(query) ||
        item.region.toLowerCase().includes(query) ||
        item.request_id.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [items, search, statusFilter]);

  const successfulCount = items.filter(
    (item) => item.status === "applied"
  ).length;

  const pendingCount = items.filter((item) =>
    ["pending_review", "plan_ready", "approved", "applying"].includes(item.status)
  ).length;

  const failedCount = items.filter((item) =>
    ["plan_failed", "apply_failed"].includes(item.status)
  ).length;

  function formatDate(date: string | null) {
    if (!date) return "Unavailable";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getStatus(status: string) {
    const statusMap: Record<string, { label: string; className: string }> = {
      pending_review: { label: "Pending Review", className: "hst-pending" },
      plan_ready: { label: "Plan Ready", className: "hst-ready" },
      approved: { label: "Approved", className: "hst-approved" },
      applying: { label: "Deploying", className: "hst-running" },
      applied: { label: "Deployed", className: "hst-success" },
      plan_failed: { label: "Plan Failed", className: "hst-failed" },
      apply_failed: { label: "Deploy Failed", className: "hst-failed" },
    };

    return statusMap[status] || {
      label: status.replaceAll("_", " "),
      className: "hst-pending",
    };
  }

   const navigation = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "AWS Connection", path: "/connect-aws", icon: Cloud },
  { label: "Create Infrastructure", path: "/infrastructure", icon: Server },
  {
    label: "AWS Resource Inventory",
    path: "/resources",
    icon: Boxes,
  },
  { label: "Deployment History", path: "/history", icon: HistoryIcon },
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
          {user && (
            <div className="cf-user-card">
              <div className="cf-avatar">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="cf-user-info">
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
            </div>
          )}

          <button className="cf-logout" onClick={handleLogout}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <main className="cf-main">
        <header className="cf-topbar">
          <div className="cf-breadcrumb">
            <HistoryIcon size={17} />
            <span>Deployment History</span>
          </div>

          <div className="cf-workspace">
            <span className="cf-online-dot" />
            <span>AWS Workspace</span>
            <div className="cf-top-avatar">
              {user?.name.charAt(0).toUpperCase() || "C"}
            </div>
          </div>
        </header>

        <div className="cf-content hst-content">
          <section className="hst-heading">
            <div>
              <div className="cf-eyebrow">
                <Activity size={15} />
                CLOUD OPERATIONS
              </div>
              <h1>Deployment History</h1>
              <p>
                Monitor your infrastructure requests and track deployment
                progress across your AWS workspace.
              </p>
            </div>

            <button
              className="hst-refresh"
              onClick={loadHistory}
              disabled={loading}
            >
              <RefreshCw size={16} className={loading ? "hst-spinning" : ""} />
              Refresh
            </button>
          </section>

          <section className="hst-stats">
            <div className="hst-stat-card">
              <div className="hst-stat-icon purple">
                <Server size={22} />
              </div>
              <div>
                <span>Total Requests</span>
                <strong>{items.length}</strong>
                <small>All infrastructure requests</small>
              </div>
            </div>

            <div className="hst-stat-card">
              <div className="hst-stat-icon green">
                <ShieldCheck size={22} />
              </div>
              <div>
                <span>Successful Deployments</span>
                <strong>{successfulCount}</strong>
                <small>Successfully applied</small>
              </div>
            </div>

            <div className="hst-stat-card">
              <div className="hst-stat-icon orange">
                <Clock size={22} />
              </div>
              <div>
                <span>Pending Requests</span>
                <strong>{pendingCount}</strong>
                <small>Awaiting completion</small>
              </div>
            </div>

            <div className="hst-stat-card">
              <div className="hst-stat-icon red">
                <Activity size={22} />
              </div>
              <div>
                <span>Failed Requests</span>
                <strong>{failedCount}</strong>
                <small>Require attention</small>
              </div>
            </div>
          </section>

          <section className="hst-panel">
            <div className="hst-panel-header">
              <div>
                <h2>Infrastructure Requests</h2>
                <p>View and manage your deployment records.</p>
              </div>

              <button
                className="hst-create-button"
                onClick={() => navigate("/infrastructure")}
              >
                <Server size={16} />
                New Deployment
              </button>
            </div>

            <div className="hst-toolbar">
              <div className="hst-search">
                <Search size={17} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search project, region or request ID..."
                />
              </div>

              <select
                className="hst-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="pending_review">Pending Review</option>
                <option value="plan_ready">Plan Ready</option>
                <option value="approved">Approved</option>
                <option value="applying">Deploying</option>
                <option value="applied">Deployed</option>
                <option value="plan_failed">Plan Failed</option>
                <option value="apply_failed">Deploy Failed</option>
              </select>
            </div>

            {loading ? (
              <div className="hst-state">
                <RefreshCw size={25} className="hst-spinning" />
                <p>Loading your deployment records...</p>
              </div>
            ) : error ? (
              <div className="hst-state hst-error">
                <Activity size={27} />
                <h3>Unable to load history</h3>
                <p>{error}</p>
                <button onClick={loadHistory}>Try Again</button>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="hst-state">
                <div className="hst-empty-icon">
                  <HistoryIcon size={30} />
                </div>
                <h3>No deployment requests found</h3>
                <p>
                  {items.length === 0
                    ? "Your infrastructure deployment records will appear here."
                    : "Try changing your search or status filter."}
                </p>
                {items.length === 0 && (
                  <button
                    className="hst-create-button"
                    onClick={() => navigate("/infrastructure")}
                  >
                    Create Your First Deployment <ArrowRight size={16} />
                  </button>
                )}
              </div>
            ) : (
              <div className="hst-table-wrapper">
                <table className="hst-table">
                  <thead>
                    <tr>
                      <th>PROJECT</th>
                      <th>REGION</th>
                      <th>CREATED</th>
                      <th>STATUS</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredItems.map((item) => {
                      const status = getStatus(item.status);

                      return (
                        <tr key={item.request_id}>
                          <td>
                            <div className="hst-project">
                              <div className="hst-project-icon">
                                <Server size={18} />
                              </div>
                              <div>
                                <strong>{item.project_name}</strong>
                                <span>
                                  ID: {item.request_id.slice(0, 12)}...
                                </span>
                              </div>
                            </div>
                          </td>

                          <td>
                            <span className="hst-region">
                              {item.region}
                            </span>
                          </td>

                          <td>{formatDate(item.created_at)}</td>

                          <td>
                            <span className={`hst-status ${status.className}`}>
                              <span className="hst-status-dot" />
                              {status.label}
                            </span>
                          </td>

                          <td>
                            <button
                              className="hst-view-button"
                              onClick={() =>
                                navigate(`/infrastructure/${item.request_id}`)
                              }
                            >
                              View Details <ArrowRight size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {!loading && !error && filteredItems.length > 0 && (
              <div className="hst-table-footer">
                <span>
                  Showing <strong>{filteredItems.length}</strong> of{" "}
                  <strong>{items.length}</strong> requests
                </span>
                <span>Sorted by latest request</span>
              </div>
            )}
          </section>

          <footer className="cf-footer">
            CloudForge · AWS Infrastructure Management Platform
          </footer>
        </div>
      </main>
    </div>
  );
}
