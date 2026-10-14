import type { Metadata } from "next";

/**
 * The operator console shares the root layout's fonts and theme, but nothing
 * else: no tenant shell, no tenant navigation. The Toaster comes from the root
 * layout — a second one here would render duplicate toasts.
 */
export const metadata: Metadata = {
  title: "Waybill Platform · Operator console",
  description: "Provision and administer the haulage companies on the platform.",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
