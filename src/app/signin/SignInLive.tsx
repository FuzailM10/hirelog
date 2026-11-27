import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, configuredProviders, signIn } from "@/auth";

// The working sign-in screen. Shown only when SIGNIN_ENABLED=true (see page.tsx).

const ERRORS: Record<string, string> = {
  AccessDenied: "Sign-in was cancelled or not allowed. Try again.",
  Configuration: "Sign-in isn’t set up correctly on this server yet.",
  OAuthCallbackError: "The sign-in provider returned an error. Try again.",
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg viewBox="0 0 23 23" className="size-5" aria-hidden>
      <path fill="#f25022" d="M1 1h10v10H1z" /><path fill="#7fba00" d="M12 1h10v10H12z" />
      <path fill="#00a4ef" d="M1 12h10v10H1z" /><path fill="#ffb900" d="M12 12h10v10H12z" />
    </svg>
  );
}

export async function SignInLive({ error }: { error?: string }) {
  if (await auth()) redirect("/app");
  const buttons = [
    { id: "google", label: "Continue with Google", icon: <GoogleIcon />, ready: configuredProviders.google },
    { id: "microsoft-entra-id", label: "Continue with Microsoft (Outlook)", icon: <MicrosoftIcon />, ready: configuredProviders.microsoft },
  ];

  return (
    <section className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="font-display text-3xl font-bold">Sign in to Hirelog</h1>
        <p className="text-muted">Use your work Google or Microsoft account. No new password needed.</p>
      </div>
      {error && <p className="rounded-lg bg-bad-soft p-3 text-sm text-bad">{ERRORS[error] ?? "Sign-in failed. Try again."}</p>}
      <div className="flex flex-col gap-3">
        {buttons.map((b) => (
          <form key={b.id} action={async () => { "use server"; await signIn(b.id, { redirectTo: "/app" }); }}>
            <button type="submit" disabled={!b.ready}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 font-medium hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50">
              {b.icon}
              {b.label}
            </button>
            {!b.ready && <p className="mt-1 text-center text-xs text-muted">Not set up on this server yet.</p>}
          </form>
        ))}
      </div>
      <div className="rounded-xl bg-sunken p-4 text-sm text-muted">
        <p><b className="text-fg">What we get:</b> your name, email and profile picture. Nothing else.</p>
        <p className="mt-1">Signing in does <b className="text-fg">not</b> give Hirelog access to your emails. Connecting an inbox is a separate step you choose later.</p>
      </div>
      <p className="text-center text-sm text-muted">
        Just looking? <Link href="/app" className="text-accent underline underline-offset-2">Try the demo without signing in</Link>
      </p>
    </section>
  );
}
