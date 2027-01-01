import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, FlaskConical, GraduationCap, Lightbulb, RotateCcw, XCircle } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import {
  LEARNING_MODULES,
  QUIZ_QUESTIONS,
  type LearningLevel,
  type LearningModule,
} from "@/lib/learn";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/learn")({
  head: () => ({
    meta: [{ title: "Learn Electronics — CircuitLens" }],
  }),
  component: LearnPage,
});

function CircuitDiagram({ kind }: { kind: LearningModule["diagramKind"] }) {
  return (
    <svg
      viewBox="0 0 320 140"
      className="h-36 w-full rounded-lg border bg-stage p-2"
      role="img"
      aria-label={`Circuit diagram for ${kind}`}
    >
      {kind === "voltage-divider" && (
        <g stroke="#0f172a" strokeWidth="2" fill="none" fontFamily="monospace" fontSize="11">
          <text x="20" y="25" fill="#0f766e" stroke="none">+5V (Vin)</text>
          <line x1="85" y1="22" x2="150" y2="22" />
          <rect x="138" y="34" width="24" height="30" rx="3" fill="#ffffff" stroke="#0f766e" />
          <line x1="150" y1="22" x2="150" y2="34" />
          <line x1="150" y1="64" x2="150" y2="82" />
          <text x="170" y="53" fill="#0f172a" stroke="none">R1 (1k)</text>
          <line x1="150" y1="73" x2="245" y2="73" />
          <circle cx="245" cy="73" r="3" fill="#0f766e" />
          <text x="253" y="77" fill="#0f766e" stroke="none">Vout ~3.3V</text>
          <rect x="138" y="82" width="24" height="30" rx="3" fill="#ffffff" stroke="#0f766e" />
          <text x="170" y="101" fill="#0f172a" stroke="none">R2 (2k)</text>
          <line x1="150" y1="112" x2="150" y2="128" />
          <line x1="136" y1="128" x2="164" y2="128" />
          <text x="172" y="131" fill="#475569" stroke="none">GND</text>
        </g>
      )}
      {kind === "relay-driver" && (
        <g stroke="#0f172a" strokeWidth="2" fill="none" fontFamily="monospace" fontSize="10">
          <text x="18" y="24" fill="#0f766e" stroke="none">+5V</text>
          <line x1="45" y1="20" x2="180" y2="20" />
          <rect x="120" y="34" width="32" height="32" rx="4" fill="#ffffff" stroke="#0f766e" />
          <text x="124" y="54" fill="#0f172a" stroke="none">COIL</text>
          <line x1="136" y1="20" x2="136" y2="34" />
          <line x1="136" y1="66" x2="136" y2="88" />
          <rect x="166" y="38" width="28" height="22" rx="3" fill="#fffbeb" stroke="#b45309" />
          <text x="170" y="53" fill="#b45309" stroke="none">1N4007</text>
          <line x1="180" y1="20" x2="180" y2="38" />
          <line x1="180" y1="60" x2="180" y2="76" />
          <line x1="136" y1="76" x2="180" y2="76" />
          <circle cx="136" cy="100" r="12" fill="#ffffff" stroke="#0f172a" />
          <text x="128" y="104" fill="#0f172a" stroke="none">Q1</text>
          <line x1="65" y1="100" x2="124" y2="100" />
          <rect x="75" y="92" width="30" height="16" rx="2" fill="#ffffff" stroke="#0f766e" />
          <text x="80" y="104" fill="#0f172a" stroke="none">1k</text>
          <text x="18" y="104" fill="#0f766e" stroke="none">GPIO</text>
          <line x1="136" y1="112" x2="136" y2="128" />
          <line x1="122" y1="128" x2="150" y2="128" />
          <text x="158" y="131" fill="#475569" stroke="none">GND</text>
        </g>
      )}
      {kind === "rc-filter" && (
        <g stroke="#0f172a" strokeWidth="2" fill="none" fontFamily="monospace" fontSize="11">
          <text x="16" y="48" fill="#0f766e" stroke="none">PWM IN</text>
          <line x1="64" y1="44" x2="96" y2="44" />
          <rect x="96" y="34" width="46" height="20" rx="3" fill="#ffffff" stroke="#0f766e" />
          <text x="106" y="48" fill="#0f172a" stroke="none">10k</text>
          <line x1="142" y1="44" x2="235" y2="44" />
          <text x="242" y="48" fill="#0f766e" stroke="none">Vout DC</text>
          <line x1="185" y1="44" x2="185" y2="75" />
          <line x1="170" y1="75" x2="200" y2="75" stroke="#0f766e" strokeWidth="3" />
          <line x1="170" y1="84" x2="200" y2="84" stroke="#0f766e" strokeWidth="3" />
          <text x="208" y="84" fill="#0f172a" stroke="none">1uF</text>
          <line x1="185" y1="84" x2="185" y2="120" />
          <line x1="170" y1="120" x2="200" y2="120" />
          <text x="208" y="124" fill="#475569" stroke="none">GND</text>
        </g>
      )}
      {kind === "mosfet-pwm" && (
        <g stroke="#0f172a" strokeWidth="2" fill="none" fontFamily="monospace" fontSize="10">
          <text x="16" y="24" fill="#0f766e" stroke="none">+12V</text>
          <line x1="52" y1="20" x2="175" y2="20" />
          <rect x="155" y="32" width="40" height="26" rx="4" fill="#ffffff" stroke="#0f766e" />
          <text x="161" y="49" fill="#0f172a" stroke="none">LOAD</text>
          <line x1="175" y1="20" x2="175" y2="32" />
          <line x1="175" y1="58" x2="175" y2="82" />
          <rect x="155" y="82" width="40" height="24" rx="4" fill="#ffffff" stroke="#0f172a" />
          <text x="160" y="98" fill="#0f172a" stroke="none">MOSFET</text>
          <line x1="60" y1="94" x2="155" y2="94" />
          <rect x="75" y="86" width="32" height="16" rx="2" fill="#ffffff" stroke="#0f766e" />
          <text x="80" y="98" fill="#0f172a" stroke="none">100R</text>
          <text x="16" y="98" fill="#0f766e" stroke="none">PWM</text>
          <line x1="125" y1="94" x2="125" y2="126" />
          <text x="90" y="116" fill="#475569" stroke="none">10k</text>
          <line x1="175" y1="106" x2="175" y2="126" />
          <line x1="115" y1="126" x2="195" y2="126" />
          <text x="202" y="129" fill="#475569" stroke="none">GND</text>
        </g>
      )}
    </svg>
  );
}

