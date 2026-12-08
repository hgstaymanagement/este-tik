import { AuthForm } from "@/components/auth-form";
import { updatePassword } from "../actions";

export default function UpdatePasswordPage() {
  return (
    <main className="auth">
      <div className="tile auth-card">
        <h1 className="card-title">Choose a new password</h1>
        <AuthForm action={updatePassword} submit="Save password" email={false} />
      </div>
    </main>
  );
}

export const metadata = { title: "Choose a new password" };
