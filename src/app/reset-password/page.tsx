import type { Metadata } from "next";
import { Sky } from "../login/scene";
import { ResetShell } from "./shell";

export const metadata: Metadata = {
  title: "Set a new password · Waybill",
};


export default function ResetPasswordPage() {
  return (
    <>
      <ResetShell sky={<Sky />} />
    </>
  );
}
