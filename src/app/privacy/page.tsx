export const metadata = { title: "Privacy · Hirelog" };

const SECTIONS: [string, string[]][] = [
  ["What this is", ["The public demo runs on made-up candidates and messages. You can use it without signing in."]],
  ["When you sign in (coming soon)", [
    "We receive your name, email address and profile picture from Google or Microsoft. We use them only to show who is signed in.",
    "Signing in does not give Hirelog access to your emails, files or contacts.",
    "Your session is stored in a secure cookie in your browser. Signing out removes it.",
  ]],
  ["Messages you paste into the demo", [
    "They are processed to draft a suggested update and kept only in the server’s memory. They are cleared when the demo resets or the server restarts.",
    "Please don’t paste real candidate details. Use made-up names.",
  ]],
  ["If inbox connection is added later", [
    "It will be optional and read-only, and it will read only emails you mark for Hirelog.",
    "This page will be updated first to say exactly what is read, where it is processed (including any AI provider) and how long it is kept. You will be able to disconnect at any time from your Google or Microsoft account settings.",
  ]],
  ["What we never do", ["We don’t sell data, show ads or use your information to score or rank candidates."]],
];

export default function Privacy() {
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-14">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">Privacy</h1>
        <p className="text-sm text-muted">Last updated 27 November 2026</p>
      </header>
      {SECTIONS.map(([title, paras]) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          {paras.map((p) => <p key={p} className="text-muted">{p}</p>)}
        </section>
      ))}
    </article>
  );
}
