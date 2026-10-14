"use client";

import * as React from "react";
import { LoginForm } from "./form";
import { useSky } from "./sky";

/** Holds the one piece of state the scene and the card share: whether the
 *  truck is pulling away. The sky and the street are passed in already
 *  rendered, so several hundred SVG nodes stay out of the client bundle. */
export function LoginShell({
  sky,
  scene,
  next,
}: {
  sky: React.ReactNode;
  scene: React.ReactNode;
  next: string;
}) {
  const [sending, setSending] = React.useState(false);
  useSky();

  return (
    <div className={`lg-root${sending ? " is-sending" : ""}`}>
      {sky}
      <main className="lg-main">
        <LoginForm next={next} onSending={setSending} />
      </main>
      {scene}
    </div>
  );
}
