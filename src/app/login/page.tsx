import Link from "next/link";
import { DemoAccountSelector } from "@/components/auth/demo-account-selector";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  const showDemoAccounts = process.env.NODE_ENV === "development";

  return (
    <section className="mx-auto max-w-md px-5 py-16 sm:py-20">
      <div className="rounded-2xl border border-stone-200 bg-white p-7 shadow-sm">
        <p className="text-sm font-bold tracking-widest text-emerald-700">VANSCHOLAR</p>
        <h1 className="mt-2 text-3xl font-black text-emerald-950">Sign in</h1>
        <p className="mt-3 text-stone-600">Use your authorised VanScholar account to continue.</p>
        <LoginForm />
        <Link href="/reset-password" className="mt-5 inline-block text-sm font-semibold text-emerald-800 hover:text-emerald-950">
          Forgot your password?
        </Link>
        {showDemoAccounts ? <DemoAccountSelector /> : null}
      </div>
    </section>
  );
}
