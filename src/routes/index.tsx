import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import {
  CircuitBoard,
  ImagePlus,
  MapPinPlus,
  MousePointerClick,
  RefreshCw,
  ShoppingCart,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { BoardCanvas, type Board } from "@/components/BoardCanvas";
import { BomDrawer } from "@/components/BomDrawer";
import { CircuitDoctorPanel } from "@/components/CircuitDoctorPanel";
import { ComponentCard } from "@/components/ComponentCard";
import { ExplainCircuitPanel } from "@/components/ExplainCircuitPanel";
import { PinEditorDialog, type PinDraft } from "@/components/PinEditorDialog";
import { TraceCircuitPanel } from "@/components/TraceCircuitPanel";
import { UploadPanel } from "@/components/UploadPanel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  CATEGORIES,
  SAMPLE_BOARD,
  SAMPLE_RESULT,
  isCategory,
  makeManualComponent,
  type CategoryFilter,
  type CircuitComponent,
} from "@/lib/circuit";
import { addToBom, bomKey, loadBom, saveBom, totalQuantity, type BomItem } from "@/lib/bom";
import type { CircuitTrace } from "@/lib/trace";
import { prepareImage, validateImageFile } from "@/lib/image";
import { scanBoard } from "@/lib/scan.functions";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "Upload or snap a photo of a circuit board. CircuitLens pins each part and shows what it does, polarity and pinout warnings, lab substitutes and where to buy it.";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ cat: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "CircuitLens — identify the parts on any circuit board" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "CircuitLens — identify the parts on any circuit board" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Status = "idle" | "scanning" | "done";
type Problem = { title: string; message: string; canRetry: boolean };
type Editor = { kind: "add"; x: number; y: number } | { kind: "edit"; id: number };

const FILTERS: CategoryFilter[] = ["All", ...CATEGORIES];

