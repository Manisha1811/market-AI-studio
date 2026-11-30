"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { Field, Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { FormAlert, PasswordInput, SubmitButton } from "@/components/auth/form-bits";
import { resendConfirmationAction, signUpAction, type AuthState } from "../actions";

export function SignupForm() {
  const [state, action] = useActionState<AuthState, FormData>(signUpAction, {});
  const [resend, resendAction, resending] = useActionState<AuthState, FormData>(resendConfirmationAction, {});
  const e = state.errors ?? {};

  if (state.ok) {
    return (
      <div className="space-y-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand"><MailCheck className="h-7 w-7" /></span>
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Check your email</h1>
          <p className="mt-2 text-muted">
            We sent a confirmation link to <strong className="text-ink">{state.email}</strong>. Click it to activate your account and set up your business.
          </p>
        </div>
        {resend.message && <FormAlert tone={resend.ok ? "success" : "danger"}>{resend.message}</FormAlert>}
        <form action={resendAction}>
          <input type="hidden" name="email" value={state.email} />
          <Button type="submit" variant="secondary" disabled={resending}>{resending ? "Sending…" : "Resend the email"}</Button>
        </form>
        <p className="text-sm text-muted">Wrong address? <a href="/signup" className="font-medium text-brand hover:underline">Start again</a></p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-2 text-muted">Free to start. Your AI marketing team is two minutes away.</p>
      </div>
      {state.message && <FormAlert>{state.message}</FormAlert>}
      <form action={action} noValidate className="space-y-4">
        <Field label="Your name" htmlFor="fullName" error={e.fullName}>
          <Input id="fullName" name="fullName" autoComplete="name" defaultValue={state.values?.fullName} aria-invalid={!!e.fullName} required />
        </Field>
        <Field label="Email" htmlFor="email" error={e.email}>
          <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} aria-invalid={!!e.email} required />
        </Field>
        <Field label="Password" htmlFor="password" error={e.password} hint="At least 8 characters, with a letter and a number.">
          <PasswordInput id="password" name="password" autoComplete="new-password" aria-invalid={!!e.password} required />
        </Field>
        <Field label="Confirm password" htmlFor="confirmPassword" error={e.confirmPassword}>
          <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" aria-invalid={!!e.confirmPassword} required />
        </Field>
        <div>
          <label className="flex items-start gap-2.5 text-sm text-muted">
            <input type="checkbox" name="terms" className="mt-0.5 h-4 w-4 rounded border-border accent-[rgb(var(--brand))]" aria-invalid={!!e.terms} />
            <span>I agree to the Terms of Service and Privacy Policy.</span>
          </label>
          {e.terms && <p role="alert" className="mt-1 text-xs text-danger">{e.terms}</p>}
        </div>
        <SubmitButton pendingText="Creating your account…">Create account</SubmitButton>
      </form>
      <p className="text-center text-sm text-muted">
        Already have an account? <Link href="/login" className="font-medium text-brand hover:underline">Log in</Link>
      </p>
    </div>
  );
}
