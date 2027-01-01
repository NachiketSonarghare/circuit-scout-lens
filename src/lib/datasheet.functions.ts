import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseDatasheetAnalysis, parseDatasheetAnswer } from "./datasheet";
import { askGemini } from "./scan.server";

const pdfInput = z.object({
  pdfBase64: z.string().min(100).max(14_000_000),
});

const ANALYSE_PROMPT = `You are a senior electronics engineer reading an attached component datasheet PDF.
Extract the key engineering data accurately. Never invent values that are not in the PDF; leave a string empty if not found.

Return ONLY valid JSON (no markdown, no commentary) matching exactly:
{
  "component_name": "Full component name or title",
  "manufacturer": "Manufacturer name if shown, else empty string",
  "part_number": "Main part number / series",
  "summary": "2-3 sentence summary of what this device is and its key strengths",
  "package_info": "Available packages and thermal/mounting notes",
  "pin_diagram": [
    {"pin": "1", "name": "VCC", "description": "Supply voltage input"}
  ],
  "absolute_max_ratings": [
    {"parameter": "Supply Voltage (VCC)", "value": "36 V", "notes": "Do not exceed"}
  ],
  "electrical_characteristics": [
    {"parameter": "Quiescent Current", "min": "-", "typ": "3.5", "max": "6", "unit": "mA", "conditions": "VCC = 12 V, TA = 25°C"}
  ],
  "operating_conditions": ["Recommended supply voltage, temperature range, etc."],
  "application_circuits": ["Typical application circuits described in the datasheet"],
  "recommended_replacements": [
    {"part_number": "Real industry equivalent if applicable", "reason": "Why it can substitute and any differences"}
  ]
}`;

export const analyzeDatasheet = createServerFn({ method: "POST" })
  .inputValidator((d) => pdfInput.parse(d))
  .handler(async ({ data }) => {
    const res = await askGemini(
      { imageBase64: data.pdfBase64, mimeType: "application/pdf" },
      ANALYSE_PROMPT,
      0.1,
    );
    if (!res.ok) return res;
    const result = parseDatasheetAnalysis(res.text);
    if (!result) {
      return {
        ok: false as const,
        code: "bad_json" as const,
        message: "The AI reply wasn't in the expected format. Please try analysing again.",
      };
    }
    return { ok: true as const, result };
  });

const questionInput = pdfInput.extend({
  question: z.string().min(2).max(1000),
});

export const askDatasheet = createServerFn({ method: "POST" })
  .inputValidator((d) => questionInput.parse(d))
  .handler(async ({ data }) => {
    const prompt = `You are a senior electronics engineer answering a question about the attached PDF datasheet.
User question: "${data.question}"

Rules:
- Answer strictly from the attached datasheet. If the datasheet does not state the answer, say so clearly.
- Include the exact 1-indexed PDF page number(s) where the information appears in "page_references".

Return ONLY valid JSON (no markdown, no commentary):
{
  "answer": "Clear, technically accurate answer citing specific ratings, conditions or figures from the datasheet.",
  "page_references": [1, 4],
  "caution": "Optional safety or derating note if relevant, else empty string"
}`;
    const res = await askGemini(
      { imageBase64: data.pdfBase64, mimeType: "application/pdf" },
      prompt,
      0.1,
    );
    if (!res.ok) return res;
    const result = parseDatasheetAnswer(res.text);
    if (!result) {
      return {
        ok: false as const,
        code: "bad_json" as const,
        message: "The AI reply wasn't in the expected format. Please try asking again.",
      };
    }
    return { ok: true as const, result };
  });