function Index() {
  const { cat } = Route.useSearch();
  const navigate = Route.useNavigate();
  const filter: CategoryFilter = isCategory(cat) ? cat : "All";

  const scan = useServerFn(scanBoard);
  const scanMutation = useMutation({
    mutationFn: (input: { imageBase64: string; mimeType: "image/jpeg" }) => scan({ data: input }),
  });

  const [board, setBoard] = useState<Board | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [summary, setSummary] = useState("");
  const [components, setComponents] = useState<CircuitComponent[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [bom, setBom] = useState<BomItem[]>([]);
  const [bomOpen, setBomOpen] = useState(false);
  const [trace, setTrace] = useState<CircuitTrace | null>(null);
  const [bomLoaded, setBomLoaded] = useState(false);
  const scanToken = useRef(0);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The parts list is kept on this device.
    setBom(loadBom());
    setBomLoaded(true);
  }, []);

  useEffect(() => {
    // Never overwrite the saved list with the empty one shown before it has loaded.
    if (bomLoaded) saveBom(bom);
  }, [bom, bomLoaded]);

  const selected = components.find((c) => c.id === selectedId) ?? null;
  const bomCount = useMemo(() => totalQuantity(bom), [bom]);
  const selectedInBom = selected ? bom.some((i) => i.key === bomKey(selected)) : false;

  function toggleBom() {
    if (!selected) return;
    const key = bomKey(selected);
    if (bom.some((i) => i.key === key)) {
      setBom(bom.filter((i) => i.key !== key));
    } else {
      setBom(
        addToBom(bom, {
          key,
          name: selected.name,
          category: selected.category,
          rating: selected.estimated_rating,
          quantity: 1,
        }),
      );
    }
  }

  const scanning = status === "scanning";
  const visible = filter === "All" ? components : components.filter((c) => c.category === filter);
  const editing = editor?.kind === "edit" ? components.find((c) => c.id === editor.id) : undefined;

  function setFilter(next: CategoryFilter) {
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, cat: next === "All" ? undefined : next }),
      replace: true,
      resetScroll: false,
    });
  }

  function resetResults() {
    setSummary("");
    setComponents([]);
    setSelectedId(null);
    setEditMode(false);
    setEditor(null);
    setProblem(null);
    setTrace(null);
  }

  async function runScan(target: Board) {
    if (!target.base64 || !target.mimeType) return;
    const token = ++scanToken.current;
    resetResults();
    setStatus("scanning");
    try {
      const res = await scanMutation.mutateAsync({
        imageBase64: target.base64,
        mimeType: target.mimeType,
      });
      if (token !== scanToken.current) return;
      if (!res.ok) {
        setProblem({
          title: res.code === "no_key" ? "AI scanning isn't set up yet" : "The scan didn't finish",
          message: res.message,
          canRetry: res.code !== "no_key",
        });
      } else if (res.result.components.length === 0) {
        setSummary(res.result.board_summary);
        setProblem({
          title: "No components recognised",
          message:
            "The AI couldn't pick out any parts in this photo. Try a sharper, closer shot — or tag the parts yourself.",
          canRetry: true,
        });
      } else {
        setSummary(res.result.board_summary);
        setComponents(res.result.components);
      }
    } catch (err) {
      if (token !== scanToken.current) return;
      console.error(err);
      setProblem({
        title: "The scan didn't finish",
        message:
          "Something went wrong while contacting the scanner. Check your connection and try again.",
        canRetry: true,
      });
    }
    setStatus("done");
  }

  async function handleFile(file: File) {
    const invalid = validateImageFile(file);
    if (invalid) {
      setFileError(invalid);
      return;
    }
    setFileError(null);
    setReading(true);
    try {
      const prepared = await prepareImage(file);
      const next: Board = { ...prepared, isSample: false };
      setBoard(next);
      void runScan(next);
    } catch {
      setFileError("That photo couldn't be opened. It may be damaged — please try another one.");
    } finally {
      setReading(false);
    }
  }

  function loadSample() {
    scanToken.current++;
    resetResults();
    setFileError(null);
    setBoard({ ...SAMPLE_BOARD, isSample: true });
    setSummary(SAMPLE_RESULT.board_summary);
    setComponents(SAMPLE_RESULT.components);
    setStatus("done");
  }

  function startOver() {
    scanToken.current++;
    resetResults();
    setBoard(null);
    setStatus("idle");
  }

  function selectComponent(id: number) {
    setSelectedId(id);
    requestAnimationFrame(() =>
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
    );
  }

  function handleMarkerClick(id: number) {
    if (editMode) setEditor({ kind: "edit", id });
    else selectComponent(id);
  }

  function saveDraft(draft: PinDraft) {
    if (!editor) return;
    if (editor.kind === "add") {
      const id = components.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      setComponents([
        ...components,
        makeManualComponent({ id, ...draft, x: editor.x, y: editor.y }),
      ]);
      setProblem(null);
    } else {
      setComponents(
        components.map((c) =>
          c.id === editor.id
            ? {
                ...c,
                name: draft.name,
                category: draft.category,
                estimated_rating: draft.rating || c.estimated_rating,
                ...(c.manual ? { search_query: draft.name } : {}),
              }
            : c,
        ),
      );
    }
    setEditor(null);
  }

  function deleteEditing() {
    if (editor?.kind !== "edit") return;
    setComponents(components.filter((c) => c.id !== editor.id));
    if (selectedId === editor.id) setSelectedId(null);
    setEditor(null);
  }

  function clearPins() {
    setComponents([]);
    setSelectedId(null);
  }

  function startTagging() {
    setProblem(null);
    setEditMode(true);
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-3 sm:px-6">
          <img src="/favicon.svg" alt="" width={40} height={40} className="size-10 rounded-lg" />
          <div className="min-w-0">
            <p className="font-display text-xl leading-tight font-bold tracking-tight">
              CircuitLens
            </p>
            <p className="truncate text-sm text-muted-foreground">
              Know every part on the board before you power it up
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="relative"
              onClick={() => setBomOpen(true)}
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
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <h1 className="sr-only">
          CircuitLens — identify the parts on a circuit board from a photo
        </h1>

        {!board ? (
          <div className="mx-auto max-w-3xl">
            <UploadPanel
              busy={reading}
              error={fileError}
              onFile={handleFile}
              onSample={loadSample}
            />
            <ol className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
              {[
                ["1", "Snap or upload", "A photo of a PCB, breadboard circuit or motherboard."],
                ["2", "Tap a numbered pin", "See what the part is, its rating and what it does."],
                ["3", "Wire it safely", "Polarity warnings, lab substitutes and buy links."],
              ].map(([n, title, text]) => (
                <li key={n} className="rounded-xl border bg-card p-4">
                  <span className="font-mono text-xs font-semibold text-primary">STEP {n}</span>
                  <p className="mt-1 font-semibold">{title}</p>
                  <p className="mt-0.5 text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
            <section className="min-w-0 rounded-xl border bg-card p-3 shadow-sm sm:p-4 lg:col-start-1">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex items-center gap-2">
                  <Switch
                    id="show-labels"
                    checked={showLabels}
                    onCheckedChange={setShowLabels}
                    disabled={scanning}
                  />
                  <Label htmlFor="show-labels" className="cursor-pointer text-sm">
                    Show all labels
                  </Label>
                  <span className="hidden text-xs text-muted-foreground sm:inline">
                    {showLabels ? "Names on every pin" : "Tap pins to see names"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={editMode ? "default" : "outline"}
                    size="sm"
                    aria-pressed={editMode}
                    disabled={scanning}
                    onClick={() => setEditMode(!editMode)}
                  >
                    <MapPinPlus />
                    {editMode ? "Done editing" : "Edit pins"}
                  </Button>
                  {board.base64 && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={scanning}
                      onClick={() => runScan(board)}
                    >
                      <RefreshCw />
                      Rescan
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={startOver}>
                    <ImagePlus />
                    New photo
                  </Button>
                </div>
              </div>

              {editMode && (
                <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">
                  <p className="min-w-0">
                    <span className="font-semibold">Edit mode.</span> Tap the photo to add a pin, or
                    tap a pin to rename or remove it.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={components.length === 0}
                    onClick={clearPins}
                  >
                    <Trash2 />
                    Clear all pins
                  </Button>
                </div>
              )}

              <BoardCanvas
                board={board}
                components={visible}
                selectedId={selectedId}
                showLabels={showLabels}
                editMode={editMode}
                scanning={scanning}
                links={trace?.links ?? []}
                onMarkerClick={handleMarkerClick}
                onAddAt={(x, y) => setEditor({ kind: "add", x, y })}
              />

              {problem && (
                <div
                  role="alert"
                  className="mt-3 rounded-lg border border-warning-border bg-warning p-4 text-warning-foreground"
                >
                  <h2 className="flex items-center gap-2 font-semibold">
                    <TriangleAlert className="size-4 shrink-0" aria-hidden />
                    {problem.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed">{problem.message}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {problem.canRetry && board.base64 && (
                      <Button size="sm" onClick={() => runScan(board)}>
                        <RefreshCw />
                        Try again
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={startTagging}>
                      <MapPinPlus />
                      Tag parts myself
                    </Button>
                    <Button size="sm" variant="outline" onClick={loadSample}>
                      <CircuitBoard />
                      Open the sample board
                    </Button>
                  </div>
                </div>
              )}

              {summary && !scanning && (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {board.isSample ? "Sample board: " : "Board summary: "}
                  </span>
                  {summary}
                </p>
              )}
            </section>

            <div
              ref={detailRef}
              className="scroll-mt-4 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-4"
            >
              {selected ? (
                <ComponentCard
                  key={selected.id}
                  component={selected}
                  context={{
                    boardSummary: summary,
                    ...(board.base64 && board.mimeType
                      ? { image: { imageBase64: board.base64, mimeType: board.mimeType } }
                      : {}),
                  }}
                  inBom={selectedInBom}
                  onToggleBom={toggleBom}
                  onClose={() => setSelectedId(null)}
                />
              ) : (
                <div className="rounded-xl border border-dashed bg-card p-6 text-center">
                  <MousePointerClick className="mx-auto size-7 text-primary" aria-hidden />
                  <p className="mt-2 font-semibold">
                    {scanning ? "Looking for components…" : "Tap a pin to inspect it"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {scanning
                      ? "This usually takes a few seconds."
                      : "You'll see its rating, what it does, wiring warnings, substitutes and where to buy it."}
                  </p>
                </div>
              )}
            </div>

            <section
              aria-labelledby="parts-heading"
              className="min-w-0 rounded-xl border bg-card p-4 shadow-sm lg:col-start-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="parts-heading" className="font-display text-lg font-semibold">
                  Components on this board
                </h2>
                <span className="font-mono text-xs text-muted-foreground">
                  {visible.length} of {components.length}
                </span>
              </div>

              <div
                role="group"
                aria-label="Filter by category"
                className="mt-3 flex flex-wrap gap-1.5"
              >
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={cn(
                      "cursor-pointer rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                      filter === f
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {visible.length > 0 ? (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {visible.map((c) => (
                    <li key={c.id} className="max-w-full">
                      <button
                        type="button"
                        aria-pressed={c.id === selectedId}
                        onClick={() => selectComponent(c.id)}
                        className={cn(
                          "grid max-w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-left text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                          c.id === selectedId
                            ? "border-foreground bg-foreground text-background"
                            : "bg-background hover:border-primary hover:bg-accent",
                        )}
                      >
                        <span className="flex size-6 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-primary-foreground">
                          {c.id}
                        </span>
                        <span className="truncate">
                          {c.reference && (
                            <span className="font-mono text-xs text-muted-foreground">
                              {c.reference}{" "}
                            </span>
                          )}
                          {c.name}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  {scanning
                    ? "Scanning the photo…"
                    : components.length === 0
                      ? "No pins yet. Use “Edit pins” to tag parts on the photo."
                      : `No ${filter.toLowerCase()} components on this board.`}
                </p>
              )}
            </section>

            {components.length > 1 && !scanning && (
              <div className="min-w-0 lg:col-start-1">
                <TraceCircuitPanel
                  components={components}
                  trace={trace}
                  onTraceChange={setTrace}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  context={{
                    boardSummary: summary,
                    ...(board.base64 && board.mimeType
                      ? { image: { imageBase64: board.base64, mimeType: board.mimeType } }
                      : {}),
                  }}
                />
              </div>
            )}

            {components.length > 0 && !scanning && (
              <div className="grid gap-6 lg:col-start-1 lg:grid-cols-2">
                <ExplainCircuitPanel
                  {...(board.base64 && board.mimeType
                    ? { imageBase64: board.base64, mimeType: board.mimeType }
                    : {})}
                  boardSummary={
                    summary || components.map((c) => c.name).join(", ") || "uploaded circuit board"
                  }
                  enabled={Boolean(board.base64)}
                />
                <CircuitDoctorPanel
                  {...(board.base64 && board.mimeType
                    ? { imageBase64: board.base64, mimeType: board.mimeType }
                    : {})}
                  boardSummary={
                    summary || components.map((c) => c.name).join(", ") || "uploaded circuit board"
                  }
                  components={components.map((c) => ({
                    name: c.name,
                    ...(c.reference ? { reference: c.reference } : {}),
                    category: c.category,
                    estimated_rating: c.estimated_rating,
                  }))}
                  enabled={Boolean(board.base64)}
                />
              </div>
            )}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-muted-foreground">
          AI identifications and ratings are estimates. Always confirm against the part's datasheet
          before wiring or powering a circuit.
        </p>
      </main>

      <BomDrawer open={bomOpen} items={bom} onOpenChange={setBomOpen} onItemsChange={setBom} />

      {editor && (
        <PinEditorDialog
          key={editor.kind === "add" ? `add-${editor.x}-${editor.y}` : `edit-${editor.id}`}
          mode={editor.kind}
          initial={
            editing
              ? {
                  name: editing.name,
                  category: editing.category,
                  rating:
                    editing.manual && editing.estimated_rating === "Not specified"
                      ? ""
                      : editing.estimated_rating,
                }
              : { name: "", category: "Passive", rating: "" }
          }
          {...(editor.kind === "edit" ? { onDelete: deleteEditing } : {})}
          onSave={saveDraft}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
}
