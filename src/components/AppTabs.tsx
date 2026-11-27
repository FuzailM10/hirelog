"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AGENCY, RECRUITER } from "@/lib/sample-data";
import { useStore } from "@/lib/store";

export function AppTabs({ userName }: { userName: string | null }) {
  const path = usePathname();
  const { state, reset, busy } = useStore();
  const pending = state?.suggestions.filter((s) => s.status === "pending").length ?? 0;
  const tabs = [
    { href: "/app", label: "Review queue", badge: pending },
    { href: "/app/pipeline", label: "Pipeline" },
    { href: "/app/activity", label: "Activity log" },
  ];

  return (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
          <p className="text-muted">
            <span className="mr-2 rounded-full bg-warn-soft px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide text-warn">Live demo</span>
            {userName ? `Signed in as ${userName}` : `Acting as ${RECRUITER}`} · {AGENCY} · sample data
          </p>
          <button onClick={reset} disabled={busy} className="text-muted underline underline-offset-2 hover:text-fg disabled:opacity-50">
            Reset demo
          </button>
        </div>
        <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Demo sections">
          {tabs.map((t) => {
            const active = path === t.href;
            return (
              <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${active ? "border-accent text-accent" : "border-transparent text-muted hover:text-fg"}`}>
                {t.label}
                {!!t.badge && <span className="rounded-full bg-warn-soft px-2 font-mono text-xs text-warn">{t.badge}</span>}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
