import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { askGeminiMulti } from "./scan.server";
import { parsePcbSchematic } from "./schematic";

const imageSchema = z.object({
  imageBase64: z.string().min(100).max(8_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

const pcbSchematicInput = z.object({
  front: imageSchema,
  back: imageSchema.optional(),
});

export const analyzePcbSchematic = createServerFn({ method: "POST" })
  .inputValidator((d) => pcbSchematicInput.parse(d))
  .handler(async ({ data }) => {
    const images = data.back ? [data.front, data.back] : [data.front];
    const prompt = `You are a PCB reverse-engineering specialist helping build a preliminary block/schematic representation.
${data.back ? "Image 1 is the FRONT (component side) of the PCB. Image 2 is the BACK (solder/copper side) of the PCB." : "Only the FRONT photo of the PCB is provided."}

Identify the major components, connectors, visible copper traces, functional sections, and potential electrical connections.
CRITICAL HONESTY RULE:
- Never invent invisible traces, hidden inner-layer routing, or unverified nets.
- Mark "evidence": "visible_trace" ONLY when you can literally trace the copper track between those two parts in the photo(s).
- Otherwise mark "evidence": "inferred" so the engineer knows it needs continuity testing with a multimeter.

Return ONLY valid JSON (no markdown, no commentary) matching exactly:
{
  "summary": "Short description of the PCB and what could/couldn't be traced from the photo(s)",
  "evidence_note": "What is clearly visible vs what requires multimeter continuity verification (e.g. solder mask opacity, multi-layer board)",
  "sections": [
    {"name": "e.g. Power Input & Regulation", "description": "What this section does"}
  ],
  "connectors": ["J1: 3-pin screw terminal", "J2: 4-pin header"],
  "nodes": [
    {"id": 1, "reference": "J1", "name": "Power Input Header", "section": "Power", "x": 15, "y": 50}
  ],
  "edges": [
    {"from": 1, "to": 2, "net_name": "VCC / +5V", "evidence": "visible_trace | inferred"}
  ]
}
Lay out node "x" (10-90) and "y" (15-85) cleanly left-to-right from input/power to control to output so the diagram is easy to read.`;

    const res = await askGeminiMulti(images, prompt, 0.2);
    if (!res.ok) return res;
    const result = parsePcbSchematic(res.text);
    if (!result) {
      return {
        ok: false as const,
        code: "bad_json" as const,
        message: "The AI reply wasn't in the expected format. Please try analysing again.",
      };
    }
    return { ok: true as const, result };
  });
