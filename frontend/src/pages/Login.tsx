import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { loginUser } from "../services/api";
import AuthLayout from "../components/AuthLayout";

export default function Login() {
  const navigate = useNavigate();
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await loginUser({ email, password });
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      <form className="forge-auth-form" onSubmit={submit}>
        <div className="forge-kicker">YOUR CLOUD WORKSPACE</div>
        <h2>Welcome back</h2>
        <p>Sign in to manage your infrastructure.</p>
        
        <label htmlFor="auth-email">Email address</label>
        <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
        <label htmlFor="auth-password">Password</label>
        <div className="forge-password"><input id="auth-password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}  required placeholder="Enter your password" /><button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
        {error && <p className="forge-auth-error" role="alert">{error}</p>}
        <button type="submit" className="forge-auth-submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"} <ArrowRight size={18} /></button>
        <p className="forge-auth-switch">New to CloudForge? <Link to="/register">Create an account</Link></p>
      </form>
    </AuthLayout>
  );
}
