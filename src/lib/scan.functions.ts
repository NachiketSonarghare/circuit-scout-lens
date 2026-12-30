import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { analyzeBoard } from "./scan.server";

const scanInput = z.object({
  // ~6 MB of image data once decoded; the app shrinks photos well below this.
  imageBase64: z.string().min(100).max(8_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

export const scanBoard = createServerFn({ method: "POST" })
  .inputValidator((d) => scanInput.parse(d))
  .handler(async ({ data }) => analyzeBoard(data));
