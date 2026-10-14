import type { Metadata } from "next";
import { Toaster } from "sonner";
import { poppins } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Waybill · Freight Operations",
  description:
    "Dispatch, costs and a partner ledger neither partner can quietly change.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={poppins.variable} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        {/* Two things that must be decided before the first paint, so they
            cannot be decided while rendering: the app's light/dark theme, and
            the sign-in page's sky. The sky follows the visitor's clock — a
            server render would use the server's — and lives here rather than
            on the login route because a <script> inside a React component
            does not run on a client-side navigation into that route. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              `(function(){try{var t=localStorage.getItem('wb-theme');` +
              `var m=window.matchMedia('(prefers-color-scheme: dark)').matches;` +
              `if(t==='dark'||(!t&&m))document.documentElement.classList.add('dark');}catch(e){}` +
              `try{var q=new URLSearchParams(location.search).get('sky');var h=new Date().getHours();` +
              `document.documentElement.dataset.sky=(q==='day'||q==='night')?q:(h>=6&&h<18?'day':'night');}` +
              `catch(e){document.documentElement.dataset.sky='night'}})();`,
          }}
        />
      </head>
      {/* Browser extensions stamp attributes onto <body> before React
          hydrates — Grammarly writes data-gr-ext-installed and
          data-new-gr-c-s-check-loaded, password managers and dark-mode
          extensions do the same — and React reports every one as a mismatch.
          `suppressHydrationWarning` only covers the element it is on, not its
          descendants, so the one on <html> does not reach here. This hides
          nothing of ours: no app code writes to document.body. */}
      <body className="antialiased" suppressHydrationWarning>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "var(--surface-raised)",
              color: "var(--text)",
              border: "1px solid var(--line)",
            },
          }}
        />
      </body>
    </html>
  );
}
