import { useRef, useState } from "react";
import {
  ClipboardCopy,
  CopyCheck,
  Download,
  ExternalLink,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { robuSearchUrl } from "@/lib/circuit";
import { bomToCsv, removeFromBom, changeQuantity, totalQuantity, type BomItem } from "@/lib/bom";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface Props {
  open: boolean;
  items: BomItem[];
  onOpenChange: (open: boolean) => void;
  onItemsChange: (items: BomItem[]) => void;
}

function downloadCsv(items: BomItem[]) {
  const blob = new Blob([bomToCsv(items)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "circuitlens-parts-list.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function BomDrawer({ open, items, onOpenChange, onItemsChange }: Props) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);

  async function copyList() {
    try {
      await navigator.clipboard.writeText(bomToCsv(items));
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (permissions, insecure context); nothing to show.
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4 text-left">
          <SheetTitle className="flex items-center gap-2 font-display">
            <ShoppingCart className="size-5 text-primary" aria-hidden />
            Parts List
          </SheetTitle>
          <SheetDescription>
            {items.length === 0
              ? "Add parts from any component's inspection card."
              : `${items.length} part${items.length === 1 ? "" : "s"} · ${totalQuantity(items)} piece${totalQuantity(items) === 1 ? "" : "s"} total`}
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
            <ShoppingCart className="size-8 text-muted-foreground/50" aria-hidden />
            <p className="font-semibold">Your list is empty</p>
            <p className="text-sm text-muted-foreground">
              Tap a pin on the board, then use “Add to BOM” to collect the parts you need.
            </p>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y overflow-y-auto px-5">
              {items.map((item) => (
                <li key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{item.name}</p>
                    <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                      {item.rating || item.category}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex items-center rounded-full border">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.name}`}
                          disabled={item.quantity <= 1}
                          onClick={() => onItemsChange(changeQuantity(items, item.key, -1))}
                          className="flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-sm font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.name}`}
                          onClick={() => onItemsChange(changeQuantity(items, item.key, 1))}
                          className="flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <a
                        href={robuSearchUrl(item.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-accent"
                      >
                        Buy on Robu.in
                        <ExternalLink className="size-3" aria-hidden />
                      </a>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${item.name} from the parts list`}
                    className="size-8 shrink-0 self-start text-muted-foreground hover:text-destructive"
                    onClick={() => onItemsChange(removeFromBom(items, item.key))}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-3 gap-2 border-t px-5 py-4">
              <Button variant="outline" size="sm" onClick={copyList}>
                {copied ? <CopyCheck /> : <ClipboardCopy />}
                {copied ? "Copied" : "Copy List"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadCsv(items)}>
                <Download />
                Export CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onItemsChange([])}
                className="hover:border-destructive/40 hover:text-destructive"
              >
                <Trash2 />
                Clear List
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
