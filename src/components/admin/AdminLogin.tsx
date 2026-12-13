"use client";
import { useState } from "react";
import { Logo } from "@/components/brand/Logo";

export function AdminLogin({ configured }: { configured: boolean }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Login failed");
      window.location.reload();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <main id="main" className="flex min-h-dvh items-center justify-center px-4">
      <form onSubmit={submit} className="glass w-full max-w-sm rounded-3xl p-8">
        <Logo variant="stacked" className="mx-auto w-40" />
        <h1 className="mt-6 font-display text-2xl font-bold">Mission Control</h1>
        <p className="mt-1 text-sm text-silver">Organiser access only.</p>
        {!configured ? (
          <p role="alert" className="mt-6 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm">
            Admin login is not configured yet. Set <code>ADMIN_PASSWORD</code> (12+ characters) and <code>ADMIN_SESSION_SECRET</code> (32+ characters) in the environment.
          </p>
        ) : (
          <>
            <label className="label mt-6" htmlFor="pw">Organiser password</label>
            <input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
            {error && <p role="alert" className="mt-3 text-sm text-[#ff8b98]">{error}</p>}
            <button type="submit" disabled={busy || !password} className="btn-primary mt-6 w-full">{busy ? "Verifying…" : "Enter mission control"}</button>
          </>
        )}
      </form>
    </main>
  );
}
