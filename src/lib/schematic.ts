import { z } from "zod";
import { extractJson } from "./circuit";

export type SchematicEdgeStatus = "visible_trace" | "inferred" | "confirmed";

export interface SchematicNode {
  id: number;
  reference: string;
  name: string;
  section: string;
  x: number;
  y: number;
}

export interface SchematicEdge {
  from: number;
  to: number;
  net_name: string;
  status: SchematicEdgeStatus;
}

export interface PcbSchematicResult {
  summary: string;
  evidence_note: string;
  sections: { name: string; description: string }[];
  connectors: string[];
  nodes: SchematicNode[];
  edges: SchematicEdge[];
}

const rawSchema = z.object({
  summary: z.string().catch(""),
  evidence_note: z.string().catch(""),
  sections: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        description: z.string().catch(""),
      }),
    )
    .catch([]),
  connectors: z.array(z.string()).catch([]),
  nodes: z
    .array(
      z.object({
        id: z.coerce.number().int().min(1),
        reference: z.string().catch(""),
        name: z.string().trim().min(1),
        section: z.string().catch("General"),
        x: z.coerce.number().catch(50),
        y: z.coerce.number().catch(50),
      }),
    )
    .catch([]),
  edges: z
    .array(
      z.object({
        from: z.coerce.number().int(),
        to: z.coerce.number().int(),
        net_name: z.string().catch(""),
        evidence: z.string().catch(""),
      }),
    )
    .catch([]),
});

export function sameEdge(e: { from: number; to: number }, a: number, b: number): boolean {
  return (e.from === a && e.to === b) || (e.from === b && e.to === a);
}

export function parsePcbSchematic(raw: string): PcbSchematicResult | null {
  const parsed = rawSchema.safeParse(extractJson(raw));
  if (!parsed.success) return null;

  const nodes: SchematicNode[] = [];
  const seenIds = new Set<number>();
  for (const n of parsed.data.nodes) {
    if (seenIds.has(n.id)) continue;
    seenIds.add(n.id);
    nodes.push({
      id: n.id,
      reference: n.reference.trim() || `U${n.id}`,
      name: n.name,
      section: n.section.trim() || "General",
      x: Math.min(92, Math.max(8, n.x)),
      y: Math.min(90, Math.max(10, n.y)),
    });
  }

  if (nodes.length === 0) return null;

  const edges: SchematicEdge[] = [];
  for (const e of parsed.data.edges) {
    if (e.from === e.to || !seenIds.has(e.from) || !seenIds.has(e.to)) continue;
    if (edges.some((x) => sameEdge(x, e.from, e.to))) continue;
    const isVisible = e.evidence.trim().toLowerCase().startsWith("visible");
    edges.push({
      from: e.from,
      to: e.to,
      net_name: e.net_name.trim() || "Signal",
      status: isVisible ? "visible_trace" : "inferred",
    });
  }

  return {
    summary: parsed.data.summary.trim(),
    evidence_note:
      parsed.data.evidence_note.trim() ||
      "Connections marked 'Inferred' are based on typical circuit topology, not confirmed copper traces. Multi-layer inner traces cannot be seen in photographs.",
    sections: parsed.data.sections,
    connectors: parsed.data.connectors.map((c) => c.trim()).filter(Boolean),
    nodes,
    edges,
  };
}
