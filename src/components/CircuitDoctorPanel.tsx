import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { FlaskConical, HeartPulse, ShieldCheck, Stethoscope } from "lucide-react";
import { diagnoseCircuit, type DoctorResult } from "@/lib/analysis.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const EXAMPLES = [
  "The circuit doesn't power on at all",
  "The relay doesn't click / switch",
  "The output voltage is wrong or unstable",
  "The IC or regulator is overheating",
  "The LED doesn't glow",
];

interface Props {
  imageBase64?: string;
  mimeType?: "image/jpeg";
  boardSummary: string;
  components: { name: string; reference?: string; category: string; estimated_rating: string }[];
  enabled: boolean;
}

export function CircuitDoctorPanel({
  imageBase64,
  mimeType,
  boardSummary,
  components,
  enabled,
}: Props) {
  const [symptom, setSymptom] = useState("");
  const doctor = useServerFn(diagnoseCircuit);
  const mutation = useMutation({
    mutationFn: () =>
      doctor({
        data: {
          image: { imageBase64: imageBase64!, mimeType: mimeType! },
          boardSummary,
          components: components.slice(0, 10),
          symptom: symptom.trim(),
        },
      }),
  });

  useEffect(() => {
    mutation.reset();
    setSymptom("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardSummary]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!imageBase64 || !mimeType || symptom.trim().length < 3) return;
    mutation.mutate();
  }

  const busy = mutation.isPending;
  const failure = mutation.isError || (mutation.data && !mutation.data.ok);
  const result: DoctorResult | null = mutation.data?.ok ? mutation.data.result : null;

  return (
    <section
      aria-labelledby="doctor-heading"
      className="rounded-xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <h2
        id="doctor-heading"
        className="flex items-center gap-2 font-display text-lg font-semibold"
      >
        <Stethoscope className="size-5 text-primary" aria-hidden />
        Circuit Doctor
      </h2>

      {enabled ? (
        <form onSubmit={submit} className="mt-3">
          <label htmlFor="symptom" className="text-sm font-medium">
            What's wrong with this circuit?
          </label>
          <Textarea
            id="symptom"
            value={symptom}
            onChange={(e) => setSymptom(e.target.value)}
            placeholder="Describe the fault in your own words, e.g. “the relay never clicks even though the LED blinks”"
            rows={3}
            maxLength={1000}
            className="mt-1.5"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setSymptom(ex)}
                disabled={busy}
                className="cursor-pointer rounded-full border bg-background px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-50"
              >
                {ex}
              </button>
            ))}
          </div>
          <Button
            type="submit"
            size="sm"
            className="mt-3"
            disabled={busy || symptom.trim().length < 3}
          >
            <HeartPulse />
            {busy ? "Diagnosing…" : "Diagnose the fault"}
          </Button>
        </form>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Upload a photo of your own board, then describe the fault to get troubleshooting help.
        </p>
      )}

      {busy && (
        <p role="status" className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <FlaskConical className="size-4 animate-pulse text-primary" aria-hidden />
          Reviewing the board and your symptom…
        </p>
      )}

      {failure && (
        <div className="mt-3">
          <p role="alert" className="text-sm text-destructive">
            {mutation.data && !mutation.data.ok
              ? mutation.data.message
              : "Something went wrong while diagnosing. Please try again."}
          </p>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => mutation.mutate()}>
            Try again
          </Button>
        </div>
      )}

      {result && (
        <article className="mt-4 space-y-4 text-sm">
          <section className="rounded-lg border border-warning-border bg-warning p-3.5 text-warning-foreground">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 shrink-0" aria-hidden />
              Safety first
            </h3>
            <p className="mt-1.5 leading-relaxed">
              {result.safety_warning ||
                "Disconnect power before touching the circuit, and discharge large capacitors first."}
            </p>
          </section>

          <p className="leading-relaxed">
            <span className="font-semibold">Diagnosis: </span>
            {result.diagnosis_summary}
          </p>

          {result.findings.length > 0 ? (
            <ol className="space-y-3">
              {result.findings.map((f, i) => (
                <li key={i} className="rounded-lg border p-3.5">
                  <p className="font-semibold">
                    {i + 1}. {f.cause}
                    <span
                      className={
                        f.confirmed === "confirmed"
                          ? "ml-2 rounded-md border border-destructive/30 bg-destructive/10 px-1.5 py-0.5 align-middle text-[0.625rem] font-bold uppercase text-destructive"
                          : "ml-2 rounded-md border px-1.5 py-0.5 align-middle text-[0.625rem] font-bold uppercase text-muted-foreground"
                      }
                    >
                      {f.confirmed}
                    </span>
                  </p>
                  {f.suspects.length > 0 && (
                    <p className="mt-1.5 text-muted-foreground">
                      <span className="font-medium text-foreground">Suspects: </span>
                      {f.suspects.join(", ")}
                    </p>
                  )}
                  {f.measurements.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Safe measurements
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
                        {f.measurements.map((m, j) => (
                          <li key={j}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {f.expected_values && (
                    <p className="mt-2 rounded-md bg-accent px-2.5 py-1.5 text-[0.8125rem] text-accent-foreground">
                      <span className="font-semibold">Expected reading: </span>
                      {f.expected_values}
                    </p>
                  )}
                  {f.solutions.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        If confirmed, fix it by
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
                        {f.solutions.map((s, j) => (
                          <li key={j}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          ) : null}

          <p className="text-xs text-muted-foreground">
            AI-generated troubleshooting. Suspected faults need confirmation with your own
            measurements — always measure with the board isolated from mains first.
          </p>
        </article>
      )}
    </section>
  );
}
