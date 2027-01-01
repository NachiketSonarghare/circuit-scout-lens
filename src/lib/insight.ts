import { z } from "zod";
import { extractJson } from "./circuit";

/** How a stated value was established. Anything unrecognised counts as unverified. */
export const SPEC_SOURCES = ["marked", "typical", "unknown"] as const;
export type SpecSource = (typeof SPEC_SOURCES)[number];

export function normalizeSpecSource(value: string): SpecSource {
  const v = value.trim().toLowerCase();
  if (v.startsWith("mark") || v.startsWith("confirm") || v.startsWith("visible")) return "marked";
  if (v.startsWith("typ") || v.startsWith("est")) return "typical";
  return "unknown";
}

export const REPLACEMENT_CLASSES = [
  "direct",
  "conditional",
  "modification",
  "not_recommended",
] as const;
export type ReplacementClass = (typeof REPLACEMENT_CLASSES)[number];

export const REPLACEMENT_LABEL: Record<ReplacementClass, string> = {
  direct: "Direct replacement",
  conditional: "Conditional replacement",
  modification: "Requires circuit modification",
  not_recommended: "Not recommended",
};

/**
 * Maps the model's wording onto one of the four classes. An unclear answer is
 * never shown as a direct replacement: it falls back to "conditional".
 */
export function normalizeReplacementClass(value: string): ReplacementClass {
  const v = value.trim().toLowerCase();
  if (v.includes("not")) return "not_recommended";
  if (v.includes("modif")) return "modification";
  if (v.includes("direct") || v.includes("drop-in") || v.includes("drop in")) return "direct";
  return "conditional";
}

const text = z.string().catch("");
const list = z.array(z.string()).catch([]);

const detailsSchema = z.object({
  manufacturer: text,
  part_number: text,
  visible_markings: text,
  package: text,
  specs: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        value: z.string().trim().min(1),
        source: z.string().catch("unknown").transform(normalizeSpecSource),
      }),
    )
    .catch([]),
  pin_configuration: text,
  polarity: text,
  operating_temperature: text,
  function: z.string().trim().min(1),
  applications: text,
});
export type ComponentDetails = z.infer<typeof detailsSchema>;

export function parseComponentDetails(raw: string): ComponentDetails | null {
  const parsed = detailsSchema.safeParse(extractJson(raw));
  return parsed.success ? parsed.data : null;
}

const replacementsSchema = z.object({
  original_summary: text,
  replacements: z.array(
    z.object({
      name: z.string().trim().min(1),
      classification: z.string().catch("").transform(normalizeReplacementClass),
      comparison: z
        .array(
          z.object({
            parameter: z.string().trim().min(1),
            original: text,
            alternative: text,
          }),
        )
        .catch([]),
      advantages: list,
      limitations: list,
      required_modifications: text,
    }),
  ),
});
export type ReplacementReport = z.infer<typeof replacementsSchema>;
export type Replacement = ReplacementReport["replacements"][number];

export function parseReplacements(raw: string): ReplacementReport | null {
  const parsed = replacementsSchema.safeParse(extractJson(raw));
  return parsed.success ? parsed.data : null;
}
