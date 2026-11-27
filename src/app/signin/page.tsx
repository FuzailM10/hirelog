import Link from "next/link";
import { signInEnabled } from "@/auth";
import { SignInLive } from "./SignInLive";

export const metadata = { title: "Sign in · Hirelog" };

// Sign-in is fully built but switched off for the public until it's ready.
// Turn it on by setting SIGNIN_ENABLED=true in .env.local (or in Vercel's settings).

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (signInEnabled()) return <SignInLive error={(await searchParams).error} />;
  return (
    <section className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16 text-center">
      <span className="mx-auto rounded-full bg-accent-soft px-3 py-1 font-mono text-xs uppercase tracking-wide text-accent">Coming soon</span>
      <h1 className="font-display text-3xl font-bold">Sign-in is on its way</h1>
      <p className="text-muted">
        Soon you’ll be able to sign in with your Google or Microsoft account and get your own private workspace. No new password needed.
      </p>
      <div className="flex flex-col gap-3 opacity-60" aria-hidden>
        <div className="rounded-xl border border-line bg-surface px-4 py-3 font-medium">Continue with Google</div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3 font-medium">Continue with Microsoft (Outlook)</div>
      </div>
      <Link href="/app" className="rounded-lg bg-accent px-5 py-3 font-medium text-accent-fg">Try the demo now, no sign-in needed</Link>
    </section>
  );
}
