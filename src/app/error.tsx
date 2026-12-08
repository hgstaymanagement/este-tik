"use client";
import Link from "next/link";

// A friendly message only. Error details are never shown to the user or the browser console.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="auth" role="alert">
      <div className="tile auth-card">
        <h2>Something went wrong</h2>
        <p className="sub">Your data is safe. Try again, and if it keeps happening, note the reference below.</p>
        {error.digest && <p className="meta">Reference: {error.digest}</p>}
        <div className="inline"><button className="btn" onClick={reset}>Try again</button><Link className="btn quiet" href="/dashboard">Go to the dashboard</Link></div>
      </div>
    </div>
  );
}
