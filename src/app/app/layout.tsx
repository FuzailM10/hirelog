import { currentSession } from "@/auth";
import { AppTabs } from "@/components/AppTabs";
import { StoreProvider } from "@/lib/store";

export default async function DemoLayout({ children }: { children: React.ReactNode }) {
  const session = await currentSession();
  return (
    <StoreProvider>
      <AppTabs userName={session?.user?.name ?? null} />
      <div className="mx-auto max-w-6xl">{children}</div>
    </StoreProvider>
  );
}
