import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseComponentDetails, parseReplacements } from "./insight";
import { askGemini } from "./scan.server";
import { parseTrace } from "./trace";

const LEVELS = ["beginner", "student", "engineer"] as const;
export type Level = (typeof LEVELS)[number];

export function isLevel(v: unknown): v is Level {
  return typeof v === "string" && (LEVELS as readonly string[]).includes(v);
}

const LEVEL_PROMPT: Record<Level, string> = {
  beginner:
    "Explain in very simple everyday language a hobbyist could follow. Avoid formulas; use analogies.",
  student:
    "Explain at a B.Tech EEE/ECE level: name the relevant theory (e.g. flyback protection, linear vs switching regulation, RC time constants) without deriving it.",
  engineer:
    "Give a detailed engineering treatment: topologies, component stress considerations, derating, EMI and thermal notes where relevant.",
};

const imagePart = z.object({
  imageBase64: z.string().min(100).max(8_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

const explainInput = z.object({
  image: imagePart,
  boardSummary: z.string().min(1).max(2000),
  level: z.enum(["beginner", "student", "engineer"]),
});

export type ExplainResult = {
  what_it_does: string;
  working_principle: string;
  functional_blocks: { name: string; explanation: string }[];
  protection: string;
  applications: string;
};

const BAD_FORMAT = "The AI reply wasn't in the expected format. Trying again usually fixes this.";

function explainPrompt(level: Level, summary: string): string {
  return `You are an electronics engineer teaching a student about the circuit in this photo.
The board was previously analysed as: "${summary}".

${LEVEL_PROMPT[level]}

Explain the circuit. Return ONLY valid JSON (no markdown, no commentary) matching exactly:
{
  "what_it_does": "2-3 sentences: what this circuit is and what it does",
  "working_principle": "1 short paragraph: how it works, stage by stage",
  "functional_blocks": [{"name": "e.g. Power supply", "explanation": "what this block does and its key parts"}, {"name": "e.g. Control section", "explanation": "..."}, {"name": "e.g. Output stage", "explanation": "..."}],
  "protection": "How the circuit protects itself (fuses, flyback diodes, regulators, ESD, thermal) or the empty string if nothing is visible",
  "applications": "Where such circuits are used in practice"
}
Only describe what the photo actually shows plus standard engineering context for that kind of circuit. If the photo is too unclear to explain, use the empty string in every field.`;
}

export const explainCircuit = createServerFn({ method: "POST" })
  .inputValidator((d) => explainInput.parse(d))
  .handler(async ({ data }) => {
    const res = await askGemini(data.image, explainPrompt(data.level, data.boardSummary), 0.3);
    if (!res.ok) return res;
    const parsed = explainSchema.safeParse(safeJsonParse(res.text));
    if (!parsed.success) {
      return { ok: false as const, code: "bad_json" as const, message: BAD_FORMAT };
    }
    return { ok: true as const, result: parsed.data };
  });

const doctorInput = z.object({
  image: imagePart,
  boardSummary: z.string().min(1).max(2000),
  components: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        reference: z.string().max(12).optional(),
        category: z.string().min(1).max(20),
        estimated_rating: z.string().max(200),
      }),
    )
    .max(10),
  symptom: z.string().min(3).max(1000),
});

export type DoctorFinding = {
  cause: string;
  suspects: string[];
  measurements: string[];
  expected_values: string;
  solutions: string[];
  confirmed: "suspected" | "confirmed";
};

export type DoctorResult = {
  diagnosis_summary: string;
  safety_warning: string;
  findings: DoctorFinding[];
};

const doctorSchema = z.object({
  diagnosis_summary: z.string(),
  safety_warning: z.string().catch(""),
  findings: z.array(
    z.object({
      cause: z.string(),
      suspects: z.array(z.string()).catch([]),
      measurements: z.array(z.string()).catch([]),
      expected_values: z.string().catch(""),
      solutions: z.array(z.string()).catch([]),
      confirmed: z.enum(["suspected", "confirmed"]).catch("suspected"),
    }),
  ),
});

