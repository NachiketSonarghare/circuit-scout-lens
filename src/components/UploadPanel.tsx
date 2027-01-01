import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Camera, CircuitBoard, ImageUp, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  busy: boolean;
  error: string | null;
  onFile: (file: File) => void;
  onFiles?: (files: File[]) => void;
  onSample: () => void;
}

const ACCEPT = "image/jpeg,image/png,image/webp";

export function UploadPanel({ busy, error, onFile, onFiles, onSample }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function dispatchFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    if (files.length > 1 && onFiles) {
      onFiles(files);
    } else if (files[0]) {
      onFile(files[0]);
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    dispatchFiles(e.target.files);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    dispatchFiles(e.dataTransfer.files);
  }

  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex flex-col items-center rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors sm:py-14",
          dragging ? "border-primary bg-accent" : "border-border bg-background",
        )}
      >
        <span className="flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <ImageUp className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 font-display text-xl font-semibold">Add a photo of your board</h2>
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
          Drag and drop a JPG, PNG or WebP here, pick one from your device, or take a picture. A
          sharp, well-lit, top-down photo gives the best results.
        </p>

        <div className="mt-6 flex w-full max-w-md flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={() => fileRef.current?.click()} disabled={busy} className="sm:flex-1">
            <ImageUp />
            {busy ? "Reading photo…" : "Upload photo"}
          </Button>
          <Button
            variant="outline"
            onClick={() => cameraRef.current?.click()}
            disabled={busy}
            className="sm:flex-1"
          >
            <Camera />
            Use camera
          </Button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          multiple
          onChange={handleChange}
          className="sr-only"
          aria-label="Choose board photo or multiple views"
          tabIndex={-1}
        />
        <input
          ref={cameraRef}
          type="file"
          accept={ACCEPT}
          capture="environment"
          onChange={handleChange}
          className="sr-only"
          aria-label="Take a board photo"
          tabIndex={-1}
        />

        {error && (
          <p
            role="alert"
            className="mt-5 flex max-w-md items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-left text-sm text-destructive"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-accent px-4 py-3">
        <p className="min-w-0 text-sm text-accent-foreground">
          <span className="font-semibold">No board handy?</span> Explore a ready-made 5 V relay
          module.
        </p>
        <Button variant="outline" size="sm" onClick={onSample} className="shrink-0">
          <CircuitBoard />
          Try the sample
        </Button>
      </div>
    </section>
  );
}
