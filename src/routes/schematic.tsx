import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type ChangeEvent } from "react";
import {
  Check,
  Download,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { prepareImage, validateImageFile, type PreparedImage } from "@/lib/image";
import { sameEdge, type PcbSchematicResult, type SchematicEdgeStatus } from "@/lib/schematic";
import { analyzePcbSchematic } from "@/lib/schematic.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/schematic")({
  head: () => ({
    meta: [{ title: "PCB to Schematic Assistance — CircuitLens" }],
  }),
  component: SchematicPage,
});

const EDGE_BADGE: Record<SchematicEdgeStatus, { label: string; className: string }> = {
  visible_trace: {
    label: "Visible trace",
    className: "border-primary/30 bg-accent text-accent-foreground",
  },
  inferred: {
    label: "Inferred (verify)",
    className: "border-warning-border bg-warning text-warning-foreground",
  },
  confirmed: {
    label: "Confirmed by you",
    className: "border-success-border bg-success text-success-foreground",
  },
};

function SchematicPage() {
  const frontRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLInputElement>(null);
  const [front, setFront] = useState<PreparedImage | null>(null);
  const [back, setBack] = useState<PreparedImage | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<PcbSchematicResult | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [netName, setNetName] = useState("");

  const runFn = useServerFn(analyzePcbSchematic);
  const mutation = useMutation({
    mutationFn: () => {
      if (!front) throw new Error("Front image required");
      return runFn({
        data: {
          front: { imageBase64: front.base64, mimeType: front.mimeType },
          ...(back ? { back: { imageBase64: back.base64, mimeType: back.mimeType } } : {}),
        },
      });
    },
    onSuccess: (res) => {
      if (res.ok) {
        setResult(res.result);
        setSelectedNodeId(null);
      }
    },
  });

  async function pickPhoto(side: "front" | "back", e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setFileError(err);
      return;
    }
    setFileError(null);
    try {
      const prepared = await prepareImage(file);
      if (side === "front") setFront(prepared);
      else setBack(prepared);
    } catch {
      setFileError("Couldn't open that image. Please try another JPG, PNG, or WebP.");
    }
  }

  function addManualEdge() {
    if (!result) return;
    const a = Number(fromId);
    const b = Number(toId);
    if (!a || !b || a === b) return;
    const nextNet = netName.trim() || "Confirmed net";
    const exists = result.edges.some((e) => sameEdge(e, a, b));
    setResult({
      ...result,
      edges: exists
        ? result.edges.map((e) =>
            sameEdge(e, a, b) ? { ...e, net_name: nextNet, status: "confirmed" } : e,
          )
        : [...result.edges, { from: a, to: b, net_name: nextNet, status: "confirmed" }],
    });
    setFromId("");
    setToId("");
    setNetName("");
  }

  function confirmEdge(a: number, b: number) {
    if (!result) return;
    setResult({
      ...result,
      edges: result.edges.map((e) =>
        sameEdge(e, a, b) ? { ...e, status: "confirmed" } : e,
      ),
    });
  }

  function removeEdge(a: number, b: number) {
    if (!result) return;
    setResult({
      ...result,
      edges: result.edges.filter((e) => !sameEdge(e, a, b)),
    });
  }

  function exportNetlist() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "circuitlens-schematic-netlist.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const failure = mutation.isError
    ? "Failed to reach the AI service. Check your connection and try again."
    : mutation.data && !mutation.data.ok
      ? mutation.data.message
      : null;

  const nodeMap = new Map(result?.nodes.map((n) => [n.id, n]) ?? []);
  const visibleEdges =
    result && selectedNodeId !== null
      ? result.edges.filter((e) => e.from === selectedNodeId || e.to === selectedNodeId)
      : (result?.edges ?? []);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            PCB-to-Schematic Assistance
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload front and back PCB photos to map visible copper traces, functional sections, and
            an editable preliminary schematic.
          </p>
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

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold">1. Front Side (Component Side) *</h2>
              <Button size="sm" variant="outline" onClick={() => frontRef.current?.click()}>
                <ImagePlus />
                {front ? "Change" : "Upload front"}
              </Button>
              <input
                ref={frontRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => pickPhoto("front", e)}
                className="sr-only"
              />
            </div>
            {front ? (
              <img
                src={front.src}
                alt="PCB front side"
                className="mt-3 max-h-60 w-full rounded-lg border bg-stage object-contain"
              />
            ) : (
              <div className="mt-3 flex h-44 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                Upload top/component side photo
              </div>
            )}
          </div>

          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold">2. Back Side (Copper / Solder Side)</h2>
              <Button size="sm" variant="outline" onClick={() => backRef.current?.click()}>
                <ImagePlus />
                {back ? "Change" : "Upload back (optional)"}
              </Button>
              <input
                ref={backRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => pickPhoto("back", e)}
                className="sr-only"
              />
            </div>
            {back ? (
              <img
                src={back.src}
                alt="PCB back side"
                className="mt-3 max-h-60 w-full rounded-lg border bg-stage object-contain"
              />
            ) : (
              <div className="mt-3 flex h-44 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                Optional: upload bottom copper traces for better accuracy
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            disabled={!front || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {mutation.isPending ? "Tracing PCB…" : "Generate Editable Schematic"}
          </Button>
          {result && (
            <Button variant="outline" onClick={exportNetlist}>
              <Download />
              Export Netlist JSON
            </Button>
          )}
        </div>

        {failure && (
          <div
            role="alert"
            className="rounded-xl border border-warning-border bg-warning p-4 text-sm text-warning-foreground"
          >
            {failure}
          </div>
        )}

        {result && (
          <div className="space-y-6">
            <div className="rounded-xl border border-warning-border bg-warning p-4 text-sm text-warning-foreground">
              <p className="font-semibold">Engineering Honesty Notice</p>
              <p className="mt-1">{result.evidence_note}</p>
            </div>

            <section className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold">
                  Interactive Block &amp; Netlist Diagram
                </h2>
                {selectedNodeId !== null && (
                  <Button size="sm" variant="ghost" onClick={() => setSelectedNodeId(null)}>
                    Show all nets
                  </Button>
                )}
              </div>
              {result.summary && (
                <p className="mt-1 text-sm text-muted-foreground">{result.summary}</p>
              )}

              <div className="mt-4 overflow-x-auto rounded-lg border bg-stage p-3">
                <svg
                  viewBox="0 0 800 420"
                  className="h-auto min-w-[600px] w-full"
                  role="img"
                  aria-label="Editable PCB schematic block diagram"
                >
                  {result.edges.map((e, idx) => {
                    const a = nodeMap.get(e.from);
                    const b = nodeMap.get(e.to);
                    if (!a || !b) return null;
                    const x1 = (a.x / 100) * 800;
                    const y1 = (a.y / 100) * 420;
                    const x2 = (b.x / 100) * 800;
                    const y2 = (b.y / 100) * 420;
                    const active =
                      selectedNodeId === null ||
                      e.from === selectedNodeId ||
                      e.to === selectedNodeId;
                    return (
                      <g key={idx} opacity={active ? 1 : 0.25}>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={
                            e.status === "confirmed"
                              ? "#15803d"
                              : e.status === "visible_trace"
                                ? "#0f766e"
                                : "#b45309"
                          }
                          strokeWidth={2.5}
                          strokeDasharray={e.status === "inferred" ? "6 4" : undefined}
                        />
                        <text
                          x={(x1 + x2) / 2}
                          y={(y1 + y2) / 2 - 6}
                          textAnchor="middle"
                          fontSize={10}
                          fill="#334155"
                          fontFamily="monospace"
                        >
                          {e.net_name}
                        </text>
                      </g>
                    );
                  })}

                  {result.nodes.map((n) => {
                    const cx = (n.x / 100) * 800;
                    const cy = (n.y / 100) * 420;
                    const selected = n.id === selectedNodeId;
                    return (
                      <g
                        key={n.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedNodeId(selected ? null : n.id)}
                      >
                        <rect
                          x={cx - 56}
                          y={cy - 22}
                          width={112}
                          height={44}
                          rx={8}
                          fill={selected ? "#0f172a" : "#ffffff"}
                          stroke={selected ? "#0f766e" : "#94a3b8"}
                          strokeWidth={selected ? 2.5 : 1.5}
                        />
                        <text
                          x={cx}
                          y={cy - 3}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight="bold"
                          fontFamily="monospace"
                          fill={selected ? "#5eead4" : "#0f766e"}
                        >
                          {n.reference}
                        </text>
                        <text
                          x={cx}
                          y={cy + 12}
                          textAnchor="middle"
                          fontSize={10}
                          fill={selected ? "#f8fafc" : "#1e293b"}
                        >
                          {n.name.length > 16 ? `${n.name.slice(0, 15)}…` : n.name}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h3 className="font-display text-base font-semibold">
                  Connections &amp; Manual Correction
                </h3>
                <ul className="mt-3 space-y-2">
                  {visibleEdges.map((e, i) => {
                    const a = nodeMap.get(e.from);
                    const b = nodeMap.get(e.to);
                    const badge = EDGE_BADGE[e.status];
                    return (
                      <li
                        key={i}
                        className="flex items-center justify-between gap-2 rounded-lg border bg-background p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono font-semibold">
                            {a?.reference ?? e.from} → {b?.reference ?? e.to}{" "}
                            <span className="text-muted-foreground">({e.net_name})</span>
                          </p>
                          <span
                            className={cn(
                              "mt-1 inline-block rounded-full border px-2 py-0.5 text-[0.6875rem] font-medium",
                              badge.className,
                            )}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          {e.status !== "confirmed" && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-7 text-primary"
                              aria-label="Confirm connection"
                              onClick={() => confirmEdge(e.from, e.to)}
                            >
                              <Check className="size-3.5" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            aria-label="Delete connection"
                            onClick={() => removeEdge(e.from, e.to)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 grid gap-2 border-t pt-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
                  <Select value={fromId} onValueChange={setFromId}>
                    <SelectTrigger>
                      <SelectValue placeholder="From" />
                    </SelectTrigger>
                    <SelectContent>
                      {result.nodes.map((n) => (
                        <SelectItem key={n.id} value={String(n.id)}>
                          {n.reference} {n.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={toId} onValueChange={setToId}>
                    <SelectTrigger>
                      <SelectValue placeholder="To" />
                    </SelectTrigger>
                    <SelectContent>
                      {result.nodes.map((n) => (
                        <SelectItem key={n.id} value={String(n.id)}>
                          {n.reference} {n.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Net name (e.g. +5V)"
                    value={netName}
                    onChange={(e) => setNetName(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!fromId || !toId || fromId === toId}
                    onClick={addManualEdge}
                  >
                    <Plus />
                    Add
                  </Button>
                </div>
              </section>

              <section className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
                <div>
                  <h3 className="font-display text-base font-semibold">Circuit Sections</h3>
                  <ul className="mt-2 space-y-2 text-sm">
                    {result.sections.map((s, i) => (
                      <li key={i} className="rounded-lg border bg-background p-3">
                        <p className="font-semibold">{s.name}</p>
                        <p className="mt-0.5 text-muted-foreground">{s.description}</p>
                      </li>
                    ))}
                  </ul>
                </div>
                {result.connectors.length > 0 && (
                  <div>
                    <h3 className="font-display text-base font-semibold">Connectors</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                      {result.connectors.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
