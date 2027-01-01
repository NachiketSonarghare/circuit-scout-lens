import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ExternalLink, Replace, Sparkles } from "lucide-react";
import { compareReplacements, describeComponent, type Level } from "@/lib/analysis.functions";
import { datasheetUrl, shoppingLinks, type CircuitComponent } from "@/lib/circuit";
import { REPLACEMENT_LABEL, type ReplacementClass, type SpecSource } from "@/lib/insight";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface InsightContext {
  boardSummary: string;
  image?: { imageBase64: string; mimeType: "image/jpeg" };
}

function partPayload(component: CircuitComponent, context: InsightContext) {
  return {
    ...(context.image ? { image: context.image } : {}),
    boardSummary: context.boardSummary.slice(0, 2000),
    component: {
      name: component.name.slice(0, 120),
      ...(component.reference ? { reference: component.reference.slice(0, 12) } : {}),
      category: component.category,
      estimated_rating: component.estimated_rating.slice(0, 200),
      ...(component.pinout ? { pinout: component.pinout.slice(0, 400) } : {}),
    },
  };
}

const LEVELS: { id: Level; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "student", label: "Student" },
  { id: "engineer", label: "Engineer" },
];

const SOURCE_BADGE: Record<SpecSource, { label: string; className: string }> = {
  marked: {
    label: "Marked",
    className: "border-success-border bg-success text-success-foreground",
  },
  typical: {
    label: "Typical",
    className: "border-warning-border bg-warning text-warning-foreground",
  },
  unknown: { label: "Unverified", className: "border-border bg-muted text-muted-foreground" },
};

const heading = "text-xs font-semibold tracking-wide text-muted-foreground uppercase";

