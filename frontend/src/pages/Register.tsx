import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { registerUser } from "../services/api";
import AuthLayout from "../components/AuthLayout";

export default function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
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
      await registerUser({ name, email, password });
      navigate("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      <form className="forge-auth-form" onSubmit={submit}>
        <div className="forge-kicker">YOUR CLOUD WORKSPACE</div>
        <h2>Create your account</h2>
        <p>Get started with CloudForge.</p>
        <label htmlFor="auth-name">Full name</label><input id="auth-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Your name" />
        <label htmlFor="auth-email">Email address</label>
        <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
        <label htmlFor="auth-password">Password</label>
        <div className="forge-password"><input id="auth-password" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required placeholder="At least 8 characters" /><button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
        {error && <p className="forge-auth-error" role="alert">{error}</p>}
        <button type="submit" className="forge-auth-submit" disabled={busy}>{busy ? "Creating account…" : "Create account"} <ArrowRight size={18} /></button>
        <p className="forge-auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </form>
    </AuthLayout>
  );
}
