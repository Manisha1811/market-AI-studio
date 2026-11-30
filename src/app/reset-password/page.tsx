"use client";

import { useActionState } from "react";
import { Logo } from "@/components/layout/logo";
import { Field } from "@/components/ui/field";
import { FormAlert, PasswordInput, SubmitButton } from "@/components/auth/form-bits";
import { resetPasswordAction, type AuthState } from "../(auth)/actions";

export default function ResetPasswordPage() {
  const [state, action] = useActionState<AuthState, FormData>(resetPasswordAction, {});
  const e = state.errors ?? {};
  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <header><Logo /></header>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center space-y-6 py-10">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Choose a new password</h1>
          <p className="mt-2 text-muted">You&apos;ll stay signed in after saving it.</p>
        </div>
        {state.message && <FormAlert>{state.message}</FormAlert>}
        <form action={action} noValidate className="space-y-4">
          <Field label="New password" htmlFor="password" error={e.password} hint="At least 8 characters, with a letter and a number.">
            <PasswordInput id="password" name="password" autoComplete="new-password" aria-invalid={!!e.password} required />
          </Field>
          <Field label="Confirm new password" htmlFor="confirmPassword" error={e.confirmPassword}>
            <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" aria-invalid={!!e.confirmPassword} required />
          </Field>
          <SubmitButton pendingText="Saving…">Save new password</SubmitButton>
        </form>
      </main>
    </div>
  );
}
