import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { signIn } from "../actions";

export default function LoginPage() {
  return (
    <main className="auth">
      <h1 className="display">Your Real Estate. Organized.</h1>
      <div className="tile auth-card">
        <h2>Sign in to Estate-Tik</h2>
        <AuthForm action={signIn} submit="Sign in" />
        <p className="sub"><Link href="/forgot-password">Forgot your password?</Link></p>
      </div>
    </main>
  );
}

export const metadata = { title: "Sign in" };
