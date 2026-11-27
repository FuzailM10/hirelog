export function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  const uniq = Array.from(new Set(terms.filter(Boolean))).sort((a, b) => b.length - a.length);
  if (!uniq.length) return <>{text}</>;
  const re = new RegExp(`(${uniq.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return (
    <>
      {text.split(re).map((part, i) =>
        uniq.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
          <mark key={i} className="rounded bg-accent-soft px-0.5 text-fg">{part}</mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
