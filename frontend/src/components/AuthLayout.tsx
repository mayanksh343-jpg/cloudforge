import type { ReactNode } from "react";
import { Cloud, ShieldCheck, Layers, Sparkles } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="forge-auth">
      <aside className="forge-auth-story">
        <div className="forge-logo"><span className="forge-logo-mark"><Cloud size={25} /></span><span>CloudForge<small>CLOUD CONTROL PLANE</small></span></div>
        <div className="forge-auth-message"><span className="forge-hero-tag"><Sparkles size={15} /> AWS / TERRAFORM / AI</span><h1>Infrastructure.<br />Under your control.</h1><p>A single workspace for planning, reviewing and provisioning AWS infrastructure.</p><div className="forge-auth-benefit"><Layers size={22} /><div><strong>Infrastructure as code</strong><small>Generate configurations with Terraform.</small></div></div><div className="forge-auth-benefit"><ShieldCheck size={22} /><div><strong>Human approval</strong><small>Review changes before deployment.</small></div></div></div>
        <span className="forge-auth-foot">CLOUDFORGE / CLOUD OPERATIONS</span>
      </aside>
      <main className="forge-auth-main">{children}</main>
    </div>
  );
}
