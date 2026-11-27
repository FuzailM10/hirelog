import type { ReactNode } from "react";

type Tone = "warn" | "good" | "bad" | "info";
const tones: Record<Tone, string> = {
  warn: "bg-warn-soft text-warn",
  good: "bg-good-soft text-good",
  bad: "bg-bad-soft text-bad",
  info: "bg-accent-soft text-accent",
};

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function PageHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-6 pb-1 md:px-6">
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <p className="text-sm text-muted">{sub}</p>
    </header>
  );
}

export function Button({
  variant = "default",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "default" | "danger" }) {
  const v = {
    primary: "border-accent bg-accent text-accent-fg",
    default: "border-line bg-surface text-fg hover:bg-sunken",
    danger: "border-line bg-surface text-bad hover:bg-bad-soft",
  }[variant];
  return (
    <button
      {...props}
      className={`rounded-lg border px-3.5 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-45 ${v} ${props.className ?? ""}`}
    />
  );
}
