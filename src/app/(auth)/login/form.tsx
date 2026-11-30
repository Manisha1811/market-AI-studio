"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { FormAlert, PasswordInput, SubmitButton } from "@/components/auth/form-bits";
import { resendConfirmationAction, signInAction, type AuthState } from "../actions";

export function LoginForm({ next, notice }: { next: string; notice?: { tone: "danger" | "success"; text: string } }) {
  const [state, action] = useActionState<AuthState, FormData>(signInAction, {});
  const [resend, resendAction, resending] = useActionState<AuthState, FormData>(resendConfirmationAction, {});
  const e = state.errors ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-2 text-muted">Log in to your MarketAI workspace.</p>
      </div>
      {notice && !state.message && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>}
      {state.message && (
        <FormAlert>
          {state.message}
          {state.email && (
            <form action={resendAction} className="mt-2">
              <input type="hidden" name="email" value={state.email} />
              <Button type="submit" variant="secondary" size="sm" disabled={resending}>
                {resending ? "Sending…" : "Resend confirmation email"}
              </Button>
            </form>
          )}
        </FormAlert>
      )}
      {resend.message && <FormAlert tone={resend.ok ? "success" : "danger"}>{resend.message}</FormAlert>}

      <form action={action} noValidate className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" htmlFor="email" error={e.email}>
          <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} aria-invalid={!!e.email} required />
        </Field>
        <Field label="Password" htmlFor="password" error={e.password}>
          <PasswordInput id="password" name="password" autoComplete="current-password" aria-invalid={!!e.password} required />
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">Forgot password?</Link>
        </div>
        <SubmitButton pendingText="Logging in…">Log in</SubmitButton>
      </form>
      <p className="text-center text-sm text-muted">
        New to MarketAI? <Link href="/signup" className="font-medium text-brand hover:underline">Create an account</Link>
      </p>
    </div>
  );
}
