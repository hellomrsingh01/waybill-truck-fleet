import { Suspense } from "react";
import { AccountClosedClient } from "./client";

export default function AccountClosedPage() {
  return (
    <Suspense fallback={null}>
      <AccountClosedClient />
    </Suspense>
  );
}
