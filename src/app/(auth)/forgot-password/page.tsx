import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { requestReset } from "../actions";

export default function ForgotPasswordPage() {
  return (
    <main className="auth">
      <div className="tile auth-card">
        <h1 className="card-title">Reset your password</h1>
        <p className="sub">We will email you a link to choose a new one.</p>
        <AuthForm action={requestReset} submit="Send reset link" password={false} />
        <p className="sub"><Link href="/login">Back to sign in</Link></p>
      </div>
    </main>
  );
}

export const metadata = { title: "Reset your password" };
