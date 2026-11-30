"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, Input } from "@/components/ui/field";
import { FormAlert, SubmitButton } from "@/components/auth/form-bits";
import { forgotPasswordAction, type AuthState } from "../actions";

export default function ForgotPasswordPage() {
  const [state, action] = useActionState<AuthState, FormData>(forgotPasswordAction, {});
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Reset your password</h1>
        <p className="mt-2 text-muted">Enter your email and we&apos;ll send you a link to choose a new password.</p>
      </div>
      {state.ok ? (
        <FormAlert tone="success">
          If an account exists for <strong>{state.email}</strong>, a reset link is on its way. It works once and expires after an hour.
        </FormAlert>
      ) : (
        <>
          {state.message && <FormAlert>{state.message}</FormAlert>}
          <form action={action} noValidate className="space-y-4">
            <Field label="Email" htmlFor="email" error={state.errors?.email}>
              <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} aria-invalid={!!state.errors?.email} required />
            </Field>
            <SubmitButton pendingText="Sending…">Send reset link</SubmitButton>
          </form>
        </>
      )}
      <p className="text-center text-sm text-muted"><Link href="/login" className="font-medium text-brand hover:underline">Back to log in</Link></p>
    </div>
  );
}
