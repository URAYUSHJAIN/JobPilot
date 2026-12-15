import { Sidebar } from "@/components/sidebar";
import { getSettings } from "@/lib/db/settings";

export const dynamic = "force-dynamic";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const paused = getSettings().paused;
  return (
    <div className="flex min-h-screen">
      <Sidebar paused={paused} />
      <div className="min-w-0 flex-1">
        <div className="mx-auto max-w-[1200px] px-8 py-8">{children}</div>
      </div>
    </div>
  );
}
