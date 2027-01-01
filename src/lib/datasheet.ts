import { z } from "zod";
import { extractJson } from "./circuit";

export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function validatePdfFile(file: { type: string; name: string; size: number }): string | null {
  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) {
    return "Please choose a PDF datasheet file (.pdf).";
  }
  if (file.size === 0) return "That PDF file is empty.";
  if (file.size > MAX_PDF_BYTES) {
    return "That PDF is larger than 10 MB. Please choose a smaller datasheet.";
  }
  return null;
}

export interface DatasheetPin {
  pin: string;
  name: string;
  description: string;
}

export interface DatasheetMaxRating {
  parameter: string;
  value: string;
  notes: string;
}

export interface DatasheetCharacteristic {
  parameter: string;
  min: string;
  typ: string;
  max: string;
  unit: string;
  conditions: string;
}

export interface DatasheetAnalysis {
  component_name: string;
  manufacturer: string;
  part_number: string;
  summary: string;
  package_info: string;
  pin_diagram: DatasheetPin[];
  absolute_max_ratings: DatasheetMaxRating[];
  electrical_characteristics: DatasheetCharacteristic[];
  operating_conditions: string[];
  application_circuits: string[];
  recommended_replacements: { part_number: string; reason: string }[];
}

export interface DatasheetAnswer {
  answer: string;
  page_references: number[];
  caution: string;
}

const analysisSchema = z.object({
  component_name: z.string().trim().min(1),
  manufacturer: z.string().catch(""),
  part_number: z.string().catch(""),
  summary: z.string().catch(""),
  package_info: z.string().catch(""),
  pin_diagram: z
    .array(
      z.object({
        pin: z.string().catch(""),
        name: z.string().catch(""),
        description: z.string().catch(""),
      }),
    )
    .catch([]),
  absolute_max_ratings: z
    .array(
      z.object({
        parameter: z.string().catch(""),
        value: z.string().catch(""),
        notes: z.string().catch(""),
      }),
    )
    .catch([]),
  electrical_characteristics: z
    .array(
      z.object({
        parameter: z.string().catch(""),
        min: z.string().catch(""),
        typ: z.string().catch(""),
        max: z.string().catch(""),
        unit: z.string().catch(""),
        conditions: z.string().catch(""),
      }),
    )
    .catch([]),
  operating_conditions: z.array(z.string()).catch([]),
  application_circuits: z.array(z.string()).catch([]),
  recommended_replacements: z
    .array(
      z.object({
        part_number: z.string().catch(""),
        reason: z.string().catch(""),
      }),
    )
    .catch([]),
});

const answerSchema = z.object({
  answer: z.string().trim().min(1),
  page_references: z.array(z.coerce.number().int().min(1)).catch([]),
  caution: z.string().catch(""),
});

export function parseDatasheetAnalysis(raw: string): DatasheetAnalysis | null {
  const parsed = analysisSchema.safeParse(extractJson(raw));
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    component_name: d.component_name,
    manufacturer: d.manufacturer.trim(),
    part_number: d.part_number.trim(),
    summary: d.summary.trim(),
    package_info: d.package_info.trim(),
    pin_diagram: d.pin_diagram.filter((p) => p.pin || p.name),
    absolute_max_ratings: d.absolute_max_ratings.filter((r) => r.parameter && r.value),
    electrical_characteristics: d.electrical_characteristics.filter((c) => c.parameter),
    operating_conditions: d.operating_conditions.map((s) => s.trim()).filter(Boolean),
    application_circuits: d.application_circuits.map((s) => s.trim()).filter(Boolean),
    recommended_replacements: d.recommended_replacements.filter((r) => r.part_number.trim()),
  };
}

export function parseDatasheetAnswer(raw: string): DatasheetAnswer | null {
  const parsed = answerSchema.safeParse(extractJson(raw));
  if (!parsed.success) return null;
  return {
    answer: parsed.data.answer,
    page_references: [...new Set(parsed.data.page_references)].sort((a, b) => a - b),
    caution: parsed.data.caution.trim(),
  };
}
