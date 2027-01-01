import {
  BookOpenText,
  Cable,
  Check,
  ExternalLink,
  ListPlus,
  ShieldAlert,
  ShoppingCart,
  X,
} from "lucide-react";
import { datasheetUrl, shoppingLinks, type CircuitComponent, type Confidence } from "@/lib/circuit";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { CATEGORY_BADGE } from "./category";
import { ReplacementCheck, SpecSheet, type InsightContext } from "./ComponentInsight";

const CONFIDENCE_BADGE: Record<Confidence, { label: string; className: string }> = {
  high: {
    label: "High confidence",
    className: "border-success-border bg-success text-success-foreground",
  },
  medium: {
    label: "Check value",
    className: "border-warning-border bg-warning text-warning-foreground",
  },
  low: {
    label: "Verify w/ DMM",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

export function ComponentCard({
  component,
  context,
  inBom,
  onToggleBom,
  onClose,
}: {
  component: CircuitComponent;
  /** The board this part sits on, sent along when the AI is asked about the part. */
  context: InsightContext;
  inBom: boolean;
  onToggleBom: () => void;
  onClose: () => void;
}) {
  const uncertain = component.confidence === "medium" || component.confidence === "low";

  return (
    <article
      aria-label={`Details for ${component.name}`}
      className="rounded-xl border bg-card p-5 text-card-foreground shadow-sm"
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-primary font-mono text-sm font-semibold text-primary-foreground">
          {component.id}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg leading-snug font-semibold">
            {component.reference && (
              <span className="mr-1.5 rounded bg-accent px-1.5 py-0.5 font-mono text-xs font-semibold text-accent-foreground align-middle">
                {component.reference}
              </span>
            )}
            {component.name}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-md border px-2 py-0.5 text-xs font-semibold",
                CATEGORY_BADGE[component.category],
              )}
            >
              {component.category}
            </span>
            {component.confidence && (
              <span
                className={cn(
                  "rounded-md border px-2 py-0.5 text-xs font-semibold",
                  CONFIDENCE_BADGE[component.confidence].className,
                )}
              >
                {typeof component.confidence_pct === "number"
                  ? `${CONFIDENCE_BADGE[component.confidence].label} · ${component.confidence_pct}%`
                  : CONFIDENCE_BADGE[component.confidence].label}
              </span>
            )}
            {component.manual && (
              <span className="rounded-md border px-2 py-0.5 text-xs font-medium text-muted-foreground">
                Tagged by you
              </span>
            )}
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close details">
          <X />
        </Button>
      </div>

      <Tabs defaultValue="details">
        <TabsList className="mt-4 w-full">
          <TabsTrigger value="details" className="flex-1">
            Details
          </TabsTrigger>
          <TabsTrigger value="specs" className="flex-1">
            Specs
          </TabsTrigger>
          <TabsTrigger value="replace" className="flex-1">
            Replace
          </TabsTrigger>
          <TabsTrigger value="wiring" className="flex-1">
            <Cable aria-hidden className="hidden sm:block lg:hidden" />
            Wiring
          </TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-4">
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Rating / spec
              </dt>
              <dd className="mt-1 font-mono text-[0.8125rem] leading-relaxed">
                {component.estimated_rating}
              </dd>
              {uncertain && (
                <p className="mt-2 rounded-md bg-warning px-2.5 py-1.5 text-xs font-medium text-warning-foreground">
                  Confirm this value with a multimeter (DMM) before relying on it.
                </p>
              )}
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                What it does
              </dt>
              <dd className="mt-1 leading-relaxed">{component.role}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Pin configuration
              </dt>
              <dd className="mt-1 font-mono text-[0.8125rem] leading-relaxed">
                {component.pinout || "Not identifiable from the photo — check the datasheet."}
              </dd>
            </div>
          </dl>

          <section className="mt-4 rounded-lg border border-warning-border bg-warning p-3.5 text-warning-foreground">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldAlert className="size-4 shrink-0" aria-hidden />
              Polarity &amp; Pinout Guard
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed">{component.polarity_or_pinout_warning}</p>
          </section>

          <section className="mt-4">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Lab-friendly substitutes
            </h3>
            {component.substitutes.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {component.substitutes.map((s) => (
                  <li
                    key={s}
                    className="rounded-md border border-success-border bg-success px-2 py-0.5 text-xs font-medium text-success-foreground"
                  >
                    {s}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">No substitutes suggested.</p>
            )}
          </section>

          <section className="mt-4">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Buy online
            </h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
              {shoppingLinks(component.search_query).map((link) => (
                <Button key={link.store} asChild variant="outline" size="sm">
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    {link.store}
                    <ExternalLink aria-hidden />
                  </a>
                </Button>
              ))}
            </div>
            <p className="mt-2 truncate text-xs text-muted-foreground">
              Searches for “{component.search_query}”
            </p>
            <Button asChild variant="secondary" size="sm" className="mt-2 w-full">
              <a
                href={datasheetUrl(component.search_query || component.name)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <BookOpenText aria-hidden />
                Datasheet PDF
                <ExternalLink aria-hidden />
              </a>
            </Button>
          </section>
        </TabsContent>

        <TabsContent value="specs" className="mt-4">
          <SpecSheet component={component} context={context} />
        </TabsContent>

        <TabsContent value="replace" className="mt-4">
          <ReplacementCheck component={component} context={context} />
        </TabsContent>

        <TabsContent value="wiring" className="mt-4">
          <BreadboardGuide component={component} />
        </TabsContent>
      </Tabs>

      <Button
        variant={inBom ? "outline" : "default"}
        className="mt-4 w-full"
        onClick={onToggleBom}
        aria-pressed={inBom}
      >
        {inBom ? <Check /> : <ListPlus />}
        {inBom ? "In parts list" : "Add to BOM"}
      </Button>
      {inBom && (
        <p className="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <ShoppingCart className="size-3" aria-hidden />
          Quantities live in the Parts List drawer.
        </p>
      )}
    </article>
  );
}

function BreadboardGuide({ component }: { component: CircuitComponent }) {
  if (component.breadboard_guide && component.breadboard_guide.length > 0) {
    return (
      <div>
        <p className="text-sm text-muted-foreground">
          How to wire the {component.name.toLowerCase()} on a solderless breadboard:
        </p>
        <ol className="mt-3 space-y-2.5">
          {component.breadboard_guide.map((step, i) => (
            <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 text-sm">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-[0.625rem] font-bold text-primary-foreground">
                {i + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">
          Power the board off while wiring. Double-check polarity before applying power.
        </p>
      </div>
    );
  }

  const isManual = Boolean(component.manual);
  return (
    <div
      className={cn(
        "rounded-lg border px-3.5 py-3 text-sm leading-relaxed",
        isManual
          ? "border-border bg-accent text-accent-foreground"
          : "border-warning-border bg-warning text-warning-foreground",
      )}
    >
      <p className="font-semibold">No wiring guide for this part</p>
      {isManual ? (
        <p className="mt-1">
          You tagged this part yourself, so CircuitLens has no wiring steps for it. Check its
          datasheet for the pinout.
        </p>
      ) : (
        <p className="mt-1">
          The AI didn't produce wiring steps for this part — it may not be a breadboard component.
          Follow the Polarity &amp; Pinout Guard on the Details tab and the part's datasheet.
        </p>
      )}
    </div>
  );
}
