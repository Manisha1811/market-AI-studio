"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, forgotSchema, loginSchema, resetSchema, signupSchema, type FieldErrors } from "@/lib/validation/auth";
import { safeNext } from "@/lib/redirects";

export type AuthState = { errors?: FieldErrors; message?: string; ok?: boolean; email?: string; values?: Record<string, string> };

async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
}

/** Turn Supabase errors into plain, helpful English. */
function friendly(message: string, status?: number): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match. Try again, or reset your password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first. Check your inbox for the link we sent.";
  if (m.includes("rate limit") || status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("password") && m.includes("weak")) return "That password is too easy to guess. Try a longer one.";
  if (m.includes("same") && m.includes("password")) return "Your new password must be different from your old one.";
  if (m.includes("fetch") || m.includes("network")) return "We couldn't reach the sign-in service. Check your connection and try again.";
  return "Something went wrong. Please try again.";
}

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function signInAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const values = { email: text(fd, "email") };
  const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const unconfirmed = error.message.toLowerCase().includes("email not confirmed");
    return { message: friendly(error.message, error.status), values, email: unconfirmed ? parsed.data.email : undefined };
  }
  redirect(safeNext(fd.get("next")));
}

export async function signUpAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const values = { fullName: text(fd, "fullName"), email: text(fd, "email") };
  const parsed = signupSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/onboarding`,
    },
  });
  if (error) return { message: friendly(error.message, error.status), values };
  // If email confirmation is switched off in Supabase, the user is signed in straight away.
  if (data.session) redirect("/onboarding");
  // Same response whether or not the email already had an account (prevents account discovery).
  return { ok: true, email: parsed.data.email };
}

export async function resendConfirmationAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = forgotSchema.safeParse({ email: fd.get("email") });
  if (!parsed.success) return { message: "That email address isn't valid." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/onboarding` },
  });
  if (error) return { message: friendly(error.message, error.status), email: parsed.data.email };
  return { ok: true, email: parsed.data.email, message: "We've sent a new confirmation link." };
}

export async function forgotPasswordAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const values = { email: text(fd, "email") };
  const parsed = forgotSchema.safeParse({ email: fd.get("email") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
  });
  if (error && (error.status === 429 || error.message.toLowerCase().includes("rate limit"))) {
    return { message: friendly(error.message, 429), values };
  }
  // Always the same answer, so nobody can check which emails have accounts.
  return { ok: true, email: parsed.data.email };
}

export async function resetPasswordAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = resetSchema.safeParse({ password: fd.get("password"), confirmPassword: fd.get("confirmPassword") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "Your reset link has expired. Please request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { message: friendly(error.message, error.status) };
  redirect("/?password=updated");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?signedout=1");
}
