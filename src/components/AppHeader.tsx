import { Link, useRouterState } from "@tanstack/react-router";
import {
  BookOpen,
  CircuitBoard,
  Cpu,
  FileText,
  FolderKanban,
  GraduationCap,
  ShoppingCart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  bomCount?: number;
  onOpenBom?: () => void;
}

const NAV_ITEMS = [
  { to: "/", label: "Scanner", icon: CircuitBoard },
  { to: "/library", label: "Library", icon: Cpu },
  { to: "/datasheet", label: "Datasheet AI", icon: FileText },
  { to: "/schematic", label: "PCB to Schematic", icon: BookOpen },
  { to: "/bom", label: "BOM & Shop", icon: ShoppingCart },
  { to: "/learn", label: "Learn", icon: GraduationCap },
  { to: "/projects", label: "My Projects", icon: FolderKanban },
] as const;

export function AppHeader({ bomCount = 0, onOpenBom }: Props) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <img src="/favicon.svg" alt="" width={40} height={40} className="size-10 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <p className="font-display text-xl leading-tight font-bold tracking-tight">
              CircuitLens
            </p>
            <p className="hidden truncate text-xs text-muted-foreground sm:block">
              AI-powered PCB &amp; electronics engineering bench
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {onOpenBom ? (
            <Button
              variant="outline"
              size="sm"
              className="relative"
              onClick={onOpenBom}
              aria-label={`Open parts list, ${bomCount} item${bomCount === 1 ? "" : "s"}`}
            >
              <ShoppingCart />
              <span className="hidden sm:inline">Parts List</span>
              {bomCount > 0 && (
                <span className="absolute -top-2 -right-2 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[0.625rem] font-bold text-primary-foreground">
                  {bomCount}
                </span>
              )}
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm" className="relative">
              <Link to="/bom">
                <ShoppingCart />
                <span className="hidden sm:inline">BOM</span>
                {bomCount > 0 && (
                  <span className="absolute -top-2 -right-2 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[0.625rem] font-bold text-primary-foreground">
                    {bomCount}
                  </span>
                )}
              </Link>
            </Button>
          )}
        </div>
      </div>

      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-6xl gap-1 overflow-x-auto border-t px-4 py-1.5 sm:px-6"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:text-sm",
                active
                  ? "bg-accent text-accent-foreground font-semibold"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
