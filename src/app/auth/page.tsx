import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/AuthForm";

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in securely to your Harsh Hasthkala account.",
  robots: { index: false, follow: false },
};

export default function AuthPage() {
  return (
    <div className="container-wrapper flex flex-1 items-center justify-center py-12 sm:py-20">
      <section
        className="card shadow-card w-full max-w-md p-6 sm:p-9"
        aria-labelledby="auth-title"
      >
        <h1 id="auth-title" className="font-display mt-3 text-4xl">
          Welcome
        </h1>
        <p className="text-muted-foreground mt-3 text-sm leading-6">
          Sign in with your phone number to access your profile and saved
          experiences.
        </p>
        <AuthForm />
      </section>
    </div>
  );
}
