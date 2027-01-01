import { createClient } from "@supabase/supabase-js";
import type { BomItem } from "./bom";

const supabase = createClient(
  import.meta.env["VITE_SUPABASE_URL"] as string,
  import.meta.env["VITE_SUPABASE_ANON_KEY"] as string,
);

const COLUMNS = ["part_key", "name", "category", "rating", "quantity"] as const;

type Row = { part_key: string; name: string; category: string; rating: string; quantity: number };

function toRow(item: BomItem): Row {
  return {
    part_key: item.key,
    name: item.name,
    category: item.category,
    rating: item.rating,
    quantity: item.quantity,
  };
}

function toItems(rows: Row[] | null): BomItem[] {
  if (!rows) return [];
  return rows.map((r) => ({
    key: r.part_key,
    name: r.name,
    category: r.category as BomItem["category"],
    rating: r.rating,
    quantity: Math.max(1, Math.round(r.quantity)),
  }));
}

/**
 * Merges `items` into the database table. Each part is upserted by its key;
 * parts that were removed are deleted. Returns the merged server state, or
 * null when the database can't be reached (offline, config missing).
 */
export async function syncBomToServer(items: BomItem[]): Promise<BomItem[] | null> {
  const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
  if (!url) return null;

  try {
    const del = supabase.from("parts_list").delete();
    if (items.length > 0) {
      // Keep rows whose key still exists in the local list.
      del.not("part_key", "in", `(${items.map((i) => i.key).join(",")})`);
    }
    const { error: delError } = await del;
    if (delError) throw delError;

    if (items.length === 0) return [];

    const { data, error } = await supabase
      .from("parts_list")
      .upsert(items.map(toRow), { onConflict: "part_key" })
      .select(COLUMNS.join(","));
    if (error) throw error;
    return toItems(data);
  } catch (err) {
    console.error("Parts list sync failed", err);
    return null;
  }
}

/** Loads the saved parts list from the database; null when unreachable. */
export async function loadBomFromServer(): Promise<BomItem[] | null> {
  const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
  if (!url) return null;
  try {
    const { data, error } = await supabase.from("parts_list").select(COLUMNS.join(","));
    if (error) throw error;
    return toItems(data);
  } catch (err) {
    console.error("Parts list load failed", err);
    return null;
  }
}