const doctorPrompt = (summary: string, comps: string, symptom: string) =>
  `You are an experienced electronics repair engineer helping a student troubleshoot.
The board was previously analysed as: "${summary}".
Detected components: ${comps}.

The user reports this problem: "${symptom}"

Return ONLY valid JSON (no markdown, no commentary) matching exactly:
{
  "diagnosis_summary": "1-2 sentences: the most likely overall diagnosis",
  "safety_warning": "A short, specific electrical safety warning for THIS board (e.g. discharge capacitors, isolate mains)",
  "findings": [
    {
      "cause": "A specific possible cause of the reported problem",
      "suspects": ["Component(s) most likely at fault, by reference or name"],
      "measurements": ["Safe step-by-step measurements to confirm or rule out this cause"],
      "expected_values": "What a healthy reading should look like (or the empty string if unknown)",
      "solutions": ["How to fix it if this cause is confirmed"],
      "confirmed": "suspected"
    }
  ]
}
Rules: give 2-4 findings, ordered from most to least likely. Every finding is "confirmed": "suspected" unless the user's description makes the fault certain. Never claim a fault is confirmed without evidence. Distinguish suspects from confirmed faults.`;

export const diagnoseCircuit = createServerFn({ method: "POST" })
  .inputValidator((d) => doctorInput.parse(d))
  .handler(async ({ data }) => {
    const comps = data.components
      .map(
        (c) =>
          `${c.reference ? `${c.reference} ` : ""}${c.name} (${c.category}${c.estimated_rating ? `, ${c.estimated_rating}` : ""})`,
      )
      .join("; ");
    const res = await askGemini(
      data.image,
      doctorPrompt(data.boardSummary, comps, data.symptom),
      0.3,
    );
    if (!res.ok) return res;
    const parsed = doctorSchema.safeParse(safeJsonParse(res.text));
    if (!parsed.success) {
      return {
        ok: false as const,
        code: "bad_json" as const,
        message: BAD_FORMAT,
      };
    }
    return { ok: true as const, result: parsed.data };
  });

// --- component inspector & replacements -------------------------------------

const partInput = z.object({
  image: imagePart.optional(),
  boardSummary: z.string().max(2000),
  component: z.object({
    name: z.string().min(1).max(120),
    reference: z.string().max(12).optional(),
    category: z.string().min(1).max(20),
    estimated_rating: z.string().max(200),
    pinout: z.string().max(400).optional(),
  }),
});

type PartInput = z.infer<typeof partInput>;

function partContext(data: PartInput): string {
  const c = data.component;
  return `The part: ${c.reference ? `${c.reference}, ` : ""}${c.name} (${c.category}). Rating noted during the scan: "${c.estimated_rating || "none"}".${c.pinout ? ` Pinout noted: "${c.pinout}".` : ""}
${data.boardSummary ? `It sits on this board: "${data.boardSummary}".` : ""}
${data.image ? "A photo of the board is attached; read any markings on this part from it." : "No photo is available, so nothing about this part is a confirmed marking."}`;
}

const HONESTY = `Never invent a manufacturer, part number, marking or value. Use the empty string for anything you cannot establish. Do not state prices or stock.`;

function detailsPrompt(data: PartInput, level: Level): string {
  return `You are an electronics engineer writing a reference card for one component.
${partContext(data)}

${LEVEL_PROMPT[level]}

Return ONLY valid JSON (no markdown, no commentary) matching exactly:
{
  "manufacturer": "Only if printed on the part or implied by a legible part number, else empty string",
  "part_number": "Only if legible or given in the part name, else empty string",
  "visible_markings": "Text/colour bands actually readable on the part, else empty string",
  "package": "Package type, e.g. TO-92, DIP-4, radial through-hole",
  "specs": [
    {"label": "e.g. Voltage rating | Current rating | Power rating | Resistance | Capacitance | Frequency / switching speed", "value": "the value with units", "source": "marked | typical | unknown"}
  ],
  "pin_configuration": "Pin names and order, and how to find pin 1",
  "polarity": "Polarity and how to identify it, or 'Not polarised'",
  "operating_temperature": "Operating temperature range, or empty string",
  "function": "What this part does in this circuit, at the requested level",
  "applications": "Where this kind of part is typically used"
}
"source" is "marked" only when the value is read from a marking on the part or follows directly from a legible part number; "typical" for the usual value for this part type; "unknown" when it cannot be stated. Give 3-7 specs that are relevant to this kind of part.
${HONESTY}`;
}