function Problem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mt-3 rounded-lg border border-warning-border bg-warning p-3 text-sm text-warning-foreground"
    >
      <p>{message}</p>
      <Button size="sm" variant="outline" className="mt-2" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function SpecSheet({
  component,
  context,
}: {
  component: CircuitComponent;
  context: InsightContext;
}) {
  const [level, setLevel] = useState<Level>("student");
  const describe = useServerFn(describeComponent);
  const mutation = useMutation({
    mutationFn: (lvl: Level) =>
      describe({ data: { ...partPayload(component, context), level: lvl } }),
  });

  function run(lvl: Level) {
    setLevel(lvl);
    mutation.mutate(lvl);
  }

  const busy = mutation.isPending;
  const details = mutation.data?.ok ? mutation.data.result : null;
  const failure = mutation.isError
    ? "Something went wrong while asking the AI. Check your connection and try again."
    : mutation.data && !mutation.data.ok
      ? mutation.data.message
      : null;
  const facts: [string, string][] = details
    ? [
        ["Manufacturer", details.manufacturer],
        ["Part number", details.part_number],
        ["Visible markings", details.visible_markings],
        ["Package", details.package],
        ["Operating temperature", details.operating_temperature],
      ]
    : [];

  return (
    <div>
      <p className="text-sm text-muted-foreground">
        Ask the AI for a full spec sheet of this part. Pick how deep the explanation should go.
      </p>
      <div role="group" aria-label="Spec sheet level" className="mt-3 flex flex-wrap gap-1.5">
        {LEVELS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={Boolean(details || busy) && level === l.id}
            disabled={busy}
            onClick={() => run(l.id)}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              (details || busy) && level === l.id
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {l.label}
          </button>
        ))}
      </div>

      {busy && (
        <p role="status" className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="size-4 animate-pulse text-primary" aria-hidden />
          Writing the spec sheet…
        </p>
      )}
      {failure && !busy && <Problem message={failure} onRetry={() => run(level)} />}

      {details && !busy && (
        <div className="mt-4 space-y-4 text-sm">
          <div>
            <h3 className={heading}>Function</h3>
            <p className="mt-1 leading-relaxed">{details.function}</p>
          </div>

          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className={cn("font-mono text-[0.8125rem]", !value && "text-muted-foreground")}>
                  {value || "Unknown — not readable"}
                </dd>
              </div>
            ))}
          </dl>

          {details.specs.length > 0 && (
            <div>
              <h3 className={heading}>Electrical specifications</h3>
              <ul className="mt-2 divide-y rounded-lg border">
                {details.specs.map((s) => (
                  <li
                    key={s.label}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 px-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block text-xs text-muted-foreground">{s.label}</span>
                      <span className="font-mono text-[0.8125rem]">{s.value}</span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-md border px-1.5 py-0.5 text-[0.6875rem] font-semibold",
                        SOURCE_BADGE[s.source].className,
                      )}
                    >
                      {SOURCE_BADGE[s.source].label}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-xs text-muted-foreground">
                “Marked” follows from the part’s marking or part number. “Typical” is the usual
                value for this kind of part — confirm it in the datasheet.
              </p>
            </div>
          )}

          {details.pin_configuration && (
            <div>
              <h3 className={heading}>Pin configuration</h3>
              <p className="mt-1 leading-relaxed">{details.pin_configuration}</p>
            </div>
          )}
          {details.polarity && (
            <div>
              <h3 className={heading}>Polarity</h3>
              <p className="mt-1 leading-relaxed">{details.polarity}</p>
            </div>
          )}
          {details.applications && (
            <div>
              <h3 className={heading}>Applications</h3>
              <p className="mt-1 leading-relaxed">{details.applications}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const CLASS_BADGE: Record<ReplacementClass, string> = {
  direct: "border-success-border bg-success text-success-foreground",
  conditional: "border-warning-border bg-warning text-warning-foreground",
  modification: "border-warning-border bg-warning text-warning-foreground",
  not_recommended: "border-destructive/30 bg-destructive/10 text-destructive",
};

export function ReplacementCheck({
  component,
  context,
}: {
  component: CircuitComponent;
  context: InsightContext;
}) {
  const compare = useServerFn(compareReplacements);
  const mutation = useMutation({
    mutationFn: () => compare({ data: partPayload(component, context) }),
  });

  const busy = mutation.isPending;
  const report = mutation.data?.ok ? mutation.data.result : null;
  const failure = mutation.isError
    ? "Something went wrong while asking the AI. Check your connection and try again."
    : mutation.data && !mutation.data.ok
      ? mutation.data.message
      : null;

  return (
    <div>
      <p className="text-sm text-muted-foreground">
        Compare real alternative parts against this one, spec by spec, before you swap it.
      </p>
      {!report && (
        <Button className="mt-3 w-full" disabled={busy} onClick={() => mutation.mutate()}>
          <Replace />
          {busy ? "Comparing parts…" : "Find replacements"}
        </Button>
      )}
      {failure && !busy && <Problem message={failure} onRetry={() => mutation.mutate()} />}

      {report && (
        <div className="mt-4 space-y-4 text-sm">
          {report.original_summary && (
            <p className="rounded-lg bg-accent px-3 py-2 text-accent-foreground">
              <span className="font-semibold">Must match: </span>
              {report.original_summary}
            </p>
          )}
          <ul className="space-y-4">
            {report.replacements.map((r) => (
              <li key={r.name} className="rounded-lg border p-3">
                <h3 className="font-semibold">{r.name}</h3>
                <span
                  className={cn(
                    "mt-1.5 inline-block rounded-md border px-2 py-0.5 text-xs font-semibold",
                    CLASS_BADGE[r.classification],
                  )}
                >
                  {REPLACEMENT_LABEL[r.classification]}
                </span>

                {r.comparison.length > 0 && (
                  <table className="mt-3 w-full table-fixed text-left text-xs">
                    <thead className="text-muted-foreground">
                      <tr>
                        <th className="w-[34%] pb-1 font-medium">Spec</th>
                        <th className="pb-1 font-medium">Original</th>
                        <th className="pb-1 font-medium">This part</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {r.comparison.map((row) => (
                        <tr key={row.parameter} className="align-top">
                          <th className="py-1.5 pr-2 font-medium wrap-break-word">
                            {row.parameter}
                          </th>
                          <td className="py-1.5 pr-2 font-mono wrap-break-word">
                            {row.original || "unknown"}
                          </td>
                          <td className="py-1.5 font-mono wrap-break-word">
                            {row.alternative || "unknown"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {r.advantages.length > 0 && (
                  <div className="mt-3">
                    <p className={heading}>Advantages</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {r.advantages.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {r.limitations.length > 0 && (
                  <div className="mt-3">
                    <p className={heading}>Limitations</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {r.limitations.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {r.required_modifications && (
                  <p className="mt-3 rounded-md bg-warning px-2.5 py-1.5 text-warning-foreground">
                    <span className="font-semibold">Changes needed: </span>
                    {r.required_modifications}
                  </p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button asChild variant="outline" size="sm">
                    <a href={datasheetUrl(r.name)} target="_blank" rel="noopener noreferrer">
                      Datasheet
                      <ExternalLink aria-hidden />
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <a
                      href={shoppingLinks(r.name)[0]?.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Buy
                      <ExternalLink aria-hidden />
                    </a>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            AI comparison from general part knowledge — confirm every value in both datasheets
            before swapping a part.
          </p>
        </div>
      )}
    </div>
  );
}
