"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Loader2, ArrowRight, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = React.useState("admin@waybill.app");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    // Membership is verified server-side on the console itself; a tenant user
    // who signs in here is redirected straight back out.
    router.push("/admin");
    router.refresh();
  }

  return (
    <motion.form
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={submit}
      className="flex flex-col gap-3"
    >
      <h1 className="font-display text-[1.6rem] font-bold leading-tight">
        Operator sign in
      </h1>

      <label className="mt-2 flex flex-col gap-1.5">
        <span className="font-display text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[var(--text-faint)]">
          Email
        </span>
        <input
          id="admin-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="h-10 rounded-md border bg-[var(--surface)] px-3 text-[0.9rem] outline-none transition-colors placeholder:text-[var(--text-faint)] focus:border-crit-500"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-display text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[var(--text-faint)]">
          Password
        </span>
        <input
          id="admin-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoFocus
          className="h-10 rounded-md border bg-[var(--surface)] px-3 text-[0.9rem] outline-none transition-colors focus:border-crit-500"
        />
      </label>

      {error ? (
        <p className="flex items-start gap-2 rounded-md border border-crit-500/40 bg-crit-500/10 px-3 py-2 text-[0.82rem] text-crit-600 dark:text-crit-300">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="mt-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-crit-500 text-[0.9rem] font-medium text-white transition-colors hover:bg-crit-600 disabled:opacity-50"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <>Sign in <ArrowRight className="size-4" /></>}
      </button>
    </motion.form>
  );
}
