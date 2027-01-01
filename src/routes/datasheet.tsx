import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  FileText,
  FileUp,
  HelpCircle,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validatePdfFile, type DatasheetAnalysis, type DatasheetAnswer } from "@/lib/datasheet";
import { analyzeDatasheet, askDatasheet } from "@/lib/datasheet.functions";

export const Route = createFileRoute("/datasheet")({
  head: () => ({
    meta: [{ title: "Datasheet Intelligence — CircuitLens" }],
  }),
  component: DatasheetPage,
});

interface QaEntry {
  question: string;
  answer: DatasheetAnswer;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

function DatasheetPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<DatasheetAnalysis | null>(null);
  const [question, setQuestion] = useState("");
  const [qaHistory, setQaHistory] = useState<QaEntry[]>([]);

  const analyseFn = useServerFn(analyzeDatasheet);
  const askFn = useServerFn(askDatasheet);

  const analyseMutation = useMutation({
    mutationFn: (b64: string) => analyseFn({ data: { pdfBase64: b64 } }),
    onSuccess: (res) => {
      if (res.ok) setAnalysis(res.result);
    },
  });

  const askMutation = useMutation({
    mutationFn: (input: { pdfBase64: string; question: string }) => askFn({ data: input }),
    onSuccess: (res, vars) => {
      if (res.ok) {
        setQaHistory((prev) => [{ question: vars.question, answer: res.result }, ...prev]);
        setQuestion("");
      }
    },
  });

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const err = validatePdfFile(file);
    if (err) {
      setFileError(err);
      return;
    }
    setFileError(null);
    setAnalysis(null);
    setQaHistory([]);
    try {
      const b64 = await fileToBase64(file);
      setFileName(file.name);
      setPdfBase64(b64);
      analyseMutation.mutate(b64);
    } catch {
      setFileError("Couldn't read that PDF file. Please try another datasheet.");
    }
  }

  function handleAsk(e: FormEvent) {
    e.preventDefault();
    if (!pdfBase64 || !question.trim()) return;
    askMutation.mutate({ pdfBase64, question: question.trim() });
  }

  const analyseError = analyseMutation.isError
    ? "Failed to reach the AI service. Check your connection and try again."
    : analyseMutation.data && !analyseMutation.data.ok
      ? analyseMutation.data.message
      : null;

  const askError = askMutation.isError
    ? "Failed to answer that question. Please try again."
    : askMutation.data && !askMutation.data.ok
      ? askMutation.data.message
      : null;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Datasheet Intelligence
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload any component PDF datasheet (up to 10 MB) to extract pinouts, ratings, and ask
              questions with page citations.
            </p>
          </div>
          <div>
            <Button onClick={() => fileRef.current?.click()} disabled={analyseMutation.isPending}>
              <FileUp />
              {fileName ? "Upload another PDF" : "Upload PDF Datasheet"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFile}
              className="sr-only"
              aria-label="Upload PDF datasheet"
            />
          </div>
        </div>

        {fileError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            {fileError}
          </div>
        )}

        {!pdfBase64 && (
          <section className="rounded-xl border border-dashed bg-card p-10 text-center">
            <FileText className="mx-auto size-10 text-primary" aria-hidden />
            <h2 className="mt-3 font-display text-lg font-semibold">No datasheet loaded</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Upload a PDF datasheet for an IC, MOSFET, op-amp, voltage regulator, or sensor.
              Gemini reads the PDF directly on the server — your API key is never exposed.
            </p>
            <Button className="mt-5" onClick={() => fileRef.current?.click()}>
              <FileUp />
              Choose PDF file
            </Button>
          </section>
        )}

        {analyseMutation.isPending && (
          <div className="flex items-center gap-3 rounded-xl border bg-card p-6 text-sm">
            <Loader2 className="size-5 animate-spin text-primary" />
            <span>Reading {fileName} and extracting pinouts, ratings, and characteristics…</span>
          </div>
        )}

        {analyseError && (
          <div
            role="alert"
            className="rounded-xl border border-warning-border bg-warning p-4 text-sm text-warning-foreground"
          >
            <p className="font-semibold">Couldn't analyse {fileName}</p>
            <p className="mt-1">{analyseError}</p>
            {pdfBase64 && (
              <Button
                size="sm"
                className="mt-3"
                onClick={() => analyseMutation.mutate(pdfBase64)}
              >
                Retry analysis
              </Button>
            )}
          </div>
        )}

        {pdfBase64 && (
          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold">
              <HelpCircle className="size-4 text-primary" />
              Ask about {fileName}
            </h2>
            <form onSubmit={handleAsk} className="mt-3 flex gap-2">
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. What is the maximum gate-source voltage or dropout at 500 mA?"
                disabled={askMutation.isPending}
              />
              <Button type="submit" disabled={askMutation.isPending || !question.trim()}>
                {askMutation.isPending ? <Loader2 className="animate-spin" /> : <Send />}
                Ask
              </Button>
            </form>
            {askError && <p className="mt-2 text-sm text-destructive">{askError}</p>}

            {qaHistory.length > 0 && (
              <ul className="mt-4 space-y-3">
                {qaHistory.map((entry, idx) => (
                  <li key={idx} className="rounded-lg border bg-background p-4 text-sm">
                    <p className="font-semibold text-foreground">{entry.question}</p>
                    <p className="mt-1.5 leading-relaxed text-muted-foreground">
                      {entry.answer.answer}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {entry.answer.page_references.length > 0 && (
                        <span className="rounded-full border border-primary/30 bg-accent px-2.5 py-0.5 font-mono text-xs font-medium text-accent-foreground">
                          Pages: {entry.answer.page_references.join(", ")}
                        </span>
                      )}
                      {entry.answer.caution && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning px-2.5 py-0.5 text-xs text-warning-foreground">
                          <ShieldAlert className="size-3" />
                          {entry.answer.caution}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {analysis && (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border bg-card p-5 shadow-sm lg:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                <h2 className="font-display text-xl font-bold">{analysis.component_name}</h2>
                {analysis.part_number && (
                  <span className="rounded bg-accent px-2 py-0.5 font-mono text-xs font-semibold text-accent-foreground">
                    {analysis.part_number}
                  </span>
                )}
                {analysis.manufacturer && (
                  <span className="text-sm text-muted-foreground">by {analysis.manufacturer}</span>
                )}
              </div>
              {analysis.summary && (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {analysis.summary}
                </p>
              )}
              {analysis.package_info && (
                <p className="mt-2 text-xs text-muted-foreground">
                  <strong className="text-foreground">Packages:</strong> {analysis.package_info}
                </p>
              )}
            </section>

            {analysis.pin_diagram.length > 0 && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h3 className="font-display text-base font-semibold">Pin Configuration</h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-2 pr-3">Pin</th>
                        <th className="py-2 pr-3">Name</th>
                        <th className="py-2">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {analysis.pin_diagram.map((p, i) => (
                        <tr key={i}>
                          <td className="py-2 pr-3 font-mono font-semibold">{p.pin}</td>
                          <td className="py-2 pr-3 font-mono">{p.name}</td>
                          <td className="py-2 text-muted-foreground">{p.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {analysis.absolute_max_ratings.length > 0 && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h3 className="font-display text-base font-semibold">Absolute Maximum Ratings</h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-2 pr-3">Parameter</th>
                        <th className="py-2 pr-3">Limit</th>
                        <th className="py-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {analysis.absolute_max_ratings.map((r, i) => (
                        <tr key={i}>
                          <td className="py-2 pr-3 font-medium">{r.parameter}</td>
                          <td className="py-2 pr-3 font-mono text-primary">{r.value}</td>
                          <td className="py-2 text-muted-foreground">{r.notes || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {analysis.electrical_characteristics.length > 0 && (
              <section className="rounded-xl border bg-card p-5 shadow-sm lg:col-span-2">
                <h3 className="font-display text-base font-semibold">
                  Electrical Characteristics
                </h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-2 pr-3">Parameter</th>
                        <th className="py-2 pr-3">Min</th>
                        <th className="py-2 pr-3">Typ</th>
                        <th className="py-2 pr-3">Max</th>
                        <th className="py-2 pr-3">Unit</th>
                        <th className="py-2">Conditions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {analysis.electrical_characteristics.map((c, i) => (
                        <tr key={i}>
                          <td className="py-2 pr-3 font-medium">{c.parameter}</td>
                          <td className="py-2 pr-3 font-mono">{c.min || "—"}</td>
                          <td className="py-2 pr-3 font-mono">{c.typ || "—"}</td>
                          <td className="py-2 pr-3 font-mono">{c.max || "—"}</td>
                          <td className="py-2 pr-3 font-mono">{c.unit || "—"}</td>
                          <td className="py-2 text-muted-foreground">{c.conditions || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {(analysis.operating_conditions.length > 0 ||
              analysis.application_circuits.length > 0) && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h3 className="font-display text-base font-semibold">
                  Operating Conditions &amp; Applications
                </h3>
                {analysis.operating_conditions.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {analysis.operating_conditions.map((o, i) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ul>
                )}
                {analysis.application_circuits.length > 0 && (
                  <>
                    <h4 className="mt-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Application Circuits
                    </h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                      {analysis.application_circuits.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            )}

            {analysis.recommended_replacements.length > 0 && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h3 className="font-display text-base font-semibold">
                  Recommended Replacements
                </h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {analysis.recommended_replacements.map((r, i) => (
                    <li key={i} className="rounded-lg border bg-background p-3">
                      <p className="font-mono font-semibold text-primary">{r.part_number}</p>
                      <p className="mt-0.5 text-muted-foreground">{r.reason}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
