
import { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock,
  Cloud,
  Database,
  Globe,
  HardDrive,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Network,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
} from "lucide-react";

import {
  getAWSResources,
  getProfile,
  logoutUser,
  type AWSResource,
  type AWSResourceInventory,
} from "../services/api";

const REGIONS = [
  { value: "ap-south-1", label: "Asia Pacific (Mumbai)" },
  { value: "ap-south-2", label: "Asia Pacific (Hyderabad)" },
  { value: "us-east-1", label: "US East (N. Virginia)" },
  { value: "us-west-2", label: "US West (Oregon)" },
  { value: "eu-west-1", label: "Europe (Ireland)" },
  { value: "eu-central-1", label: "Europe (Frankfurt)" },
];

const SERVICE_ICONS: Record<string, any> = {
  EC2: Server,
  VPC: Network,
  Subnet: Network,
  RDS: Database,
  Lambda: Cloud,
  ELB: Globe,
  S3: HardDrive,
};

export default function ResourceInventory() {
  const navigate = useNavigate();

  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [region, setRegion] = useState("ap-south-1");
  const [inventory, setInventory] = useState<AWSResourceInventory | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [serviceFilter, setServiceFilter] = useState("All");
  const [search, setSearch] = useState("");

  async function scanResources() {
    try {
      setLoading(true);
      setError("");

      const result = await getAWSResources(region);
      setInventory(result);
      setServiceFilter("All");
      setSearch("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to scan AWS resources"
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

    scanResources();
  }, [navigate]);

  function handleLogout() {
    logoutUser();
    navigate("/login");
  }

  const resources = inventory?.resources ?? [];

  const services = useMemo(
    () => ["All", ...Array.from(new Set(resources.map((r) => r.service)))],
    [resources]
  );

  const filteredResources = useMemo(() => {
    return resources.filter((resource) => {
      const matchesService =
        serviceFilter === "All" || resource.service === serviceFilter;

      const query = search.toLowerCase();

      const matchesSearch =
        resource.name.toLowerCase().includes(query) ||
        resource.resource_id.toLowerCase().includes(query) ||
        resource.resource_type.toLowerCase().includes(query);

      return matchesService && matchesSearch;
    });
  }, [resources, serviceFilter, search]);

  const serviceCounts = useMemo(() => {
    return resources.reduce<Record<string, number>>((counts, resource) => {
      counts[resource.service] = (counts[resource.service] || 0) + 1;
      return counts;
    }, {});
  }, [resources]);

  const availableCount = resources.filter((resource) =>
    ["available", "running", "active"].includes(resource.status.toLowerCase())
  ).length;

  function getServiceIcon(service: string) {
    const Icon = SERVICE_ICONS[service] || Boxes;
    return <Icon size={19} />;
  }

  function getStatusClass(status: string) {
    const value = status.toLowerCase();

    if (["available", "running", "active"].includes(value)) {
      return "ri-status-active";
    }

    if (["pending", "creating", "provisioning"].includes(value)) {
      return "ri-status-pending";
    }

    if (["failed", "stopped", "terminated", "deleting"].includes(value)) {
      return "ri-status-inactive";
    }

    return "ri-status-neutral";
  }

  const navigation = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "AWS Connection", path: "/connect-aws", icon: Cloud },
    { label: "Create Infrastructure", path: "/infrastructure", icon: Server },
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
            <Boxes size={17} />
            <span>AWS Resource Inventory</span>
          </div>

          <div className="cf-workspace">
            <span className="cf-online-dot" />
            <span>AWS Workspace</span>
            <div className="cf-top-avatar">
              {user?.name.charAt(0).toUpperCase() || "C"}
            </div>
          </div>
        </header>

        <div className="cf-content ri-content">
          <section className="ri-heading">
            <div>
              <div className="cf-eyebrow">
                <Activity size={15} />
                CLOUD OPERATIONS
              </div>
              <h1>AWS Resource Inventory</h1>
              <p>
                Discover and monitor resources currently created in your
                connected AWS account.
              </p>
            </div>

            <button
              className="ri-scan-button"
              onClick={scanResources}
              disabled={loading}
            >
              {loading ? (
                <Loader2 size={17} className="ri-spin" />
              ) : (
                <RefreshCw size={17} />
              )}
              {loading ? "Scanning..." : "Scan AWS Account"}
            </button>
          </section>

          <section className="ri-control-panel">
            <div className="ri-region-control">
              <label htmlFor="ri-region">AWS REGION</label>
              <div className="ri-select-wrap">
                <Globe size={17} />
                <select
                  id="ri-region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                >
                  {REGIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ri-readonly">
              <ShieldCheck size={17} />
              <div>
                <strong>Read-only discovery</strong>
                <span>CloudForge will not modify your AWS resources</span>
              </div>
            </div>
          </section>

          {error && (
            <div className="ri-error">
              <AlertCircle size={20} />
              <div>
                <strong>Resource scan failed</strong>
                <p>{error}</p>
              </div>
              <button onClick={scanResources}>Retry</button>
            </div>
          )}

          <section className="ri-stats">
            <div className="ri-stat-card">
              <div className="ri-stat-icon purple">
                <Boxes size={21} />
              </div>
              <div className="ri-stat-info">
                <span>Total Resources</span>
                <strong>{inventory?.total_resources ?? "--"}</strong>
                <small>Discovered in this scan</small>
              </div>
              <div className="ri-stat-decoration">
                <Boxes size={54} />
              </div>
            </div>

            <div className="ri-stat-card">
              <div className="ri-stat-icon blue">
                <Cloud size={21} />
              </div>
              <div className="ri-stat-info">
                <span>AWS Services</span>
                <strong>{inventory ? Object.keys(serviceCounts).length : "--"}</strong>
                <small>Services with resources</small>
              </div>
              <div className="ri-stat-decoration">
                <Cloud size={54} />
              </div>
            </div>

            <div className="ri-stat-card">
              <div className="ri-stat-icon green">
                <CheckCircle2 size={21} />
              </div>
              <div className="ri-stat-info">
                <span>Available Resources</span>
                <strong>{inventory ? availableCount : "--"}</strong>
                <small>Running, active or available</small>
              </div>
              <div className="ri-stat-decoration">
                <CheckCircle2 size={54} />
              </div>
            </div>
          </section>

          <section className="ri-panel">
            <div className="ri-panel-header">
              <div>
                <div className="ri-panel-title">
                  <h2>Discovered Resources</h2>
                  {inventory && (
                    <span className="ri-count-badge">
                      {resources.length}
                    </span>
                  )}
                </div>
                <p>
                  {inventory
                    ? `Account: ${inventory.account_id} · Region: ${inventory.region_scanned}`
                    : "Scan your connected AWS account to view resources."}
                </p>
              </div>

              <div className="ri-search">
                <Search size={17} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search resources..."
                />
              </div>
            </div>

            <div className="ri-filter-row">
              <div className="ri-filter-label">FILTER BY SERVICE</div>
              <div className="ri-filters">
                {services.map((service) => (
                  <button
                    key={service}
                    className={`ri-filter ${
                      serviceFilter === service ? "active" : ""
                    }`}
                    onClick={() => setServiceFilter(service)}
                  >
                    {service}
                    <span>
                      {service === "All"
                        ? resources.length
                        : serviceCounts[service] || 0}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="ri-table-wrap">
              <table className="ri-table">
                <thead>
                  <tr>
                    <th>RESOURCE</th>
                    <th>SERVICE</th>
                    <th>RESOURCE ID</th>
                    <th>REGION</th>
                    <th>STATUS</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="ri-empty">
                        <Loader2 size={27} className="ri-spin" />
                        <strong>Scanning your AWS account...</strong>
                        <span>Retrieving resource information from AWS</span>
                      </td>
                    </tr>
                  ) : filteredResources.length > 0 ? (
                    filteredResources.map((resource: AWSResource, index) => (
                      <tr key={`${resource.resource_id}-${index}`}>
                        <td>
                          <div className="ri-resource">
                            <div className="ri-resource-icon">
                              {getServiceIcon(resource.service)}
                            </div>
                            <div>
                              <strong>{resource.name}</strong>
                              <span>{resource.resource_type}</span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className="ri-service-tag">
                            {resource.service}
                          </span>
                        </td>

                        <td>
                          <code className="ri-resource-id">
                            {resource.resource_id}
                          </code>
                        </td>

                        <td>
                          <span className="ri-region-value">
                            <Globe size={14} />
                            {resource.region}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`ri-status ${getStatusClass(
                              resource.status
                            )}`}
                          >
                            <span />
                            {resource.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="ri-empty">
                        <div className="ri-empty-icon">
                          <Boxes size={30} />
                        </div>
                        <strong>No resources found</strong>
                        <span>
                          {inventory
                            ? "Try changing your search or service filter."
                            : "Scan your AWS account to discover resources."}
                        </span>
                        {inventory && resources.length === 0 && (
                          <small>
                            No supported resources were returned in this scan.
                          </small>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {!loading && inventory && (
              <div className="ri-table-footer">
                <span>
                  Showing <strong>{filteredResources.length}</strong> of{" "}
                  <strong>{resources.length}</strong> resources
                </span>
                <span>
                  <Clock size={14} />
                  Latest scan results
                </span>
              </div>
            )}
          </section>

          <div className="ri-note">
            <ShieldCheck size={18} />
            <p>
              <strong>Read-only inventory:</strong> This feature does not
              create, modify, or delete AWS resources. Regional resources are
              scanned only in the selected region; S3 buckets are listed
              account-wide.
            </p>
          </div>

          <footer className="cf-footer">
            CloudForge · AWS Infrastructure Management Platform
          </footer>
        </div>
      </main>
    </div>
  );
}
