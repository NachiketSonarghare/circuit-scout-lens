import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { analyzeBoard } from "./scan.server";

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

const FAILURES = {
  no_key: "AI features aren't set up yet — a Gemini API key is needed for this.",
  blocked: "The AI declined to analyse this photo.",
} as const;

function explainPrompt(level: Level, summary: string): string {
  return `You are an electronics engineer teaching a student about the circuit in this photo.
The board was previously analysed as: "${summary}".

"${LEVEL_PROMPT[level]}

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
    const res = await analyzeBoardRaw(
      data.image,
      explainPrompt(data.level, data.boardSummary),
      "Explain my circuit",
    );
    if (!res.ok) return res;
    const parsed = explainSchema.safeParse(safeJsonParse(res.text));
    if (!parsed.success) {
      return { ok: false as const, code: "bad_json" as const, message: FAILURES.blocked };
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
    const res = await analyzeBoardRaw(
      data.image,
      doctorPrompt(data.boardSummary, comps, data.symptom),
      "Circuit Doctor",
    );
    if (!res.ok) return res;
    const parsed = doctorSchema.safeParse(safeJsonParse(res.text));
    if (!parsed.success) {
      return {
        ok: false as const,
        code: "bad_json" as const,
        message: "The AI reply wasn't in the expected format. Trying again usually fixes this.",
      };
    }
    return { ok: true as const, result: parsed.data };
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

/**
 * Sends the photo plus a custom prompt through the same Gemini call used by
 * scanning, returning the raw text instead of the scan schema.
 */
async function analyzeBoardRaw(
  image: { imageBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" },
  prompt: string,
  label: string,
): Promise<
  | { ok: true; text: string }
  | { ok: false; code: keyof typeof FAILURES | "api_error" | "network"; message: string }
> {
  const apiKey = process.env["GEMINI_API_KEY"];
  if (!apiKey) {
    return {
      ok: false,
      code: "no_key",
      message: `${FAILURES.no_key} You can still explore the sample board.`,
    };
  }
  const model = process.env["GEMINI_MODEL"] || "gemini-flash-latest";
  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType: image.mimeType, data: image.imageBase64 } },
                { text: prompt },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
        }),
      },
    );
  } catch (err) {
    console.error(`${label} request failed`, err);
    return {
      ok: false,
      code: "network",
      message: "Couldn't reach the AI service. Check your connection and try again.",
    };
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`${label} error`, res.status, detail.slice(0, 500));
    if (res.status === 429) {
      return {
        ok: false,
        code: "api_error",
        message: "The AI service is busy or over its quota. Wait a minute and try again.",
      };
    }
    return {
      ok: false,
      code: "api_error",
      message: "The AI service returned an error. Please try again.",
    };
  }
  let reply: {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    promptFeedback?: { blockReason?: string };
  };
  try {
    reply = (await res.json()) as typeof reply;
  } catch {
    return {
      ok: false,
      code: "api_error",
      message: "The AI reply couldn't be read. Please try again.",
    };
  }
  if (reply.promptFeedback?.blockReason) {
    return { ok: false, code: "blocked", message: FAILURES.blocked };
  }
  const text = (reply.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  if (!text) {
    return {
      ok: false,
      code: "api_error",
      message: "The AI returned an empty reply. Please try again.",
    };
  }
  return { ok: true, text };
}
