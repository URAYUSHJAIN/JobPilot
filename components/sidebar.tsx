import Link from "next/link";
import { LayoutDashboard, Briefcase, Send, FileText, Mail, Settings, ScrollText } from "lucide-react";

const items = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/applications", label: "Applications", icon: Send },
  { href: "/resumes", label: "Resumes", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/logs", label: "Logs", icon: ScrollText },
];

export function Sidebar({ paused }: { paused: boolean }) {
  return (
    <aside className="flex w-[200px] shrink-0 flex-col border-r border-border bg-surface px-3 py-5">
      <Link href="/" className="px-2 text-[16px] font-semibold">JobPilot</Link>
      <nav className="mt-6 flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[14px] text-foreground hover:bg-background">
            <Icon size={15} className="text-muted" />
            {label}
          </Link>
        ))}
        <span className="flex items-center gap-2 px-2 py-1.5 text-[14px] text-muted/60" title="Built in Phase 5">
          <Mail size={15} /> Emails <span className="ml-auto text-[11px]">Phase 5</span>
        </span>
      </nav>
      {paused && (
        <div className="mt-auto rounded-lg border border-[#B42318] bg-background px-3 py-2 text-[12px] text-[#B42318]">
          Paused. Workers are stopped.
        </div>
      )}
    </aside>
  );
}
