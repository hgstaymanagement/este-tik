import Link from "next/link";

export const metadata = { title: "Page not found" };
export default function NotFound() {
  return (
    <main className="auth">
      <div className="tile auth-card">
        <h2>We could not find that page</h2>
        <p className="sub">It may have been archived, or the link is out of date.</p>
        <div><Link className="btn" href="/dashboard">Go to the dashboard</Link></div>
      </div>
    </main>
  );
}
