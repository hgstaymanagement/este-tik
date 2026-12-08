"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/(auth)/actions";

type Props = {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  submit: string;
  email?: boolean;
  password?: boolean;
};

export function AuthForm({ action, submit, email = true, password = true }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} className="stack">
      {email && (
        <label>Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
      )}
      {password && (
        <label>Password
          <input name="password" type="password" autoComplete="current-password" required minLength={8} />
        </label>
      )}
      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      {state?.message && <p role="status" className="notice">{state.message}</p>}
      <button className="btn" disabled={pending}>{pending ? "Working…" : submit}</button>
    </form>
  );
}
