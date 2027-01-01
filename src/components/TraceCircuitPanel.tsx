import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Check, Plus, Route as RouteIcon, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import { traceCircuit } from "@/lib/analysis.functions";
import type { CircuitComponent } from "@/lib/circuit";
import {
  sameLink,
  type BlockKind,
  type CircuitTrace,
  type LinkStatus,
  type TraceLink,
} from "@/lib/trace";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { InsightContext } from "./ComponentInsight";

const KIND_LABEL: Record<BlockKind, string> = {
  power: "Power supply",
  input: "Input",
  control: "Control",
  output: "Output",
  protection: "Protection",
  other: "Other",
};

const STATUS: Record<LinkStatus, { label: string; className: string }> = {
  seen: {
    label: "Trace seen in photo",
    className: "border-primary/30 bg-accent text-accent-foreground",
  },
  likely: {
    label: "Likely — not confirmed",
    className: "border-warning-border bg-warning text-warning-foreground",
  },
  confirmed: {
    label: "Confirmed by you",
    className: "border-success-border bg-success text-success-foreground",
  },
};

const heading = "text-xs font-semibold tracking-wide text-muted-foreground uppercase";

interface Props {
  components: CircuitComponent[];
  trace: CircuitTrace | null;
  onTraceChange: (trace: CircuitTrace | null) => void;
  selectedId: number | null;
  onSelect: (id: number) => void;
  context: InsightContext;
}

