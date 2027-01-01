import { z } from "zod";
import { extractJson } from "./circuit";

export const BLOCK_KINDS = ["power", "input", "control", "output", "protection", "other"] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

/**
 * How sure a link is. "seen": the AI reports a visible trace in the photo.
 * "likely": the usual wiring for this kind of circuit, not observed.
 * "confirmed": the user checked it themselves.
 */
export type LinkStatus = "seen" | "likely" | "confirmed";

export interface TraceLink {
  a: number;
  b: number;
  relationship: string;
  status: LinkStatus;
}

export interface TraceBlock {
  name: string;
  kind: BlockKind;
  component_ids: number[];
  explanation: string;
}

export interface CircuitTrace {
  signal_flow: string;
  blocks: TraceBlock[];
  links: TraceLink[];
}

const rawSchema = z.object({
  signal_flow: z.string().catch(""),
  blocks: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        kind: z.string().catch("other"),
        component_ids: z.array(z.coerce.number()).catch([]),
        explanation: z.string().catch(""),
      }),
    )
    .catch([]),
  connections: z
    .array(
      z.object({
        from: z.coerce.number(),
        to: z.coerce.number(),
        relationship: z.string().catch(""),
        evidence: z.string().catch(""),
      }),
    )
    .catch([]),
});

export function sameLink(l: { a: number; b: number }, a: number, b: number): boolean {
  return (l.a === a && l.b === b) || (l.a === b && l.b === a);
}

/**
 * Cleans the AI's trace. Links to parts that aren't on the board, links from a
 * part to itself and repeated pairs are dropped. A link only counts as "seen"
 * when a photo was sent and the AI says the trace is visible; everything else
 * is "likely", never more.
 */
export function parseTrace(raw: string, ids: number[], hasPhoto: boolean): CircuitTrace | null {
  const parsed = rawSchema.safeParse(extractJson(raw));
  if (!parsed.success) return null;
  const known = new Set(ids);

  const links: TraceLink[] = [];
  for (const c of parsed.data.connections) {
    if (c.from === c.to || !known.has(c.from) || !known.has(c.to)) continue;
    if (links.some((l) => sameLink(l, c.from, c.to))) continue;
    const visible = hasPhoto && c.evidence.trim().toLowerCase().startsWith("visible");
    links.push({
      a: c.from,
      b: c.to,
      relationship: c.relationship.trim(),
      status: visible ? "seen" : "likely",
    });
  }

  const blocks: TraceBlock[] = parsed.data.blocks
    .map((b) => {
      const kind = b.kind.trim().toLowerCase();
      return {
        name: b.name,
        kind: BLOCK_KINDS.find((k) => kind.startsWith(k)) ?? "other",
        component_ids: [...new Set(b.component_ids.filter((id) => known.has(id)))],
        explanation: b.explanation.trim(),
      };
    })
    .filter((b) => b.component_ids.length > 0);

  if (links.length === 0 && blocks.length === 0) return null;
  return { signal_flow: parsed.data.signal_flow.trim(), blocks, links };
}

/** Ids of the parts linked to `id`. */
export function linkedTo(links: TraceLink[], id: number): number[] {
  return links.filter((l) => l.a === id || l.b === id).map((l) => (l.a === id ? l.b : l.a));
}
