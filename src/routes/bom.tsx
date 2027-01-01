import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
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
import { AppHeader } from "@/components/AppHeader";
import { printBomPdf } from "@/components/BomDrawer";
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
  addToBom,
  bomKey,
  bomToCsv,
  bomToExcelXml,
  changeQuantity,
  loadBom,
  purchasedCount,
  removeFromBom,
  saveBom,
  togglePurchased,
  totalQuantity,
  type BomItem,
} from "@/lib/bom";
import { CATEGORIES, shoppingLinks, type Category } from "@/lib/circuit";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/bom")({
  head: () => ({
    meta: [{ title: "BOM & Smart Shopping — CircuitLens" }],
  }),
  component: BomPage,
});

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function BomPage() {
  const [items, setItems] = useState<BomItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);

  const [reference, setReference] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("Passive");
  const [rating, setRating] = useState("");
  const [substitute, setSubstitute] = useState("");

  useEffect(() => {
    setItems(loadBom());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveBom(items);
  }, [items, loaded]);

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setItems((prev) =>
      addToBom(prev, {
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
    setReference("");
    setName("");
    setRating("");
    setSubstitute("");
  }

  async function copyCsv() {
    try {
      await navigator.clipboard.writeText(bomToCsv(items));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  const total = totalQuantity(items);
  const bought = purchasedCount(items);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader bomCount={total} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Bill of Materials &amp; Smart Shopping
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {items.length} unique part{items.length === 1 ? "" : "s"} · {total} total piece
              {total === 1 ? "" : "s"} · {bought}/{items.length} purchased
            </p>
          </div>

          {items.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={copyCsv}>
                {copied ? <CopyCheck /> : <ClipboardCopy />}
                {copied ? "Copied" : "Copy CSV"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadBlob(bomToCsv(items), "circuitlens-bom.csv", "text/csv;charset=utf-8")
                }
              >
                <Download />
                CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadBlob(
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
                className="hover:border-destructive/40 hover:text-destructive"
                onClick={() => setItems([])}
              >
                <Trash2 />
                Clear
              </Button>
            </div>
          )}
        </div>

        <form
          onSubmit={handleAdd}
          className="grid gap-2 rounded-xl border bg-card p-4 shadow-sm sm:grid-cols-[5.5rem_1.5fr_1fr_1fr_1fr_auto]"
        >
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
            placeholder="Value / rating"
            value={rating}
            onChange={(e) => setRating(e.target.value)}
            aria-label="Value or rating"
          />
          <Input
            placeholder="Substitute"
            value={substitute}
            onChange={(e) => setSubstitute(e.target.value)}
            aria-label="Substitute part"
          />
          <Button type="submit">
            <Plus />
            Add part
          </Button>
        </form>

        {items.length === 0 ? (
          <section className="rounded-xl border border-dashed bg-card p-10 text-center">
            <ShoppingCart className="mx-auto size-10 text-muted-foreground/50" />
            <h2 className="mt-3 font-display text-lg font-semibold">Your BOM is empty</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Add parts from the Circuit Scanner or enter them manually above.
            </p>
          </section>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <th className="px-4 py-3">Done</th>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Component</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Substitute</th>
                  <th className="px-4 py-3">Buy Online</th>
                  <th className="px-4 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((item) => (
                  <tr key={item.key} className={cn(item.purchased && "bg-muted/20")}>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        aria-label={`Toggle purchased for ${item.name}`}
                        onClick={() => setItems(togglePurchased(items, item.key))}
                        className={cn(
                          "flex size-5 cursor-pointer items-center justify-center rounded border transition-colors",
                          item.purchased
                            ? "border-success-border bg-success text-success-foreground"
                            : "border-input bg-background hover:border-primary",
                        )}
                      >
                        {item.purchased && <Check className="size-3.5" />}
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{item.reference || "—"}</td>
                    <td
                      className={cn(
                        "px-4 py-3 font-semibold",
                        item.purchased && "text-muted-foreground line-through",
                      )}
                    >
                      {item.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {item.rating || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">{item.category}</td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center rounded-full border">
                        <button
                          type="button"
                          disabled={item.quantity <= 1}
                          onClick={() => setItems(changeQuantity(items, item.key, -1))}
                          className="flex size-6 cursor-pointer items-center justify-center rounded-full hover:bg-accent disabled:opacity-40"
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setItems(changeQuantity(items, item.key, 1))}
                          className="flex size-6 cursor-pointer items-center justify-center rounded-full hover:bg-accent"
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {item.substitute || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {shoppingLinks(item.name).map((l) => (
                          <a
                            key={l.store}
                            href={l.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-medium text-primary hover:bg-accent"
                          >
                            {l.store}
                            <ExternalLink className="size-2.5" />
                          </a>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => setItems(removeFromBom(items, item.key))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Note: Live prices, stock, and delivery estimates are not fabricated in-app — use the
          direct Robu.in, ElectronicsComp, and Amazon.in search links to check current pricing.
        </p>
      </main>
    </div>
  );
}
