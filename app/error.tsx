"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="platform-page">
    <section className="platform-state" aria-labelledby="error-title" role="alert">
      <p className="eyebrow">KINORA · PLATFORM</p>
      <h1 id="error-title">This page could not load.</h1>
      <p>Your account and health information remain protected. Try again, or return to sign-in.</p>
      <div className="platform-state-actions"><button className="auth-submit" type="button" onClick={reset}>Try again</button><a className="quiet-link" href="/login">Return to sign in</a></div>
    </section>
  </main>;
}
