"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      window.location.href = "/";
      return;
    }
    const body = await res.json().catch(() => ({}));
    setError(body.error ?? "Login failed");
    setBusy(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <form onSubmit={onSubmit} className="w-full max-w-[320px] space-y-4">
        <h1 className="text-[24px] font-semibold">JobPilot</h1>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoFocus required autoComplete="current-password" />
        </div>
        {error && <p className="text-[13px] text-[#B42318]" role="alert">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Checking…" : "Sign in"}
        </Button>
      </form>
    </main>
  );
}
