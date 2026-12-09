import type { ReactNode } from "react";
import { Link } from "react-router-dom";
export default function AuthLayout({children}:{children:ReactNode}) {
  return <div className="product-auth">
    <header className="product-auth-header"><Link to="/login" className="product-brand"><span className="product-mark" aria-hidden="true"><i/><i/><i/></span>CloudForge<span className="product-brand-dot">.</span></Link></header>
    <main className="product-auth-main">{children}</main>
    <footer className="product-auth-footer">AWS infrastructure management</footer>
  </div>;
}
