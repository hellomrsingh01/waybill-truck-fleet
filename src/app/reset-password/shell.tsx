"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useSky } from "../login/sky";
import "../login/login.css";

/* Supabase puts the recovery token in the URL fragment and the client library
   exchanges it for a session as soon as it loads. Until that has happened
   there is nothing to update, so the card waits rather than offering a form
   that would fail. */
type Phase = "checking" | "ready" | "invalid" | "saving" | "done";

export function ResetShell({ sky }: { sky: React.ReactNode }) {
  const router = useRouter();
  useSky();
  const [phase, setPhase] = React.useState<Phase>("checking");
  const [forced, setForced] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [reveal, setReveal] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    const supabase = createClient();
    let done = false;

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        done = true;
        setPhase("ready");
      }
    });

    // A link that has already been used, or has expired, produces no session.
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        done = true;
        // An owner the operator created is sent here by the middleware rather
        // than by a reset link; the wording should say so.
        setForced(Boolean(session.user.user_metadata?.must_change_password));
        setPhase("ready");
      } else {
        setTimeout(() => {
          if (!done) setPhase("invalid");
        }, 1200);
      }
    });

    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");

    setPhase("saving");
    // Clearing the flag in the same call as the password means the two cannot
    // fall out of step — there is no window where the password is theirs but
    // the middleware still bounces them back here.
    const { error: err } = await createClient().auth.updateUser({
      password,
      data: { must_change_password: false },
    });
    if (err) {
      setPhase("ready");
      setError(err.message);
      return;
    }
    setPhase("done");
    setTimeout(() => {
      router.push("/");
      router.refresh();
    }, 1400);
  }

  return (
    <div className="lg-root is-plain">
      {sky}
      <main className="lg-main">
        <section className="lg-card" aria-labelledby="rs-title">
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

          <h1 className="lg-title" id="rs-title">
            {phase === "invalid"
              ? "That link has expired"
              : forced
                ? "Choose your password"
                : "Set a new password"}
          </h1>
          <p className="lg-sub">
            {phase === "checking"
              ? "One moment…"
              : phase === "invalid"
                ? "Reset links can only be used once, and they lapse after an hour."
                : forced
                  ? "Your account was opened with a password set by Waybill. Pick your own now — the old one stops working, and nobody else will know this one."
                  : "Choose something you have not used here before."}
          </p>

          {phase === "invalid" ? (
            <p className="lg-foot">
              <Link className="lg-link" href="/login">← Back to sign in</Link>
            </p>
          ) : phase === "checking" ? (
            <div className="lg-wait" aria-hidden="true"><span className="lg-spin" /></div>
          ) : (
            <form className="lg-form" onSubmit={submit} noValidate>
              <div className={`lg-field${error ? " is-invalid" : ""}`}>
                <div className="lg-control">
                  <svg className="lg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
                  </svg>
                  <input
                    className="lg-input has-toggle"
                    id="rs-pw"
                    type={reveal ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder=" "
                    value={password}
                    disabled={phase !== "ready"}
                    onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  />
                  <label className="lg-label" htmlFor="rs-pw">New password</label>
                  <button
                    className={`lg-eye${reveal ? " is-on" : ""}`}
                    type="button"
                    aria-label={reveal ? "Hide password" : "Show password"}
                    aria-pressed={reveal}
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
              </div>

              <div className={`lg-field${error ? " is-invalid" : ""}`}>
                <div className="lg-control">
                  <svg className="lg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  <input
                    className="lg-input"
                    id="rs-pw2"
                    type={reveal ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder=" "
                    value={confirm}
                    disabled={phase !== "ready"}
                    onChange={(e) => { setConfirm(e.target.value); setError(""); }}
                  />
                  <label className="lg-label" htmlFor="rs-pw2">Confirm password</label>
                </div>
                <p className="lg-error">{error}</p>
              </div>

              <button
                className="lg-btn"
                type="submit"
                data-state={phase === "saving" ? "loading" : phase === "done" ? "done" : "idle"}
                aria-disabled={phase !== "ready"}
                aria-busy={phase === "saving"}
              >
                <span className="lg-btn-idle">
                  Save password
                  <svg className="lg-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
                <span className="lg-btn-loading"><span className="lg-spin" aria-hidden="true" />Saving…</span>
                <span className="lg-btn-done">
                  <svg className="lg-tick" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  Saved!
                </span>
              </button>
            </form>
          )}

          <p className="lg-sr" role="status" aria-live="polite">
            {phase === "done" ? "Password saved. Opening your dashboard." : error}
          </p>
        </section>
      </main>
    </div>
  );
}