function LearnPage() {
  const [level, setLevel] = useState<LearningLevel | "All">("All");
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const modules =
    level === "All" ? LEARNING_MODULES : LEARNING_MODULES.filter((m) => m.level === level);
  const questions =
    level === "All" ? QUIZ_QUESTIONS : QUIZ_QUESTIONS.filter((q) => q.level === level);

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const correctCount = questions.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Learn Electronics</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Tutorials, pinout guides, practical bench experiments, and interactive B.Tech EEE/ECE
              quizzes.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter learning path">
            {(["All", "Beginner", "Intermediate (B.Tech EEE/ECE)", "Advanced"] as const).map(
              (lvl) => (
                <button
                  key={lvl}
                  type="button"
                  aria-pressed={level === lvl}
                  onClick={() => setLevel(lvl)}
                  className={cn(
                    "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    level === lvl
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  {lvl}
                </button>
              ),
            )}
          </div>
        </div>

        <section className="grid gap-6 lg:grid-cols-2">
          {modules.map((mod) => (
            <article key={mod.id} className="flex flex-col rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-primary/30 bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                  {mod.level}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {mod.topic} · {mod.duration}
                </span>
              </div>
              <h2 className="mt-2 font-display text-lg font-bold">{mod.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{mod.summary}</p>

              <div className="mt-4">
                <CircuitDiagram kind={mod.diagramKind} />
              </div>

              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-foreground">
                {mod.keyPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>

              <div className="mt-4 rounded-lg border bg-background p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-primary">
                  <Lightbulb className="size-3.5 shrink-0" />
                  Pinout &amp; Orientation Tip
                </p>
                <p className="mt-1 text-muted-foreground">{mod.pinoutTip}</p>
              </div>

              <div className="mt-4 rounded-lg border bg-muted/40 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <FlaskConical className="size-3.5 shrink-0 text-primary" />
                  Lab Experiment: {mod.experiment.title}
                </p>
                <p className="mt-1 font-mono text-[0.6875rem] text-muted-foreground">
                  Parts: {mod.experiment.parts.join(" · ")}
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-muted-foreground">
                  {mod.experiment.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </div>
            </article>
          ))}
        </section>

        <section className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <GraduationCap className="size-5 text-primary" />
                Interactive Knowledge Check
              </h2>
              <p className="text-sm text-muted-foreground">
                Score: {correctCount} / {questions.length} ({answeredCount} answered)
              </p>
            </div>
            {answeredCount > 0 && (
              <Button size="sm" variant="outline" onClick={() => setAnswers({})}>
                <RotateCcw />
                Reset quiz
              </Button>
            )}
          </div>

          <div className="mt-4 space-y-5">
            {questions.map((q, qIdx) => {
              const chosen = answers[q.id];
              const isAnswered = chosen !== undefined;
              return (
                <div key={q.id} className="rounded-lg border bg-background p-4">
                  <p className="text-xs font-semibold text-primary">{q.level}</p>
                  <p className="mt-1 font-medium text-foreground">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => {
                      const isThis = chosen === oIdx;
                      const isRight = q.correctIndex === oIdx;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className={cn(
                            "flex cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors",
                            !isAnswered && "hover:border-primary hover:bg-accent",
                            isAnswered &&
                              isRight &&
                              "border-success-border bg-success text-success-foreground",
                            isAnswered &&
                              isThis &&
                              !isRight &&
                              "border-destructive/40 bg-destructive/10 text-destructive",
                          )}
                        >
                          <span>{opt}</span>
                          {isAnswered && isRight && <CheckCircle2 className="size-4 shrink-0" />}
                          {isAnswered && isThis && !isRight && (
                            <XCircle className="size-4 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      <strong className="text-foreground">Explanation:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
