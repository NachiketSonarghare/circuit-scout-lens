import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ExternalLink, Search, ShieldAlert } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Input } from "@/components/ui/input";
import { datasheetUrl, shoppingLinks } from "@/lib/circuit";
import {
  LIBRARY_CATEGORIES,
  searchLibrary,
  type LibraryCategory,
  type LibraryComponent,
} from "@/lib/library";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [{ title: "Component Knowledge Library — CircuitLens" }],
  }),
  component: LibraryPage,
});

function LibraryPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<LibraryCategory | "All">("All");
  const [selected, setSelected] = useState<LibraryComponent | null>(null);

  const items = useMemo(() => searchLibrary(query, category), [query, category]);
  const active = selected && items.some((i) => i.id === selected.id) ? selected : (items[0] ?? null);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Component Knowledge Library
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Search common electronics parts by name, part number, category, or electrical rating.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search e.g. BC547, MOSFET, 5V, TO-220…"
              className="pl-9"
              aria-label="Search component library"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by component type">
          {(["All", ...LIBRARY_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                category === cat
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">
            No components matched "{query}". Try another part number or clear the category filter.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className={cn(
                      "w-full cursor-pointer rounded-xl border bg-card p-4 text-left shadow-sm transition-colors",
                      active?.id === item.id
                        ? "border-primary ring-2 ring-ring/30"
                        : "hover:border-primary/50",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-accent px-2 py-0.5 font-mono text-[0.6875rem] font-semibold text-accent-foreground">
                        {item.partNumber}
                      </span>
                      <span className="text-xs text-muted-foreground">{item.category}</span>
                    </div>
                    <h2 className="mt-2 font-display text-sm font-semibold">{item.name}</h2>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {item.shortRole}
                    </p>
                  </button>
                </li>
              ))}
            </ul>

            {active && (
              <aside className="rounded-xl border bg-card p-5 shadow-sm lg:sticky lg:top-6">
                <span className="rounded bg-accent px-2 py-0.5 font-mono text-xs font-semibold text-accent-foreground">
                  {active.partNumber}
                </span>
                <h2 className="mt-2 font-display text-lg font-bold">{active.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {active.category} · {active.packageType}
                </p>

                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Role
                    </dt>
                    <dd className="mt-0.5 text-muted-foreground">{active.shortRole}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Key Specifications
                    </dt>
                    <dd className="mt-0.5 font-mono text-xs text-foreground">{active.specs}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Pinout &amp; Orientation
                    </dt>
                    <dd className="mt-0.5 text-muted-foreground">{active.pinout}</dd>
                  </div>
                </dl>

                <div className="mt-4 rounded-lg border border-warning-border bg-warning p-3 text-xs text-warning-foreground">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <ShieldAlert className="size-3.5 shrink-0" />
                    Safety &amp; Polarity Note
                  </p>
                  <p className="mt-1">{active.polarityWarning}</p>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Substitutes
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {active.substitutes.map((s) => (
                      <li
                        key={s}
                        className="rounded-md border bg-background px-2 py-0.5 font-mono text-xs"
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                  <a
                    href={datasheetUrl(active.partNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-accent"
                  >
                    Datasheet
                    <ExternalLink className="size-3" />
                  </a>
                  {shoppingLinks(active.searchQuery).map((link) => (
                    <a
                      key={link.store}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium text-primary hover:bg-accent"
                    >
                      {link.store}
                      <ExternalLink className="size-3" />
                    </a>
                  ))}
                </div>
              </aside>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
