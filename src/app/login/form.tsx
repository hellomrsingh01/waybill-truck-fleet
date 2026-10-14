"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient, setSessionOnly } from "@/lib/supabase/client";

type Mode = "signin" | "reset";
type BtnState = "idle" | "loading" | "done";

export function LoginForm({
  next,
  onSending,
}: {
  /** Already validated on the server by safeNext. */
  next: string;
  onSending: (v: boolean) => void;
}) {
  const router = useRouter();

  const [mode, setMode] = React.useState<Mode>("signin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [remember, setRemember] = React.useState(true);
  const [reveal, setReveal] = React.useState(false);
  const [state, setState] = React.useState<BtnState>("idle");
  const [emailErr, setEmailErr] = React.useState("");
  const [pwErr, setPwErr] = React.useState("");
  const [note, setNote] = React.useState("");
  const [shake, setShake] = React.useState<"email" | "pw" | null>(null);

  const emailRef = React.useRef<HTMLInputElement>(null);
  const pwRef = React.useRef<HTMLInputElement>(null);
  const busy = state !== "idle";

  function fail(which: "email" | "pw", message: string) {
    if (which === "email") setEmailErr(message);
    else setPwErr(message);
    setShake(null);
    requestAnimationFrame(() => setShake(which));
    (which === "email" ? emailRef : pwRef).current?.focus();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;

    const value = email.trim();
    setEmailErr("");
    setPwErr("");
    setNote("");

    if (!value) return fail("email", "Enter your email address.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      return fail("email", "That email address doesn’t look right.");
    }

    const supabase = createClient();

    if (mode === "reset") {
      setState("loading");
      const { error } = await supabase.auth.resetPasswordForEmail(value, {
        redirectTo: `${location.origin}/reset-password`,
      });
      setState("idle");
      if (error) return fail("email", error.message);
      // Deliberately the same answer either way: telling a stranger which
      // addresses exist is a free list of who to attack.
      setNote(`If ${value} has an account, a reset link is on its way.`);
      return;
    }

    if (!password) return fail("pw", "Enter your password.");

    setState("loading");
    onSending(true); // the truck pulls away while the request is in flight

    const [{ error }] = await Promise.all([
      supabase.auth.signInWithPassword({ email: value, password }),
      new Promise((r) => setTimeout(r, 900)), // let it clear the screen
    ]);

    if (error) {
      onSending(false);
      setState("idle");
      return fail("pw", error.message);
    }

    // Declining to be remembered re-issues the auth cookies without an expiry,
    // so closing the browser signs you out. See setSessionOnly for why this
    // cannot simply be a cookie option.
    setSessionOnly(!remember);

    setState("done");
    await new Promise((r) => setTimeout(r, 900));
    router.push(next);
    router.refresh();
  }

  return (
    <section className="lg-card" aria-labelledby="lg-title">
      <div className="lg-brand">
        <span className="lg-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2.8 20.2 7.3v9.4L12 21.2 3.8 16.7V7.3Z" />
            <path d="M3.8 7.3 12 11.8l8.2-4.5M12 11.8v9.4M7.9 5l8.2 4.6" />
          </svg>
        </span>
        <span>
          <span className="lg-brand-name">Waybill</span>
          <span className="lg-brand-sub">Freight operations</span>
        </span>
      </div>

      <h1 className="lg-title" id="lg-title">
        {mode === "signin" ? "Welcome back" : "Reset your password"}
      </h1>
      <p className="lg-sub">
        {mode === "signin"
          ? "Dispatch, costs and the partner ledger — sign in to your fleet."
          : "Enter the address you sign in with and we’ll send a link to set a new password."}
      </p>

      <form className="lg-form" onSubmit={submit} noValidate>
        <div className={`lg-field${emailErr ? " is-invalid" : ""}${shake === "email" ? " is-shaking" : ""}`}>
          <div className="lg-control">
            <svg className="lg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
              <path d="m3.8 7 8.2 6 8.2-6" />
            </svg>
            <input
              ref={emailRef}
              className="lg-input"
              id="lg-id"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder=" "
              value={email}
              disabled={busy}
              aria-invalid={Boolean(emailErr)}
              aria-describedby="lg-id-err"
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailErr) setEmailErr("");
              }}
            />
            <label className="lg-label" htmlFor="lg-id">Email address</label>
          </div>
          <p className="lg-error" id="lg-id-err">{emailErr}</p>
        </div>

        {mode === "signin" ? (
          <div className={`lg-field${pwErr ? " is-invalid" : ""}${shake === "pw" ? " is-shaking" : ""}`}>
            <div className="lg-control">
              <svg className="lg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
              </svg>
              <input
                ref={pwRef}
                className="lg-input has-toggle"
                id="lg-pw"
                name="password"
                type={reveal ? "text" : "password"}
                autoComplete="current-password"
                placeholder=" "
                value={password}
                disabled={busy}
                aria-invalid={Boolean(pwErr)}
                aria-describedby="lg-pw-err"
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (pwErr) setPwErr("");
                }}
              />
              <label className="lg-label" htmlFor="lg-pw">Password</label>
              <button
                className={`lg-eye${reveal ? " is-on" : ""}`}
                type="button"
                aria-label={reveal ? "Hide password" : "Show password"}
                aria-pressed={reveal}
                aria-controls="lg-pw"
                onClick={() => setReveal((v) => !v)}
              >
                <svg className="i-show" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <svg className="i-hide" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 3l18 18" />
                  <path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.1 3.9M6.6 6.6C4 8.3 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.3-.5 4.6-1.3" />
                  <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                </svg>
              </button>
            </div>
            <p className="lg-error" id="lg-pw-err">{pwErr}</p>
          </div>
        ) : null}

        <div className="lg-row">
          {mode === "signin" ? (
            <>
              <label className="lg-check">
                <input
                  type="checkbox"
                  checked={remember}
                  disabled={busy}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span className="lg-box" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                Remember me
              </label>
              <button
                className="lg-link lg-plain"
                type="button"
                onClick={() => {
                  setMode("reset");
                  setPwErr("");
                  setNote("");
                }}
              >
                Forgot password?
              </button>
            </>
          ) : (
            <button
              className="lg-link lg-plain"
              type="button"
              onClick={() => {
                setMode("signin");
                setEmailErr("");
                setNote("");
              }}
            >
              ← Back to sign in
            </button>
          )}
        </div>

        <button className="lg-btn" type="submit" data-state={state} aria-disabled={busy} aria-busy={state === "loading"}>
          <span className="lg-btn-idle">
            {mode === "signin" ? "Log In" : "Send reset link"}
            <svg className="lg-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
          <span className="lg-btn-loading">
            <span className="lg-spin" aria-hidden="true" />
            {mode === "signin" ? "Signing in…" : "Sending…"}
          </span>
          <span className="lg-btn-done">
            <svg className="lg-tick" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            Delivered!
          </span>
        </button>
      </form>

      {note ? <p className="lg-note">{note}</p> : null}

      <p className="lg-sr" role="status" aria-live="polite">
        {state === "loading" ? "Signing you in…" : state === "done" ? "Signed in. Opening your dashboard." : note || emailErr || pwErr}
      </p>
    </section>
  );
}
