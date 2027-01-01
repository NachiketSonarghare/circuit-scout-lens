import { useRef, useState, type FormEvent } from "react";
import {
  Check,
  ClipboardCopy,
  CopyCheck,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Minus,
  Plus,
  Printer,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { CATEGORIES, shoppingLinks, type Category } from "@/lib/circuit";
import {
  addToBom,
  bomKey,
  bomToCsv,
  bomToExcelXml,
  bomToPrintableHtml,
  changeQuantity,
  purchasedCount,
  removeFromBom,
  togglePurchased,
  totalQuantity,
  type BomItem,
} from "@/lib/bom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  items: BomItem[];
  onOpenChange: (open: boolean) => void;
  onItemsChange: (items: BomItem[]) => void;
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function printBomPdf(items: BomItem[]) {
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) return;
  win.document.open();
  win.document.write(bomToPrintableHtml(items));
  win.document.close();
  win.focus();
  win.print();
}

export function BomDrawer({ open, items, onOpenChange, onItemsChange }: Props) {
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [category, setCategory] = useState<Category>("Passive");
  const [rating, setRating] = useState("");
  const [substitute, setSubstitute] = useState("");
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

  function handleAddManual(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onItemsChange(
      addToBom(items, {
        key: bomKey({ name: trimmed }),
        name: trimmed,
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        category,
        rating: rating.trim(),
        quantity: 1,
        ...(substitute.trim() ? { substitute: substitute.trim() } : {}),
        purchased: false,
      }),
    );
    setName("");
    setReference("");
    setRating("");
    setSubstitute("");
    setAdding(false);
  }

  const bought = purchasedCount(items);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b px-5 py-4 text-left">
          <div className="flex items-center justify-between gap-2 pr-6">
            <SheetTitle className="flex items-center gap-2 font-display">
              <ShoppingCart className="size-5 text-primary" aria-hidden />
              Parts List (BOM)
            </SheetTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAdding(!adding)}
            >
              <Plus />
              {adding ? "Cancel" : "Add part"}
            </Button>
          </div>
          <SheetDescription>
            {items.length === 0
              ? "Add parts from any component's inspection card or manually."
              : `${items.length} part${items.length === 1 ? "" : "s"} · ${totalQuantity(items)} piece${totalQuantity(items) === 1 ? "" : "s"} · ${bought}/${items.length} purchased`}
          </SheetDescription>
        </SheetHeader>

        {adding && (
          <form onSubmit={handleAddManual} className="space-y-2.5 border-b bg-muted/40 px-5 py-3">
            <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
              <Input
                placeholder="Ref (R1)"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                aria-label="Reference designator"
              />
              <Input
                placeholder="Component name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                aria-label="Component name"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
                <SelectTrigger aria-label="Category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="Value / rating (e.g. 10k 1/4W)"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                aria-label="Value or rating"
              />
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Substitute (optional)"
                value={substitute}
                onChange={(e) => setSubstitute(e.target.value)}
                aria-label="Substitute component"
              />
              <Button type="submit" size="sm" className="shrink-0">
                Add
              </Button>
            </div>
          </form>
        )}

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
            <ShoppingCart className="size-8 text-muted-foreground/50" aria-hidden />
            <p className="font-semibold">Your list is empty</p>
            <p className="text-sm text-muted-foreground">
              Tap a pin on the board and use “Add to BOM”, or click “Add part” above.
            </p>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y overflow-y-auto px-5">
              {items.map((item) => {
                const links = shoppingLinks(item.name);
                return (
                  <li key={item.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 py-3">
                    <button
                      type="button"
                      aria-label={
                        item.purchased
                          ? `Mark ${item.name} as not purchased`
                          : `Mark ${item.name} as purchased`
                      }
                      onClick={() => onItemsChange(togglePurchased(items, item.key))}
                      className={cn(
                        "mt-0.5 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors",
                        item.purchased
                          ? "border-success-border bg-success text-success-foreground"
                          : "border-input bg-background hover:border-primary",
                      )}
                    >
                      {item.purchased && <Check className="size-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate text-sm font-semibold",
                          item.purchased && "text-muted-foreground line-through",
                        )}
                      >
                        {item.reference && (
                          <span className="mr-1.5 rounded bg-accent px-1.5 py-0.5 font-mono text-[0.6875rem] text-accent-foreground">
                            {item.reference}
                          </span>
                        )}
                        {item.name}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                        {item.rating ? `${item.category} · ${item.rating}` : item.category}
                      </p>
                      {item.substitute && (
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          Sub: {item.substitute}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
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
                        {links.map((l) => (
                          <a
                            key={l.store}
                            href={l.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-medium text-primary transition-colors hover:bg-accent"
                          >
                            {l.store}
                            <ExternalLink className="size-2.5" aria-hidden />
                          </a>
                        ))}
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
                );
              })}
            </ul>

            <div className="grid grid-cols-2 gap-2 border-t px-5 py-4 sm:grid-cols-3">
              <Button variant="outline" size="sm" onClick={copyList}>
                {copied ? <CopyCheck /> : <ClipboardCopy />}
                {copied ? "Copied" : "Copy CSV"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadFile(bomToCsv(items), "circuitlens-bom.csv", "text/csv;charset=utf-8")
                }
              >
                <Download />
                CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadFile(
                    bomToExcelXml(items),
                    "circuitlens-bom.xls",
                    "application/vnd.ms-excel;charset=utf-8",
                  )
                }
              >
                <FileSpreadsheet />
                Excel
              </Button>
              <Button variant="outline" size="sm" onClick={() => printBomPdf(items)}>
                <Printer />
                PDF / Print
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onItemsChange([])}
                className="col-span-2 hover:border-destructive/40 hover:text-destructive sm:col-span-2"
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
