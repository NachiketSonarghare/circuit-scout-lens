import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { analyzeAdditionalRegion, analyzeBoard } from "./scan.server";

const scanInput = z.object({
  // ~6 MB of image data once decoded; the app shrinks photos well below this.
  imageBase64: z.string().min(100).max(8_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

export const scanBoard = createServerFn({ method: "POST" })
  .inputValidator((d) => scanInput.parse(d))
  .handler(async ({ data }) => analyzeBoard(data));

const scanMoreInput = scanInput.extend({
  existing: z
    .array(
      z.object({
        id: z.number().int().min(1),
        name: z.string().max(120),
        reference: z.string().max(20).optional(),
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
      }),
    )
    .max(50),
  regionHint: z.string().max(200).optional(),
});

export const scanMoreComponents = createServerFn({ method: "POST" })
  .inputValidator((d) => scanMoreInput.parse(d))
  .handler(async ({ data }) => analyzeAdditionalRegion(data));
