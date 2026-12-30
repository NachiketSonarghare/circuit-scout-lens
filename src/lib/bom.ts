import { robuSearchUrl, type Category } from "./circuit";

export interface BomItem {
  /** Stable within one board view; names can be edited, so match on name+category too. */
  key: string;
  name: string;
  category: Category;
  rating: string;
  quantity: number;
}

const STORAGE_KEY = "circuitlens-bom-v1";

export function loadBom(): BomItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: BomItem[] = [];
    for (const entry of parsed) {
      const e = entry as Partial<BomItem> | null;
      if (typeof e?.name !== "string" || !e.name.trim()) continue;
      const qty = Math.round(Number(e.quantity));
      items.push({
        key: typeof e.key === "string" && e.key ? e.key : e.name,
        name: e.name,
        category: (typeof e.category === "string" ? e.category : "Passive") as Category,
        rating: typeof e.rating === "string" ? e.rating : "",
        quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
      });
    }
    return items;
  } catch {
    return [];
  }
}

export function saveBom(items: BomItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage may be unavailable (private mode, quota); the list just won't persist.
  }
}

export function bomKey(c: { name: string }): string {
  return c.name.trim().toLowerCase();
}

export function addToBom(items: BomItem[], item: BomItem): BomItem[] {
  const existing = items.find((i) => i.key === item.key);
  if (existing) {
    return items.map((i) => (i.key === item.key ? { ...i, quantity: i.quantity + 1 } : i));
  }
  return [...items, item];
}

export function removeFromBom(items: BomItem[], key: string): BomItem[] {
  return items.filter((i) => i.key !== key);
}

export function changeQuantity(items: BomItem[], key: string, delta: number): BomItem[] {
  return items.map((i) =>
    i.key === key ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i,
  );
}

export function totalQuantity(items: BomItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

export function bomToCsv(items: BomItem[]): string {
  const cell = (v: string) => `"${v.replaceAll('"', '""')}"`;
  const rows = items.map((i) =>
    [i.name, i.category, i.rating, String(i.quantity), robuSearchUrl(i.name)].map(cell).join(","),
  );
  return ["Part Name,Category,Rating,Quantity,Robu.in Search URL", ...rows].join("\r\n");
}
