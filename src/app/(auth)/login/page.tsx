import type { Metadata } from "next";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Log in" };

const NOTICES: Record<string, { tone: "danger" | "success"; text: string }> = {
  link: { tone: "danger", text: "That link has expired or was already used. Log in, or sign up again to get a new one." },
  "reset-link": { tone: "danger", text: "That password reset link has expired. Please request a new one." },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const notice = sp.error ? NOTICES[sp.error] ?? NOTICES.link : sp.signedout ? { tone: "success" as const, text: "You've been signed out." } : undefined;
  return <LoginForm next={sp.next ?? "/"} notice={notice} />;
}