function replacementsPrompt(data: PartInput): string {
  return `You are an electronics engineer advising a student on replacing one component.
${partContext(data)}

Suggest 2-4 real, commonly available alternative parts and judge each one by comparing specifications, not by a similar name or function alone.

Return ONLY valid JSON (no markdown, no commentary) matching exactly:
{
  "original_summary": "One line: the key specifications of the original part that a replacement must meet",
  "replacements": [
    {
      "name": "Alternative part number / name",
      "classification": "direct | conditional | modification | not_recommended",
      "comparison": [
        {"parameter": "Voltage | Current | Power | Resistance | Capacitance | Frequency / switching | Pin configuration | Package | Thermal | Operating temperature", "original": "value or 'unknown'", "alternative": "value"}
      ],
      "advantages": ["short points"],
      "limitations": ["short points"],
      "required_modifications": "What must change in the circuit, or empty string"
    }
  ]
}
"direct": same pinout and package, ratings equal or better. "conditional": works only if a stated condition holds (e.g. load current below a limit). "modification": needs a different footprint, pin order or extra parts. "not_recommended": looks similar but should not be used - include one such part only when students commonly make that mistake.
Compare only the parameters that matter for this kind of part (3-6 rows). If the original's value is not known, write "unknown" and do not classify the alternative as "direct".
${HONESTY}`;
}

const levelInput = partInput.extend({ level: z.enum(LEVELS) });

export const describeComponent = createServerFn({ method: "POST" })
  .inputValidator((d) => levelInput.parse(d))
  .handler(async ({ data }) => {
    const res = await askGemini(data.image ?? null, detailsPrompt(data, data.level), 0.2);
    if (!res.ok) return res;
    const result = parseComponentDetails(res.text);
    if (!result) return { ok: false as const, code: "bad_json" as const, message: BAD_FORMAT };
    return { ok: true as const, result };
  });

export const compareReplacements = createServerFn({ method: "POST" })
  .inputValidator((d) => partInput.parse(d))
  .handler(async ({ data }) => {
    const res = await askGemini(data.image ?? null, replacementsPrompt(data), 0.2);
    if (!res.ok) return res;
    const result = parseReplacements(res.text);
    if (!result || result.replacements.length === 0) {
      return { ok: false as const, code: "bad_json" as const, message: BAD_FORMAT };
    }
    return { ok: true as const, result };
  });

// --- trace the circuit -------------------------------------------------------

const traceInput = z.object({
  image: imagePart.optional(),
  boardSummary: z.string().max(2000),
  components: z
    .array(
      z.object({
        id: z.number().int().min(1).max(999),
        name: z.string().min(1).max(120),
        reference: z.string().max(12).optional(),
        category: z.string().min(1).max(20),
      }),
    )
    .min(2)
    .max(30),
});

function tracePrompt(data: z.infer<typeof traceInput>): string {
  const parts = data.components
    .map((c) => `${c.id}: ${c.reference ? `${c.reference} ` : ""}${c.name} (${c.category})`)
    .join("\n");
  return `You are an electronics engineer helping a student understand how the parts on a board relate to each other.
${data.boardSummary ? `The board: "${data.boardSummary}".` : ""}
Parts found on it, by id:
${parts}
${data.image ? "A photo of the board is attached." : "No photo is available."}

Return ONLY valid JSON (no markdown, no commentary) matching exactly:
{
  "signal_flow": "2-3 sentences: how power and signal move through this circuit, from input to output",
  "blocks": [
    {"name": "e.g. Input isolation", "kind": "power | input | control | output | protection | other", "component_ids": [1, 2], "explanation": "what this block does and how its parts work together"}
  ],
  "connections": [
    {"from": 1, "to": 3, "relationship": "one sentence: how these two parts interact electrically", "evidence": "visible_trace | typical"}
  ]
}
Rules:
- Use only the part ids listed above. Every part should appear in at least one block where that makes sense.
- "evidence" is "visible_trace" ONLY when you can actually follow a copper trace or wire between the two parts in the photo. Two parts being close together is NOT evidence. Otherwise use "typical", meaning this is how such a circuit is normally wired.
- Without a photo every connection is "typical".
- Do not invent connections for parts whose role in the circuit is unclear; leave them out.`;
}

export const traceCircuit = createServerFn({ method: "POST" })
  .inputValidator((d) => traceInput.parse(d))
  .handler(async ({ data }) => {
    const res = await askGemini(data.image ?? null, tracePrompt(data), 0.2);
    if (!res.ok) return res;
    const result = parseTrace(
      res.text,
      data.components.map((c) => c.id),
      Boolean(data.image),
    );
    if (!result) return { ok: false as const, code: "bad_json" as const, message: BAD_FORMAT };
    return { ok: true as const, result };
  });

// --- shared helpers ---------------------------------------------------------

const explainSchema = z.object({
  what_it_does: z.string(),
  working_principle: z.string(),
  functional_blocks: z.array(z.object({ name: z.string(), explanation: z.string() })).catch([]),
  protection: z.string().catch(""),
  applications: z.string().catch(""),
});

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end <= start) return undefined;
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {
      return undefined;
    }
  }
}
