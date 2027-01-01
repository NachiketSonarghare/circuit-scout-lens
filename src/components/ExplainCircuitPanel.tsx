import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { BrainCircuit, GraduationCap, Microscope, Sparkles } from "lucide-react";
import { explainCircuit, type Level } from "@/lib/analysis.functions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: "beginner", label: "Beginner", hint: "Everyday language" },
  { id: "student", label: "Student", hint: "B.Tech level" },
  { id: "engineer", label: "Engineer", hint: "Deep technical" },
];

interface Props {
  imageBase64?: string;
  mimeType?: "image/jpeg";
  boardSummary: string;
  /** Sample boards have no photo to analyse; the explanation still works from the summary. */
  enabled: boolean;
}

export function ExplainCircuitPanel({ imageBase64, mimeType, boardSummary, enabled }: Props) {
  const [level, setLevel] = useState<Level>("student");
  const explain = useServerFn(explainCircuit);
  const mutation = useMutation({
    mutationFn: (lvl: Level) =>
      explain({
        data: {
          image: { imageBase64: imageBase64!, mimeType: mimeType! },
          boardSummary,
          level: lvl,
        },
      }),
  });

  useEffect(() => {
    mutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardSummary]);

  function run(lvl: Level) {
    setLevel(lvl);
    if (!imageBase64 || !mimeType) return;
    mutation.mutate(lvl);
  }

  const busy = mutation.isPending;
  const failure = mutation.isError || (mutation.data && !mutation.data.ok);
  const explanation = mutation.data?.ok ? mutation.data.result : null;

  return (
    <section
      aria-labelledby="explain-heading"
      className="rounded-xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="explain-heading"
          className="flex items-center gap-2 font-display text-lg font-semibold"
        >
          <BrainCircuit className="size-5 text-primary" aria-hidden />
          Explain my circuit
        </h2>
        <div role="group" aria-label="Explanation level" className="flex gap-1.5">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={level === l.id}
              disabled={busy || !enabled}
              onClick={() => run(l.id)}
              title={l.hint}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                level === l.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {!enabled ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Upload a photo of your own board to get an AI explanation of how it works.
        </p>
      ) : busy ? (
        <p role="status" className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="size-4 animate-pulse text-primary" aria-hidden />
          Reading the circuit and writing a {level} explanation…
        </p>
      ) : failure ? (
        <div className="mt-3">
          <p role="alert" className="text-sm text-destructive">
            {mutation.data && !mutation.data.ok
              ? mutation.data.message
              : "Something went wrong while explaining the circuit. Please try again."}
          </p>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => run(level)}>
            Try again
          </Button>
        </div>
      ) : explanation ? (
        <article className="mt-4 space-y-4 text-sm">
          <Block
            title="What this circuit does"
            icon={<GraduationCap className="size-4 text-primary" aria-hidden />}
          >
            {explanation.what_it_does || "The photo was too unclear to explain."}
          </Block>
          <Block title="Working principle">{explanation.working_principle}</Block>
          {explanation.functional_blocks.length > 0 && (
            <Block title="Functional blocks">
              <ul className="space-y-2">
                {explanation.functional_blocks.map((b) => (
                  <li key={b.name} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-2">
                    <span className="text-[0.8125rem] font-semibold">{b.name}</span>
                    <span className="leading-relaxed text-muted-foreground">{b.explanation}</span>
                  </li>
                ))}
              </ul>
            </Block>
          )}
          {explanation.protection && (
            <Block
              title="Protection"
              icon={<Microscope className="size-4 text-primary" aria-hidden />}
            >
              {explanation.protection}
            </Block>
          )}
          {explanation.applications && (
            <Block title="Applications">{explanation.applications}</Block>
          )}
          <p className="text-xs text-muted-foreground">
            AI-generated explanation based on the photo. Verify against the schematic or datasheet
            before building or modifying the circuit.
          </p>
        </article>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Pick a level to get an explanation of what this board does and how it works.
        </p>
      )}
    </section>
  );
}

function Block({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {icon}
        {title}
      </h3>
      <div className="mt-1 leading-relaxed">{children}</div>
    </section>
  );
}
