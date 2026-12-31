import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  Boxes,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Modal, Spinner } from "./ui";
import type { ApiClient } from "../services/api";
import type { User } from "../types";
export default function AuthModal({
  api,
  onClose,
  onSuccess,
}: {
  api: ApiClient;
  onClose: () => void;
  onSuccess: (user: User) => void;
}) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await api.authenticate(mode, email, password);
      onSuccess(result.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={
        mode === "register"
          ? "Make every fulfillment dollar count."
          : "Welcome back."
      }
      subtitle={
        mode === "register"
          ? "Your first invoice audit is free. No credit card required."
          : "Sign in to your FulfillAudit workspace."
      }
      onClose={onClose}
    >
      <div className="auth-brand">
        <Boxes size={27} />
      </div>
      <div className="auth-tabs">
        <button
          className={mode === "register" ? "selected" : ""}
          onClick={() => {
            setMode("register");
            setError("");
          }}
        >
          Create account
        </button>
        <button
          className={mode === "login" ? "selected" : ""}
          onClick={() => {
            setMode("login");
            setError("");
          }}
        >
          Log in
        </button>
      </div>
      <form onSubmit={submit} className="form-stack">
        <label>
          Work email
          <div className="input-with-icon">
            <Mail size={16} />
            <input
              autoComplete="email"
              type="email"
              required
              placeholder="you@yourbrand.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </label>
        <label>
          Password
          <div className="input-with-icon">
            <LockKeyhole size={16} />
            <input
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
              type="password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </label>
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
        <button className="btn-primary full-width" disabled={busy}>
          {busy ? <Spinner /> : null}
          {mode === "register"
            ? "Create your workspace"
            : "Log in to workspace"}
          <ArrowRight size={16} />
        </button>
      </form>
      {api.isDemoMode && (
        <p className="form-note demo-note">
          Demo sign-in is simulated. Use any email and a test password;
          passwords are never stored. Your sample workspace is saved in this
          browser.
        </p>
      )}
      <div className="auth-trust">
        <ShieldCheck size={15} />
        No customer PII. No credit card. No guesswork.
      </div>
    </Modal>
  );
}
