import type { Metadata } from "next";
import { SetPasswordForm } from "@/features/auth/set-password-form";

export const metadata: Metadata = { title: "Set a new password" };

/** /set-password?token=... — link generated in the platform portal for an institute admin. */
export default async function SetPasswordPage(props: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await props.searchParams;
  return <SetPasswordForm token={typeof token === "string" ? token : ""} />;
}
