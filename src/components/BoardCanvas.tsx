import type { MouseEvent } from "react";
import { ScanLine } from "lucide-react";
import type { CircuitComponent } from "@/lib/circuit";
import type { TraceLink } from "@/lib/trace";
import { cn } from "@/lib/utils";

export interface Board {
  src: string;
  width: number;
  height: number;
  isSample: boolean;
  base64?: string;
  mimeType?: "image/jpeg";
}

interface Props {
  board: Board;
  components: CircuitComponent[];
  selectedId: number | null;
  showLabels: boolean;
  editMode: boolean;
  scanning: boolean;
  /** Traced links; the ones touching the selected part are drawn on the photo. */
  links?: TraceLink[];
  onMarkerClick: (id: number) => void;
  onAddAt: (x: number, y: number) => void;
}

export function BoardCanvas({
  board,
  components,
  selectedId,
  showLabels,
  editMode,
  scanning,
  links = [],
  onMarkerClick,
  onAddAt,
}: Props) {
  const ratio = board.width / board.height;
  const byId = new Map(components.map((c) => [c.id, c]));
  const origin = selectedId === null ? undefined : byId.get(selectedId);
  const drawn = origin
    ? links.flatMap((l) => {
        if (l.a !== origin.id && l.b !== origin.id) return [];
        const other = byId.get(l.a === origin.id ? l.b : l.a);
        return other ? [{ other, status: l.status }] : [];
      })
    : [];
  const linkedIds = new Set(drawn.map((d) => d.other.id));

  function handleStageClick(e: MouseEvent<HTMLDivElement>) {
    if (!editMode || scanning) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    onAddAt(
      ((e.clientX - rect.left) / rect.width) * 100,
      ((e.clientY - rect.top) / rect.height) * 100,
    );
  }

  return (
    <div className="flex justify-center rounded-lg bg-stage p-2 sm:p-3">
      {/* The stage has exactly the photo's aspect ratio, so percentage positions always land on the image. */}
      <div
        data-testid="board-stage"
        onClick={handleStageClick}
        className={cn("relative", editMode && !scanning && "cursor-crosshair")}
        style={{
          aspectRatio: `${board.width} / ${board.height}`,
          width: `min(100%, calc(70vh * ${ratio}))`,
        }}
      >
        <img
          src={board.src}
          alt={board.isSample ? "Sample 5 V relay module board" : "Your uploaded circuit board"}
          width={board.width}
          height={board.height}
          draggable={false}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full rounded-md select-none"
        />

        {!scanning && origin && drawn.length > 0 && (
          <svg
            aria-hidden
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
          >
            {drawn.map(({ other, status }) => (
              <g key={other.id}>
                <line
                  x1={origin.x}
                  y1={origin.y}
                  x2={other.x}
                  y2={other.y}
                  vectorEffect="non-scaling-stroke"
                  className="stroke-card"
                  strokeWidth={5}
                  strokeLinecap="round"
                />
                <line
                  x1={origin.x}
                  y1={origin.y}
                  x2={other.x}
                  y2={other.y}
                  vectorEffect="non-scaling-stroke"
                  className={status === "confirmed" ? "stroke-foreground" : "stroke-primary"}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  {...(status === "likely" ? { strokeDasharray: "6 6" } : {})}
                />
              </g>
            ))}
          </svg>
        )}

        {!scanning &&
          components.map((c) => {
            const selected = c.id === selectedId;
            const labelVisible = showLabels || selected;
            const align =
              c.x < 15
                ? "left-0 -translate-x-3"
                : c.x > 85
                  ? "right-0 translate-x-3"
                  : "left-0 -translate-x-1/2";
            return (
              <div
                key={c.id}
                className={cn("absolute", selected ? "z-20" : "z-10")}
                style={{ left: `${c.x}%`, top: `${c.y}%` }}
              >
                <button
                  type="button"
                  aria-label={
                    editMode ? `Edit pin ${c.id}: ${c.name}` : `Inspect pin ${c.id}: ${c.name}`
                  }
                  aria-pressed={selected}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkerClick(c.id);
                  }}
                  className={cn(
                    "absolute top-0 left-0 flex size-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-card font-mono text-[0.6875rem] font-semibold shadow-md transition-transform sm:size-8 sm:text-xs focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                    selected
                      ? "scale-115 bg-foreground text-background"
                      : "bg-primary text-primary-foreground hover:scale-110",
                    linkedIds.has(c.id) && "ring-3 ring-foreground",
                  )}
                >
                  {!selected && (
                    <span
                      aria-hidden
                      className="absolute inset-0 -z-10 animate-ping rounded-full bg-primary/60 motion-reduce:hidden"
                    />
                  )}
                  {c.id}
                </button>
                {labelVisible && (
                  <span
                    className={cn(
                      "pointer-events-none absolute top-4 max-w-28 truncate rounded-md border bg-card px-1.5 py-0.5 text-[0.6875rem] leading-tight font-medium text-card-foreground shadow-sm sm:top-5 sm:max-w-40 sm:text-xs",
                      align,
                    )}
                  >
                    {c.name}
                  </span>
                )}
              </div>
            );
          })}

        {scanning && (
          <div
            role="status"
            className="absolute inset-0 overflow-hidden rounded-md bg-foreground/35 scan-grid"
          >
            <div className="absolute inset-x-0 h-1 -translate-y-1/2 animate-scan-sweep bg-primary shadow-[0_0_24px_6px_var(--ring)] motion-reduce:top-1/2 motion-reduce:animate-none" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 text-sm font-medium text-card-foreground shadow-lg">
                <ScanLine className="size-4 text-primary" aria-hidden />
                Scanning board…
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
