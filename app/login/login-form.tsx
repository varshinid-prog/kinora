"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { signIn } from "./actions";

function SubmitButton({ configured }: { configured: boolean }) {
  const { pending } = useFormStatus();
  return <button className="auth-submit" type="submit" disabled={!configured || pending}>
    {pending ? "Signing in…" : configured ? "Sign in" : "Sign-in unavailable"}
  </button>;
}

export function LoginForm({ configured }: { configured: boolean }) {
  const [state, action] = useActionState(signIn, { message: "" });
  const [showPassword, setShowPassword] = useState(false);

  return <form className="auth-form" action={action}>
    {!configured && <p className="auth-notice" role="status">Sign-in is unavailable because the platform is not configured. Ask your administrator for help.</p>}
    <label className="auth-field" htmlFor="email">
      <span>Email address</span>
      <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={254} disabled={!configured} />
    </label>
    <label className="auth-field" htmlFor="password">
      <span>Password</span>
      <span className="password-control"><input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required maxLength={128} disabled={!configured} /><button type="button" className="password-toggle" aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)} disabled={!configured}>{showPassword ? "Hide" : "Show"}</button></span>
    </label>
    {state.message && <p className="auth-notice auth-notice-error" id="signin-message" role="alert">{state.message}</p>}
    <SubmitButton configured={configured} />
    <p className="auth-footnote">Kinora sign-in is limited to accounts provisioned by an administrator. There is no public registration or role selection.</p>
  </form>;
}