export function TraceCircuitPanel({
  components,
  trace,
  onTraceChange,
  selectedId,
  onSelect,
  context,
}: Props) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const run = useServerFn(traceCircuit);
  const mutation = useMutation({
    mutationFn: () =>
      run({
        data: {
          ...(context.image ? { image: context.image } : {}),
          boardSummary: context.boardSummary.slice(0, 2000),
          components: components.slice(0, 30).map((c) => ({
            id: c.id,
            name: c.name.slice(0, 120),
            ...(c.reference ? { reference: c.reference.slice(0, 12) } : {}),
            category: c.category,
          })),
        },
      }),
    onSuccess: (res) => {
      if (res.ok) onTraceChange(res.result);
    },
  });

  const busy = mutation.isPending;
  const failure = mutation.isError
    ? "Something went wrong while asking the AI. Check your connection and try again."
    : mutation.data && !mutation.data.ok
      ? mutation.data.message
      : null;

  const byId = new Map(components.map((c) => [c.id, c]));
  const label = (id: number) => {
    const c = byId.get(id);
    return c ? `${c.reference ? `${c.reference} ` : ""}${c.name}` : `Part ${id}`;
  };
  // Parts can be deleted after tracing; hide anything that points at a missing part.
  const links = (trace?.links ?? []).filter((l) => byId.has(l.a) && byId.has(l.b));
  const selected = selectedId === null ? undefined : byId.get(selectedId);
  const shown = selected ? links.filter((l) => l.a === selected.id || l.b === selected.id) : links;

  function setLinks(next: TraceLink[]) {
    onTraceChange({
      signal_flow: trace?.signal_flow ?? "",
      blocks: trace?.blocks ?? [],
      links: next,
    });
  }

  function addLink() {
    const a = Number(from);
    const b = Number(to);
    if (!a || !b || a === b) return;
    const all = trace?.links ?? [];
    setLinks(
      all.some((l) => sameLink(l, a, b))
        ? all.map((l) => (sameLink(l, a, b) ? { ...l, status: "confirmed" as const } : l))
        : [...all, { a, b, relationship: "Added by you.", status: "confirmed" as const }],
    );
    setFrom("");
    setTo("");
  }

  const PartChip = ({ id }: { id: number }) => (
    <button
      type="button"
      aria-pressed={id === selectedId}
      onClick={() => onSelect(id)}
      className={cn(
        "grid max-w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-left text-xs transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        id === selectedId
          ? "border-foreground bg-foreground text-background"
          : "bg-background hover:border-primary hover:bg-accent",
      )}
    >
      <span className="flex size-5 items-center justify-center rounded-full bg-primary font-mono text-[0.625rem] font-semibold text-primary-foreground">
        {id}
      </span>
      <span className="truncate">{label(id)}</span>
    </button>
  );

  return (
    <section
      aria-labelledby="trace-heading"
      className="rounded-xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="trace-heading"
          className="flex items-center gap-2 font-display text-lg font-semibold"
        >
          <RouteIcon className="size-5 text-primary" aria-hidden />
          Trace the circuit
        </h2>
        <Button
          size="sm"
          variant={trace ? "outline" : "default"}
          disabled={busy}
          onClick={() => mutation.mutate()}
        >
          <Sparkles />
          {busy ? "Tracing…" : trace ? "Trace again" : "Trace the circuit"}
        </Button>
      </div>

      {!trace && !busy && !failure && (
        <p className="mt-2 text-sm text-muted-foreground">
          See the circuit's functional blocks, how signal and power flow, and which parts are likely
          wired together. Then tap a part to highlight its connections on the photo.
        </p>
      )}
      {busy && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          Working out how the parts relate…
        </p>
      )}
      {failure && !busy && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-warning-border bg-warning p-3 text-sm text-warning-foreground"
        >
          {failure}
        </div>
      )}

      {trace && (
        <div className="mt-4 space-y-5 text-sm">
          <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-lg border border-warning-border bg-warning p-3 text-warning-foreground">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              A photo can't prove what is electrically connected — parts sitting close together
              aren't necessarily wired together. Check each link with your multimeter's continuity
              mode (power off), then mark it confirmed or remove it.
            </span>
          </p>

          {trace.signal_flow && (
            <div>
              <h3 className={heading}>Signal flow</h3>
              <p className="mt-1 leading-relaxed">{trace.signal_flow}</p>
            </div>
          )}

          {trace.blocks.length > 0 && (
            <div>
              <h3 className={heading}>Functional blocks</h3>
              <ul className="mt-2 grid gap-3 sm:grid-cols-2">
                {trace.blocks.map((b) => (
                  <li key={b.name} className="min-w-0 rounded-lg border p-3">
                    <p className="font-semibold">{b.name}</p>
                    <span className="mt-1 inline-block rounded-md bg-accent px-1.5 py-0.5 text-[0.6875rem] font-semibold text-accent-foreground">
                      {KIND_LABEL[b.kind]}
                    </span>
                    {b.explanation && (
                      <p className="mt-2 leading-relaxed text-muted-foreground">{b.explanation}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {b.component_ids
                        .filter((id) => byId.has(id))
                        .map((id) => (
                          <PartChip key={id} id={id} />
                        ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className={heading}>
              {selected ? `Connections of ${label(selected.id)}` : "All connections"}
            </h3>
            {shown.length > 0 ? (
              <ul className="mt-2 divide-y rounded-lg border">
                {shown.map((l) => (
                  <li key={`${l.a}-${l.b}`} className="p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PartChip id={l.a} />
                      <span aria-hidden className="text-muted-foreground">
                        ↔
                      </span>
                      <PartChip id={l.b} />
                    </div>
                    {l.relationship && <p className="mt-1.5 leading-relaxed">{l.relationship}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-md border px-2 py-0.5 text-xs font-semibold",
                          STATUS[l.status].className,
                        )}
                      >
                        {STATUS[l.status].label}
                      </span>
                      {l.status !== "confirmed" && (
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Mark the link between ${label(l.a)} and ${label(l.b)} as confirmed`}
                          onClick={() =>
                            setLinks(
                              (trace.links ?? []).map((x) =>
                                sameLink(x, l.a, l.b) ? { ...x, status: "confirmed" as const } : x,
                              ),
                            )
                          }
                        >
                          <Check />I checked it
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove the link between ${label(l.a)} and ${label(l.b)}`}
                        onClick={() => setLinks(trace.links.filter((x) => !sameLink(x, l.a, l.b)))}
                      >
                        <Trash2 />
                        Remove
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted-foreground">
                {selected ? "No connections listed for this part." : "No connections listed yet."}
              </p>
            )}
            {!selected && links.length > 0 && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Tap a part to draw its links on the photo. Dashed lines are unconfirmed.
              </p>
            )}
          </div>

          <div>
            <h3 className={heading}>Add a connection you've checked</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              {(
                [
                  ["First part", from, setFrom],
                  ["Second part", to, setTo],
                ] as const
              ).map(([name, value, set]) => (
                <Select key={name} value={value} onValueChange={set}>
                  <SelectTrigger aria-label={name} className="w-full min-w-0">
                    <SelectValue placeholder={name} />
                  </SelectTrigger>
                  <SelectContent>
                    {components.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.id}. {label(c.id)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ))}
              <Button variant="outline" disabled={!from || !to || from === to} onClick={addLink}>
                <Plus />
                Add link
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
