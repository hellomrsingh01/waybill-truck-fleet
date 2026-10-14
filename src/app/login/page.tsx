import type { Metadata } from "next";
import { Sky, Scene } from "./scene";
import { LoginShell } from "./shell";
import { safeNext } from "./next-url";

export const metadata: Metadata = {
  title: "Sign in · Waybill",
};


export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <LoginShell
      next={safeNext(next)}
      sky={<Sky />}
      scene={<Scene />}
    />
  );
}
