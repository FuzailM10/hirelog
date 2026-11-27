import Link from "next/link";
import { currentSession, signOut } from "@/auth";

// Hirelog mark: an email envelope whose flap is a tick, i.e. an email becomes an approved update.
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <defs>
        <linearGradient id="hirelog-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14876f" />
          <stop offset="1" stopColor="#0a4f4a" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#hirelog-bg)" />
      <rect x="10" y="14" width="28" height="20" rx="5" fill="none" stroke="#f5f9f6" strokeWidth="2.8" />
      <path d="M14.5 19.5l7 6.2 12-9.5" fill="none" stroke="#8fe0bd" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="Hirelog home">
      <LogoMark />
      <span className="font-display text-lg font-extrabold tracking-tight">
        Hire<span className="text-accent">log</span>
      </span>
    </Link>
  );
}

export async function SiteHeader() {
  const session = await currentSession();
  const user = session?.user;
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6" aria-label="Main">
        <Logo />
        <div className="flex items-center gap-1 text-sm sm:gap-3">
          <Link href="/#how" className="hidden rounded-md px-2 py-1 text-muted hover:text-fg md:inline">How it works</Link>
          <Link href="/#safety" className="hidden rounded-md px-2 py-1 text-muted hover:text-fg md:inline">Safety</Link>
          <Link href="/#faq" className="hidden rounded-md px-2 py-1 text-muted hover:text-fg md:inline">FAQ</Link>
          {user ? (
            <>
              <span className="hidden max-w-40 truncate text-muted sm:inline" title={user.email ?? ""}>{user.name ?? user.email}</span>
              <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
                <button className="rounded-md px-2 py-1 text-muted hover:text-fg">Sign out</button>
              </form>
            </>
          ) : (
            <Link href="/signin" className="hidden items-center gap-1.5 rounded-md px-2 py-1 text-muted hover:text-fg sm:flex">
              Sign in <span className="rounded-full bg-sunken px-1.5 py-px font-mono text-[10px] uppercase tracking-wide">Soon</span>
            </Link>
          )}
          <Link href="/app" className="rounded-lg bg-accent px-3.5 py-2 font-medium text-accent-fg">{user ? "Open app" : "Try the demo"}</Link>
          <details className="relative md:hidden">
            <summary aria-label="Menu" className="grid size-10 cursor-pointer list-none place-items-center rounded-lg border border-line bg-surface">
              <svg viewBox="0 0 20 20" className="size-5" aria-hidden><path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </summary>
            <div className="absolute right-0 mt-2 flex w-52 flex-col rounded-xl border border-line bg-surface p-2 shadow-lg">
              {[["/#how", "How it works"], ["/#safety", "Safety"], ["/#faq", "FAQ"], ["/signin", "Sign in (soon)"], ["/privacy", "Privacy"]].map(([href, label]) => (
                <Link key={href} href={href} className="rounded-lg px-3 py-2.5 hover:bg-sunken">{label}</Link>
              ))}
            </div>
          </details>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  const links = [
    { href: "/app", label: "Demo" },
    { href: "/signin", label: "Sign in" },
    { href: "/#faq", label: "FAQ" },
    { href: "/privacy", label: "Privacy" },
    { href: "https://github.com/FuzailM10", label: "GitHub" },
  ];
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            {links.map((l) => <Link key={l.label} href={l.href} className="hover:text-fg">{l.label}</Link>)}
          </nav>
        </div>
      </div>
    </footer>
  );
}
